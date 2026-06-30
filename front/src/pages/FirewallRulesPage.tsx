import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../shared/components/table/DataTable";
import type { Column, SortState } from "../shared/components/table/DataTable";
import ListToolbar from "../shared/components/patterns/ListToolbar";
import { useDebounce } from "../shared/hooks/useDebounce";
import { useQueryState } from "../shared/hooks/useQueryState";
import { useFirewallRules } from "../features/firewall/queries";
import type { FirewallRule } from "../features/firewall/types";

export default function FirewallRulesPage() {
  const nav = useNavigate();
  const qs = useQueryState();

  // URL → state 초기값
  const [q, setQ] = useState(() => qs.get("q", ""));
  const debouncedQ = useDebounce(q, 300);

  // URL 동기화(검색어)
  // 입력은 즉시 state, URL은 디바운스 값으로 반영
  useMemo(() => {
    qs.set({ q: debouncedQ, page: 1 }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  // 정렬: URL에서 읽기
  const sortKey = qs.get("sortKey", "name");
  const sortDir = qs.get("sortDir", "asc") as "asc" | "desc";

  const sort: SortState<FirewallRule> = sortKey ? ({ key: sortKey as any, dir: sortDir } as any) : null;

  const { data, isLoading, isError, error } = useFirewallRules({
    q: debouncedQ || undefined,
    page: Number(qs.get("page", "1")),
    size: Number(qs.get("size", "20")),
    sortKey,
    sortDir,
  });

  const columns: Column<FirewallRule>[] = [
    { key: "name", header: "Rule", sortable: true, width: 220 },
    { key: "direction", header: "DIR", sortable: true, width: 90, align: "center" },
    { key: "protocol", header: "PROTO", sortable: true, width: 100, align: "center" },
    { key: "port", header: "PORT", sortable: true, width: 120, align: "center" },
    { key: "description", header: "Description" },
  ];

  function onSortChange(next: SortState<FirewallRule>) {
    if (!next) qs.set({ sortKey: "", sortDir: "", page: 1 });
    else qs.set({ sortKey: String(next.key), sortDir: next.dir, page: 1 });
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Firewall Rules</h2>
        <div style={{ opacity: 0.7, fontSize: 13 }}>total: {data?.total ?? "-"}</div>
      </div>

      <ListToolbar
        q={q}
        onChangeQ={setQ}
        placeholder="룰 이름/포트/설명 검색"
        onReset={() => qs.set({ q: "", sortKey: "name", sortDir: "asc", page: 1 })}
      />

      {isLoading && <div>불러오는 중...</div>}
      {isError && <div style={{ color: "crimson" }}>에러: {(error as any)?.message ?? "unknown"}</div>}

      {!isLoading && !isError && (
        <DataTable
          rows={data?.items ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          sort={sort}
          onSortChange={onSortChange}
          onRowClick={(r) => nav(`/firewall/rules/${r.id}`)}
          emptyText="검색 결과가 없습니다."
        />
      )}
    </div>
  );
}
