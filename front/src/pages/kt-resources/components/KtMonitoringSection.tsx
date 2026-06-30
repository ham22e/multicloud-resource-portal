import type { Column } from "../../../shared/components/table/DataTable";
import DataTable from "../../../shared/components/table/DataTable";
import Button from "../../../shared/components/ui/Button";
import type { KtRow } from "../types";

type KtMonitoringSectionProps = {
  canRunMonitoringQuery: boolean;
  emptyMessage: string;
  isLoading: boolean;
  isMonitoringServerLoading: boolean;
  lastFetchedAt: string | null;
  monitorAppliedScope: "selected" | "all";
  monitorDisplayRows: KtRow[];
  monitorProgressText: string;
  monitorSelectedServers: string[];
  monitoringColumns: Column<KtRow>[];
  monitoringExcelItemsLength: number;
  monitoringServerOptionsLength: number;
  onApplyMonitoringSelection: () => void;
  onCancelMonitoringQuery: () => void;
  onClearMonitoringSelection: () => void;
  onDownloadMonitoringExcel: () => void;
  onOpenMonitoringServerModal: () => void;
};

export default function KtMonitoringSection({
  canRunMonitoringQuery,
  emptyMessage,
  isLoading,
  isMonitoringServerLoading,
  lastFetchedAt,
  monitorAppliedScope,
  monitorDisplayRows,
  monitorProgressText,
  monitorSelectedServers,
  monitoringColumns,
  monitoringExcelItemsLength,
  monitoringServerOptionsLength,
  onApplyMonitoringSelection,
  onCancelMonitoringQuery,
  onClearMonitoringSelection,
  onDownloadMonitoringExcel,
  onOpenMonitoringServerModal,
}: KtMonitoringSectionProps) {
  const showLargeSelectionWarning = monitorSelectedServers.length >= 30;
  const showLargeAllWarning = monitorSelectedServers.length === 0 && monitoringServerOptionsLength >= 100;
  return (
    <>
      <section className="network-resource-page__controls network-resource-page__ncp-controls network-resource-page__ncp-controls--cloud-insight">
        <div className="network-resource-page__monitoring-controls">
        <div className="cloud-insight-controls-row cloud-insight-controls-row--monitoring">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onOpenMonitoringServerModal}
              disabled={isLoading}
            >
              서버 선택
            </Button>
            <p className="network-resource-page__monitoring-selection-title">
              선택 서버 {monitorSelectedServers.length}건
            </p>
          </div>
          {isMonitoringServerLoading ? (
            <p className="network-resource-page__monitoring-selection-hint">서버 목록 조회중...</p>
          ) : (
            <p className="network-resource-page__monitoring-selection-hint">
              {monitorSelectedServers.length === 0
                ? `선택한 서버가 없으면 전체 서버 ${monitoringServerOptionsLength}대를 조회합니다.`
                : `선택한 서버 ${monitorSelectedServers.length}대의 최근 24시간 기준 CPU 최대 사용률, 메모리 최대 사용률, 그리고 각각의 최대 시각을 조회합니다.`}
            </p>
          )}
          {showLargeSelectionWarning ? (
            <p className="network-resource-page__monitoring-selection-warning">
              선택 서버 수가 많아 조회 시간이 길어질 수 있습니다.
            </p>
          ) : null}
          {showLargeAllWarning ? (
            <p className="network-resource-page__monitoring-selection-warning">
              전체 서버 수가 많아 조회 시간이 길어질 수 있습니다.
            </p>
          ) : null}
          <div className="network-resource-page__monitoring-button-row">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={isLoading ? onCancelMonitoringQuery : onApplyMonitoringSelection}
              disabled={!isLoading && !canRunMonitoringQuery}
            >
              {isLoading ? "조회 중단" : "조회하기"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClearMonitoringSelection}
              disabled={isLoading}
            >
              선택 해제
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDownloadMonitoringExcel}
              disabled={monitoringExcelItemsLength === 0}
            >
              엑셀 저장
            </Button>
          </div>
          {isLoading && monitorProgressText ? (
            <p className="network-resource-page__monitoring-selection-hint">{monitorProgressText}</p>
          ) : null}
          {lastFetchedAt ? (
            <p className="network-resource-page__monitoring-selection-hint">
              마지막 조회: {lastFetchedAt}
              {monitorAppliedScope === "all" ? " · 전체 서버 기준" : " · 선택 서버 기준"}
            </p>
          ) : null}
        </div>
      </section>

      <section className="network-resource-page__list network-resource-page__list--navigation">
        <div className="network-resource-page__monitoring-comparison">
          {isLoading ? (
            <p className="network-resource-page__empty">Monitoring 비교 데이터를 조회중입니다.</p>
          ) : monitorDisplayRows.length === 0 ? (
            <p className="network-resource-page__empty">{emptyMessage}</p>
          ) : (
            <div className="network-resource-page__table-wrap">
              <DataTable
                rows={monitorDisplayRows}
                columns={monitoringColumns}
                rowKey={(row) => row.id}
                tableLayout="fixed"
                mobileMinWidth={980}
                emptyText={emptyMessage}
                density="compact"
                tooltipColumns={["cpuMaxTime", "memoryMaxTime"]}
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
