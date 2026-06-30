import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import type { SortState } from "../shared/components/table/DataTable";
import Button from "../shared/components/ui/Button";
import { getActiveAccountFromStorage } from "../features/accounts/accountStorage";
import KtIpCreateModal from "./kt-resources/components/KtIpCreateModal";
import KtDashboard from "./kt-resources/components/KtDashboard";
import KtLoadBalancerCreateModal from "./kt-resources/components/KtLoadBalancerCreateModal";
import KtLoadBalancerDetailPanel from "./kt-resources/components/KtLoadBalancerDetailPanel";
import KtMonitoringSection from "./kt-resources/components/KtMonitoringSection";
import KtMonitoringServerSelectModal from "./kt-resources/components/KtMonitoringServerSelectModal";
import KtResourceTableSection from "./kt-resources/components/KtResourceTableSection";
import KtServerCreateModal from "./kt-resources/components/KtServerCreateModal";
import KtTierCreateModal from "./kt-resources/components/KtTierCreateModal";
import KtVolumeCreateModal from "./kt-resources/components/KtVolumeCreateModal";
import ServerLoginKeyManagerModal from "./account-resources/components/ServerLoginKeyManagerModal";
import { KT_MODE_ACTIONS, KT_MODE_LABELS, isKtResourceMode } from "./kt-resources/config";
import {
  downloadKtServerLoginKeyFile,
  fetchKtResourceRaw,
  getKtServerLoginKeyList,
} from "./kt-resources/api";
import { useKtMonitoringController } from "./kt-resources/hooks/useKtMonitoringController";
import { getKtResourceBundle } from "./kt-resources/resources";
import { KT_MODE_CATEGORY_LABEL, makeKtColumns } from "./kt-resources/resources/tableColumns";
import type { KtResourceMode, KtRow } from "./kt-resources/types";
import "./AccountResourcesPage.css";


