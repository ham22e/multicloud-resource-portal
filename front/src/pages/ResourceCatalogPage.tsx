import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueries } from "@tanstack/react-query";
import {
  useActiveAccount,
  useActiveAccountId,
} from "../features/accounts/useActiveAccount";
import { RESOURCE_NAV_CATEGORIES } from "../shared/constants/resourceConfig";
import { KT_RESOURCE_NAV_CATEGORIES } from "./kt-resources/config";
import CustomSelect from "../shared/components/ui/CustomSelect";
import {
  listNcpVpcs,
  listNcpSubnets,
  listNcpNacls,
  listNcpNatGateways,
  listNcpAcgs,
  listNcpPublicIps,
  listNcpLoadBalancers,
  listNcpTargetGroups,
} from "../features/network/api/network";
import { listNcpServers } from "../features/network/api/server";
import { listNcpStorages, listNcpNas, listNcpObjectStorageBuckets } from "../features/network/api/storage";
import { listNcpNks, listNcpSubaccounts, listNcpCertificates } from "../features/network/api/management";
import { listNcpCdbMysql, listNcpCdbPostgres, listNcpCdbCache, listNcpCdbBackup } from "../features/network/api/database";
import { aggregateStatusCounts, type StatusRollupCounts } from "./account-resources/accountResourcesUtils";
import "./ResourceCatalogPage.css";

type CatalogItem = { key: string; label: string; mode: string; icon?: string; cdbEngine?: string };
type CatalogCategory = { key: string; title: string; icon?: string; items: ReadonlyArray<CatalogItem> };

// Per-service count config keyed by catalog item key.
// "region": region/account-scoped (always countable). "vpc": needs a selected VPC.
// Services not listed (vpc total, acg-rule, cloud-insight) are launchers (no count).
type CountFn = (region: string, vpcNo: string) => Promise<unknown[]>;
const COUNT_CONFIG: Record<string, { kind: "region" | "vpc"; fn: CountFn }> = {
  storage: { kind: "region", fn: (r) => listNcpStorages(r) },
  nas: { kind: "region", fn: (r) => listNcpNas(r) },
  "object-storage": { kind: "region", fn: () => listNcpObjectStorageBuckets() },
  nks: { kind: "region", fn: (r) => listNcpNks(r) },
  subaccount: { kind: "region", fn: () => listNcpSubaccounts() },
  cm: { kind: "region", fn: () => listNcpCertificates() },
  "cdb-backup": { kind: "region", fn: (r) => listNcpCdbBackup(r, "") },
  subnet: { kind: "vpc", fn: (r, v) => listNcpSubnets(r, v) },
  nacl: { kind: "vpc", fn: (r, v) => listNcpNacls(r, v) },
  natgw: { kind: "vpc", fn: (r, v) => listNcpNatGateways(r, v) },
  server: { kind: "vpc", fn: (r, v) => listNcpServers(r, v) },
  acg: { kind: "vpc", fn: (r, v) => listNcpAcgs(r, v) },
  "public-ip": { kind: "vpc", fn: (r, v) => listNcpPublicIps(r, v) },
  "load-balancer": { kind: "vpc", fn: (r, v) => listNcpLoadBalancers(r, v) },
  "target-group": { kind: "vpc", fn: (r, v) => listNcpTargetGroups(r, v) },
  "cdb-mysql": { kind: "vpc", fn: (r, v) => listNcpCdbMysql(r, v) },
  "cdb-postgres": { kind: "vpc", fn: (r, v) => listNcpCdbPostgres(r, v) },
  "cdb-cache": { kind: "vpc", fn: (r, v) => listNcpCdbCache(r, v) },
};
const COUNT_ENTRIES = Object.entries(COUNT_CONFIG);

type CardState = { loading: boolean; count: number; counts: StatusRollupCounts };