export default function KtResourcesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeAccount = getActiveAccountFromStorage();
  const activeAccountId = activeAccount?.id ?? "";
  const isDashboardView = searchParams.get("view") === "dashboard";
  const initialModeParam = searchParams.get("mode");
  const initialMode: KtResourceMode = isKtResourceMode(initialModeParam) ? initialModeParam : "tier";
  const mode: KtResourceMode = initialMode;
  const [searchScope, setSearchScope] = useState<string>("all");
  const [tableSearch, setTableSearch] = useState("");
  const [tablePageSize, setTablePageSize] = useState<10 | 30 | 50 | "all">(10);
  const [tablePage, setTablePage] = useState(1);
  const [tableSort, setTableSort] = useState<SortState<KtRow>>(null);
  const [createModeOpen, setCreateModeOpen] = useState<KtResourceMode | null>(null);
  const [isServerLoginKeyManagerOpen, setIsServerLoginKeyManagerOpen] = useState(false);
  const [expandedLoadBalancerId, setExpandedLoadBalancerId] = useState<string | null>(null);
  const isMonitoringMode = mode === "monitoring";
  const isLoadBalancerMode = mode === "load-balancer";

  const resourceQuery = useQuery({
    queryKey: ["network", "kt", activeAccountId, mode],
    queryFn: () =>
      fetchKtResourceRaw(mode, {
        serverName: null,
      }),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    enabled: !isMonitoringMode && !isDashboardView,
  });

  const monitoring = useKtMonitoringController({
    activeAccountId,
    isMonitoringMode,
  });

  const bundle = useMemo(() => {
    if (!isMonitoringMode) {
      return getKtResourceBundle(mode, resourceQuery.data);
    }
    return {
      title: "Monitoring",
      rows: monitoring.monitoringDisplayRows,
      emptyMessage: monitoring.monitoringEmptyMessage,
    };
  }, [isMonitoringMode, mode, monitoring.monitoringDisplayRows, monitoring.monitoringEmptyMessage, resourceQuery.data]);

  const columns = useMemo(() => makeKtColumns(mode, bundle.rows), [mode, bundle.rows]);
  const modeAction = KT_MODE_ACTIONS[mode];
  const categoryLabel = KT_MODE_CATEGORY_LABEL[mode];
  const searchScopeOptions = useMemo(() => {
    const optionMap = new Map<string, string>([["all", "전체"]]);
    for (const c of columns) {
      const key = String(c.key);
      if (!key || key === "__select" || key === "id") {
        continue;
      }
      if (optionMap.has(key)) continue;
      const label =
        typeof c.header === "string" && c.header.trim().length > 0 ? c.header.trim() : `#${key}`;
      optionMap.set(key, label);
    }
    const optionEntries = Array.from(optionMap.entries());
    return optionEntries.map(([value, label]) => ({ value, label }));
  }, [columns]);

  useEffect(() => {
    setSearchScope((prevScope) => {
      const hasScope = searchScopeOptions.some((option) => option.value === prevScope);
      return hasScope ? prevScope : "all";
    });
  }, [searchScopeOptions]);

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return bundle.rows;
    return bundle.rows.filter((row) => {
      if (searchScope === "all") {
        return Object.entries(row).some(([key, value]) =>
          key !== "id" && String(value ?? "").toLowerCase().includes(q),
        );
      }
      return String(row[searchScope] ?? "").toLowerCase().includes(q);
    });
  }, [bundle.rows, tableSearch, searchScope]);

  const sortedRows = useMemo(() => {
    if (!tableSort) return filteredRows;
    const { key, dir } = tableSort;
    const col = columns.find((item) => item.key === key);
    const getVal = col?.sortValue ?? ((row: KtRow) => row[key]);
    const sign = dir === "asc" ? 1 : -1;
    return [...filteredRows].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      const an = Number(av);
      const bn = Number(bv);
      if (!Number.isNaN(an) && !Number.isNaN(bn)) return (an - bn) * sign;
      return String(av ?? "").localeCompare(String(bv ?? "")) * sign;
    });
  }, [filteredRows, tableSort, columns]);

  const totalRows = sortedRows.length;
  const rowsPerPage = tablePageSize === "all" ? Math.max(1, totalRows) : tablePageSize;
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  const safePage = Math.min(tablePage, totalPages);
  const start = (safePage - 1) * rowsPerPage;
  const tableRows = sortedRows.slice(start, start + rowsPerPage);

  useEffect(() => {
    if (safePage !== tablePage) {
      setTablePage(safePage);
    }
  }, [safePage, tablePage]);

  useEffect(() => {
    setTablePage(1);
    setTableSearch("");
    setSearchScope("all");
    setTableSort(null);
    setExpandedLoadBalancerId(null);
    if (isMonitoringMode) {
      monitoring.resetMonitoringState();
    }
  }, [isMonitoringMode, mode]);

  function onClickTableRow(row: KtRow) {
    if (!isLoadBalancerMode) return;

    setExpandedLoadBalancerId((prev) => (prev === row.id ? null : row.id));
  }

  function getTableRowClassName(row: KtRow) {
    if (!isLoadBalancerMode) return "";
    return row.id === expandedLoadBalancerId ? "dt-row-kt-lb-expanded" : "";
  }

  function renderExpandedTableRow(row: KtRow) {
    if (!isLoadBalancerMode || row.id !== expandedLoadBalancerId) {
      return null;
    }

    return <KtLoadBalancerDetailPanel loadBalancerId={row.id} />;
  }

  function onRefresh() {
    const next = new URLSearchParams(searchParams);
    next.set("mode", mode);
    setSearchParams(next, { replace: true });
    if (!isMonitoringMode) {
      void resourceQuery.refetch();
      return;
    }
    void monitoring.refetchMonitoring();
  }

  function onClickCreateAction() {
    if (!modeAction.createEnabled) return;
    if (mode === "tier" || mode === "server" || mode === "ip" || mode === "load-balancer" || mode === "volume") {
      setCreateModeOpen(mode);
      return;
    }
  }

  const dashboardSummary = useMemo(
    () => ({
      zone: activeAccount?.region || "gd1",
      accountAlias: activeAccount?.alias || "미지정 계정",
      provider: activeAccount?.provider || "KT Cloud",
    }),
    [
      activeAccount?.alias,
      activeAccount?.provider,
      activeAccount?.region,
    ],
  );

  if (isDashboardView) {
    return (
      <KtDashboard
        accountAlias={dashboardSummary.accountAlias}
        provider={dashboardSummary.provider}
        zone={dashboardSummary.zone}
      />
    );
  }

  return (
    <div className="network-resource-page">
      <div className="network-resource-page__header">
        <div>
          <p className="network-resource-page__breadcrumb">
            KT CLOUD CONSOLE &gt; <span className="network-resource-page__breadcrumb-current">{categoryLabel}</span>
          </p>
          <h1 className="network-resource-page__title">{KT_MODE_LABELS[mode]}</h1>
          {!isMonitoringMode ? (
            <div className="network-resource-page__header-actions">
              <div className="network-resource-page__header-actions-right">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="network-resource-page__create-btn"
                  disabled={!modeAction.createEnabled}
                  onClick={onClickCreateAction}
                >
                  Create Resource
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="network-resource-page__refresh-btn"
                  onClick={onRefresh}
                >
                  <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16, lineHeight: 1 }}>
                    autorenew
                  </span>
                  <span>새로 고침</span>
                </Button>
              </div>
              <div className="network-resource-page__header-actions-right">
                {mode === "server" ? (
                  <div className="network-resource-page__server-action-group">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="network-resource-page__server-action-btn network-resource-page__server-action-btn--start"
                      disabled
                    >
                      서버 시작
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="network-resource-page__server-action-btn network-resource-page__server-action-btn--stop"
                      disabled
                    >
                      서버 정지
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="network-resource-page__server-action-btn network-resource-page__server-action-btn--download"
                      onClick={() => setIsServerLoginKeyManagerOpen(true)}
                    >
                      키 다운로드
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {isMonitoringMode ? (
        <KtMonitoringSection
          canRunMonitoringQuery={monitoring.canRunMonitoringQuery}
          emptyMessage={bundle.emptyMessage}
          isLoading={monitoring.isMonitoringLoading}
          isMonitoringServerLoading={monitoring.isMonitoringServerLoading}
          lastFetchedAt={monitoring.lastFetchedAt}
          monitorAppliedScope={monitoring.monitorAppliedScope}
          monitorDisplayRows={monitoring.monitoringDisplayRows}
          monitorProgressText={monitoring.monitorProgressText}
          monitorSelectedServers={monitoring.monitorSelectedServers}
          monitoringColumns={monitoring.monitoringColumns}
          monitoringExcelItemsLength={monitoring.monitoringExcelItemsLength}
          monitoringServerOptionsLength={monitoring.monitoringServerOptions.length}
          onApplyMonitoringSelection={() => {
            monitoring.applyMonitoringSelection();
            setTablePage(1);
          }}
          onCancelMonitoringQuery={() => {
            void monitoring.cancelMonitoringQuery();
          }}
          onClearMonitoringSelection={() => {
            monitoring.clearMonitoringSelection();
            setTablePage(1);
          }}
          onDownloadMonitoringExcel={monitoring.downloadMonitoringExcel}
          onOpenMonitoringServerModal={monitoring.openMonitoringServerModal}
        />
      ) : (
        <KtResourceTableSection
          columns={columns}
          emptyMessage={bundle.emptyMessage}
          isLoading={resourceQuery.isLoading || resourceQuery.isFetching}
          mode={mode}
          rows={tableRows}
          searchScope={searchScope}
          searchScopeOptions={searchScopeOptions}
          sort={tableSort}
          tablePage={safePage}
          tablePageSize={tablePageSize}
          tableSearch={tableSearch}
          totalPages={totalPages}
          totalRows={totalRows}
          onChangePage={setTablePage}
          onChangePageSize={(value) => {
            setTablePageSize(value);
            setTablePage(1);
          }}
          onChangeSearchScope={(value) => {
            setSearchScope(value);
            setTablePage(1);
          }}
          onChangeSort={setTableSort}
          onChangeTableSearch={(value) => {
            setTableSearch(value);
            setTablePage(1);
          }}
          onRowClick={isLoadBalancerMode ? (row) => onClickTableRow(row) : undefined}
          rowClassName={isLoadBalancerMode ? (row) => getTableRowClassName(row) : undefined}
          expandedRow={isLoadBalancerMode ? (row) => renderExpandedTableRow(row) : undefined}
        />
      )}

      <KtTierCreateModal
        activeAccountId={activeAccountId}
        open={createModeOpen === "tier"}
        onClose={() => setCreateModeOpen(null)}
        onCreated={() => {
          void resourceQuery.refetch();
        }}
      />
      <KtServerCreateModal
        activeAccountId={activeAccountId}
        open={createModeOpen === "server"}
        onClose={() => setCreateModeOpen(null)}
        onCreated={() => {
          void resourceQuery.refetch();
        }}
      />
      <KtIpCreateModal
        open={createModeOpen === "ip"}
        onClose={() => setCreateModeOpen(null)}
        onCreated={() => {
          void resourceQuery.refetch();
        }}
      />
      <KtLoadBalancerCreateModal
        activeAccountId={activeAccountId}
        open={createModeOpen === "load-balancer"}
        onClose={() => setCreateModeOpen(null)}
        onCreated={() => {
          void resourceQuery.refetch();
        }}
      />
      <KtVolumeCreateModal
        activeAccountId={activeAccountId}
        open={createModeOpen === "volume"}
        onClose={() => setCreateModeOpen(null)}
        onCreated={() => {
          void resourceQuery.refetch();
        }}
      />
      <ServerLoginKeyManagerModal
        open={mode === "server" && isServerLoginKeyManagerOpen}
        onClose={() => setIsServerLoginKeyManagerOpen(false)}
        title="키 파일 관리"
        description="생성된 SSH 키 목록을 확인하고 `.pem` 키 파일을 다운로드할 수 있습니다."
        fieldLabel="로그인 키 선택"
        loadKeys={getKtServerLoginKeyList}
        downloadKeyFile={downloadKtServerLoginKeyFile}
      />
      {isMonitoringMode ? (
        <KtMonitoringServerSelectModal
          open={monitoring.isMonitoringServerModalOpen}
          options={monitoring.monitoringServerOptions}
          selectedNames={monitoring.monitorSelectedServers}
          isLoading={monitoring.isMonitoringServerLoading}
          onApply={monitoring.applyMonitoringServerSelection}
          onClose={monitoring.closeMonitoringServerModal}
        />
      ) : null}
    </div>
  );
}