export default function ResourceCatalogPage() {
  const nav = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedVpcNo, setSelectedVpcNo] = useState("");
  const accountId = useActiveAccountId();
  const activeAccount = useActiveAccount();
  const isKt = activeAccount?.provider === "KT Cloud";
  const region = activeAccount?.region || "KR";
  const enabledBase = Boolean(accountId) && !isKt;

  const scope = isKt ? "/resources/kt" : "/resources";
  const categories = (isKt
    ? KT_RESOURCE_NAV_CATEGORIES
    : RESOURCE_NAV_CATEGORIES) as ReadonlyArray<CatalogCategory>;

  const vpcsQuery = useQuery({
    queryKey: ["catalog-vpcs", accountId, region],
    queryFn: () => listNcpVpcs(region),
    enabled: enabledBase,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
  const vpcs = useMemo(
    () => (Array.isArray(vpcsQuery.data) ? (vpcsQuery.data as Array<{ vpcNo: string; vpcName?: string }>) : []),
    [vpcsQuery.data],
  );

  // Derive the effective VPC instead of syncing state in an effect: keeps a
  // fallback to the first VPC and self-heals when the selected VPC disappears
  // (deleted / refetched out of the list) rather than querying a stale vpcNo.
  const effectiveVpcNo = useMemo(
    () => (selectedVpcNo && vpcs.some((v) => v.vpcNo === selectedVpcNo) ? selectedVpcNo : vpcs[0]?.vpcNo ?? ""),
    [selectedVpcNo, vpcs],
  );

  const countResults = useQueries({
    queries: COUNT_ENTRIES.map(([key, cfg]) => {
      const isVpc = cfg.kind === "vpc";
      return {
        queryKey: ["catalog-count", accountId, key, region, isVpc ? effectiveVpcNo : "_"],
        queryFn: () => cfg.fn(region, effectiveVpcNo),
        enabled: enabledBase && (!isVpc || Boolean(effectiveVpcNo)),
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 60_000,
      };
    }),
  });

  const countByKey = useMemo(() => {
    const empty = aggregateStatusCounts([]);
    const map: Record<string, CardState | null> = {};
    map.vpc = { loading: vpcsQuery.isLoading, count: vpcs.length, counts: empty };
    COUNT_ENTRIES.forEach(([key, cfg], i) => {
      const q = countResults[i];
      if (cfg.kind === "vpc") {
        if (vpcsQuery.isLoading) {
          map[key] = { loading: true, count: 0, counts: empty };
          return;
        }
        if (vpcs.length === 0) {
          map[key] = null; // no VPC → launcher only
          return;
        }
      }
      const data = Array.isArray(q.data) ? (q.data as Array<Record<string, unknown>>) : [];
      map[key] = {
        loading: q.isLoading && q.fetchStatus !== "idle",
        count: data.length,
        counts: aggregateStatusCounts(data),
      };
    });
    return map;
  }, [countResults, vpcs, vpcsQuery.isLoading]);

  const keyword = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!keyword) return categories;
    return categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.label.toLowerCase().includes(keyword) || item.mode.toLowerCase().includes(keyword),
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [categories, keyword]);

  function openService(item: CatalogItem) {
    const params = new URLSearchParams();
    params.set("mode", item.mode);
    if (item.cdbEngine) params.set("cdb", item.cdbEngine);
    if (!isKt && region) params.set("regionCode", region);
    if (effectiveVpcNo) params.set("vpcNo", effectiveVpcNo);
    // SPA 전환: 풀 리로드 대신 react-router로 이동(basename은 라우터가 처리하므로 BASE_URL 접두 불필요).
    nav({ pathname: scope, search: params.toString() });
  }

  if (!accountId) {
    return (
      <div className="rescat">
        <header className="rescat__head">
          <p className="rescat__eyebrow">리소스 관리</p>
          <h1 className="rescat__title">계정을 먼저 선택하세요</h1>
          <p className="rescat__desc">리소스를 관리하려면 클라우드 계정을 선택해야 합니다.</p>
        </header>
        <div className="rescat__empty">
          <button type="button" className="rescat__empty-btn" onClick={() => nav("/accounts")}>
            계정 선택으로 이동 →
          </button>
        </div>
      </div>
    );
  }

  function renderCount(item: CatalogItem) {
    const state = countByKey[item.key];
    if (!state) return null; // launcher (no count)
    if (state.loading) return <span className="rescat__card-skel" aria-hidden="true" />;
    return <span className="rescat__card-count">{state.count}</span>;
  }

  function renderRoll(item: CatalogItem) {
    const state = countByKey[item.key];
    if (!state || state.loading || state.counts.tracked === 0) return null;
    const { running, pending, error } = state.counts;
    return (
      <div className="rescat__card-roll">
        {running > 0 ? <span className="rescat__stat rescat__stat--run">{running}</span> : null}
        {pending > 0 ? <span className="rescat__stat rescat__stat--pend">{pending}</span> : null}
        {error > 0 ? <span className="rescat__stat rescat__stat--err">{error}</span> : null}
      </div>
    );
  }

  const vpcOptions = vpcs.map((v) => ({ value: v.vpcNo, label: v.vpcName || v.vpcNo }));

  return (
    <div className="rescat">
      <header className="rescat__head">
        <p className="rescat__eyebrow">
          {activeAccount?.provider ?? "NCP"}
          {activeAccount?.alias ? ` · ${activeAccount.alias}` : ""}
          {activeAccount?.region ? ` · ${activeAccount.region}` : ""}
        </p>
        <div className="rescat__head-row">
          <div>
            <h1 className="rescat__title">리소스 관리</h1>
            <p className="rescat__desc">관리할 서비스를 선택하세요. VPC 스코프 서비스의 개수는 선택한 VPC 기준입니다.</p>
          </div>
          <div className="rescat__controls">
            {!isKt && vpcOptions.length > 0 ? (
              <label className="rescat__vpc">
                <span className="rescat__vpc-label">VPC</span>
                <CustomSelect
                  size="sm"
                  value={effectiveVpcNo}
                  onChange={setSelectedVpcNo}
                  options={vpcOptions}
                  ariaLabel="VPC 선택"
                  menuMinWidth={220}
                />
              </label>
            ) : null}
            <div className="rescat__search">
              <span className="material-symbols-outlined rescat__search-icon" aria-hidden="true">search</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="서비스 검색 (예: server, cdb)"
                aria-label="서비스 검색"
              />
            </div>
          </div>
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="rescat__empty">검색 결과가 없습니다.</div>
      ) : (
        filtered.map((cat) => (
          <section className="rescat__cat" key={cat.key}>
            <div className="rescat__cat-head">
              <span className="rescat__cat-title">{cat.title}</span>
              <span className="rescat__cat-line" />
            </div>
            <div className="rescat__grid">
              {cat.items.map((item) => (
                <button
                  type="button"
                  className="rescat__card"
                  key={item.key}
                  onClick={() => openService(item)}
                >
                  <span className="rescat__card-top">
                    <span className="material-symbols-outlined rescat__card-icon" aria-hidden="true">
                      {item.icon ?? "lan"}
                    </span>
                    <span className="rescat__card-label">{item.label}</span>
                    {renderCount(item) ?? (
                      <span className="material-symbols-outlined rescat__card-arrow" aria-hidden="true">
                        arrow_forward
                      </span>
                    )}
                  </span>
                  {renderRoll(item)}
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
