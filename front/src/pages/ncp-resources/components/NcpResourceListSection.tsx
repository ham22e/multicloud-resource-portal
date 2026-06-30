import type { MouseEvent, ReactNode } from "react";
import DataTable, { type Column, type SortState } from "../../../shared/components/table/DataTable";
import {
  NCP_RESOURCE_TABLE_MIN_WIDTH,
  TABLE_TOOLTIP_MODE,
} from "../../../shared/components/table/tableUiConfig";
import type { ResourceMode } from "../../../shared/constants/resourceConfig";
import Button from "../../../shared/components/ui/Button";
import ConfirmDialog from "../../../shared/components/ui/ConfirmDialog";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import NasAccessControlModal from "../../account-resources/components/NasAccessControlModal";
import type {
  AnyResourceRow,
  NcpNasRow,
  NcpServerRow,
  NcpStorageRow,
} from "../../account-resources/accountResourcesTypes";
import NcpStorageAttachModal from "./NcpStorageAttachModal";
import type { PendingServerAction } from "../hooks/useNcpServerActions";

type RouteActionKind = "success" | "warning" | "error";

type Props = {
  mode: ResourceMode;
  dense?: boolean;
  onSetDense?: (next: boolean) => void;
  pendingServerAction: PendingServerAction | null;
  pendingServerActionMessage: string;
  onClosePendingServerAction: () => void;
  onConfirmServerAction: () => void;
  routeActionMessage: string;
  routeActionKind: RouteActionKind;
  onCloseRouteActionMessage: () => void;
  pagedRows: AnyResourceRow[];
  columns: Column<Record<string, unknown>>[];
  tableLayout: "fixed" | "auto";
  onRowClick: (row: AnyResourceRow, idx: number, event: MouseEvent<HTMLElement>) => void;
  rowClassName: (row: AnyResourceRow, idx: number) => string;
  expandedRow: (row: AnyResourceRow, idx: number) => ReactNode | null;
  sort: SortState<AnyResourceRow>;
  onSortChange: (next: SortState<AnyResourceRow>) => void;
  emptyText: ReactNode;
  openNasAccessModal: boolean;
  selectedNasRow: NcpNasRow | null;
  selectedNasAttachVpcNo: string;
  nasVpcOptions: Array<{ value: string; label: string }>;
  isNasAttachServerLoading: boolean;
  nasAttachServerStatusMessage: string;
  nasAttachServerRows: NcpServerRow[];
  nasAccessByServerId: Record<string, "read" | "write">;
  isNasAccessSubmitting: boolean;
  nasAccessError: string;
  onChangeNasVpcNo: (nextVpcNo: string) => void;
  onCloseNasAccessModal: () => void;
  onToggleNasAccess: (serverId: string, access: "read" | "write", checked: boolean) => void;
  onToggleAllNasAccess: (access: "read" | "write") => void;
  onSubmitNasAccess: () => void;
  openStorageAttachModal: boolean;
  selectedStorageRow: NcpStorageRow | null;
  storageAttachError: string;
  selectedStorageAttachVpcNo: string;
  storageVpcOptions: Array<{ value: string; label: string }>;
  isStorageAttachSubmitting: boolean;
  isStorageAttachServerLoading: boolean;
  storageAttachServerStatusMessage: string;
  storageAttachServerRows: NcpServerRow[];
  selectedStorageServerId: string;
  onChangeStorageVpcNo: (nextVpcNo: string) => void;
  onChangeStorageServerId: (serverId: string) => void;
  onCloseStorageAttachModal: () => void;
  onSubmitStorageAttach: () => void;
  pageSize: number | "all";
  totalRows: number;
  safeCurrentPage: number;
  pageSizeCount: number;
  totalPages: number;
  onChangePageSize: (value: string) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
};

export default function NcpResourceListSection({
  mode,
  dense = false,
  onSetDense,
  pendingServerAction,
  pendingServerActionMessage,
  onClosePendingServerAction,
  onConfirmServerAction,
  routeActionMessage,
  routeActionKind,
  onCloseRouteActionMessage,
  pagedRows,
  columns,
  tableLayout,
  onRowClick,
  rowClassName,
  expandedRow,
  sort,
  onSortChange,
  emptyText,
  openNasAccessModal,
  selectedNasRow,
  selectedNasAttachVpcNo,
  nasVpcOptions,
  isNasAttachServerLoading,
  nasAttachServerStatusMessage,
  nasAttachServerRows,
  nasAccessByServerId,
  isNasAccessSubmitting,
  nasAccessError,
  onChangeNasVpcNo,
  onCloseNasAccessModal,
  onToggleNasAccess,
  onToggleAllNasAccess,
  onSubmitNasAccess,
  openStorageAttachModal,
  selectedStorageRow,
  storageAttachError,
  selectedStorageAttachVpcNo,
  storageVpcOptions,
  isStorageAttachSubmitting,
  isStorageAttachServerLoading,
  storageAttachServerStatusMessage,
  storageAttachServerRows,
  selectedStorageServerId,
  onChangeStorageVpcNo,
  onChangeStorageServerId,
  onCloseStorageAttachModal,
  onSubmitStorageAttach,
  pageSize,
  totalRows,
  safeCurrentPage,
  pageSizeCount,
  totalPages,
  onChangePageSize,
  onPrevPage,
  onNextPage,
}: Props) {
  const mobileMinWidth = NCP_RESOURCE_TABLE_MIN_WIDTH[mode as keyof typeof NCP_RESOURCE_TABLE_MIN_WIDTH];
  const pageSizeOptions = [
    { value: "10", label: "10개" },
    { value: "30", label: "30개" },
    { value: "50", label: "50개" },
    { value: "all", label: "전체" },
  ];

  return (
    <section className={`network-resource-page__list network-resource-page__list--navigation${dense ? " is-compact" : ""}`}>
      {onSetDense ? (
        <div className="network-resource-page__list-controls">
          <div className="segctl-density" role="group" aria-label="표 밀도">
            <button type="button" className={!dense ? "is-active" : ""} onClick={() => onSetDense(false)}>여유</button>
            <button type="button" className={dense ? "is-active" : ""} onClick={() => onSetDense(true)}>Compact</button>
          </div>
        </div>
      ) : null}
      <ConfirmDialog
        open={Boolean(pendingServerAction)}
        title={pendingServerAction?.kind === "start" ? "서버 시작 확인" : "서버 정지 확인"}
        message={pendingServerActionMessage}
        showCancel
        onCancel={onClosePendingServerAction}
        onConfirm={onConfirmServerAction}
        confirmLabel={pendingServerAction?.kind === "start" ? "시작" : "정지"}
        confirmVariant={pendingServerAction?.kind === "start" ? "secondary" : "danger"}
      />
      <ConfirmDialog
        open={Boolean(routeActionMessage)}
        title={
          routeActionKind === "error"
            ? "오류"
            : routeActionKind === "warning"
              ? "경고"
              : "성공"
        }
        message={routeActionMessage}
        showCancel={false}
        onCancel={onCloseRouteActionMessage}
        onConfirm={onCloseRouteActionMessage}
        confirmLabel="확인"
        confirmVariant={routeActionKind === "error" ? "danger" : "secondary"}
      />
      <DataTable<AnyResourceRow>
        rows={pagedRows}
        columns={columns}
        rowKey={(row, idx) => `${row.id}-${idx}`}
        mobileMinWidth={mobileMinWidth}
        onRowClick={onRowClick}
        rowClassName={rowClassName}
        expandedRow={expandedRow}
        sort={sort}
        onSortChange={onSortChange}
        density="compact"
        tableLayout={tableLayout}
        tooltipMode={TABLE_TOOLTIP_MODE}
        hideCellTooltips
        emptyText={emptyText}
      />
      <NasAccessControlModal
        open={openNasAccessModal}
        nasName={String(selectedNasRow?.name ?? "-")}
        nasVolumeInstanceNo={String(selectedNasRow?.id ?? "-")}
        selectedVpcNo={selectedNasAttachVpcNo}
        vpcOptions={nasVpcOptions}
        isServerLoading={isNasAttachServerLoading}
        serverStatusMessage={nasAttachServerStatusMessage}
        rows={nasAttachServerRows}
        accessByServerId={nasAccessByServerId}
        isSubmitting={isNasAccessSubmitting}
        errorMessage={nasAccessError}
        onVpcChange={onChangeNasVpcNo}
        onClose={onCloseNasAccessModal}
        onToggleAccess={onToggleNasAccess}
        onToggleAllAccess={onToggleAllNasAccess}
        onSubmit={onSubmitNasAccess}
      />
      <NcpStorageAttachModal
        open={openStorageAttachModal}
        storageName={String(selectedStorageRow?.name ?? "-")}
        errorMessage={storageAttachError}
        selectedVpcNo={selectedStorageAttachVpcNo}
        vpcOptions={storageVpcOptions}
        isSubmitting={isStorageAttachSubmitting}
        isServerLoading={isStorageAttachServerLoading}
        serverStatusMessage={storageAttachServerStatusMessage}
        rows={storageAttachServerRows}
        selectedServerId={selectedStorageServerId}
        onChangeVpcNo={onChangeStorageVpcNo}
        onChangeServerId={onChangeStorageServerId}
        onClose={onCloseStorageAttachModal}
        onSubmit={onSubmitStorageAttach}
      />
      <section className="network-resource-page__pagination" aria-label="페이지네이션">
        <div className="resource-page__control">
          <CustomSelect
            size="sm"
            className="resource-page__select network-resource-page__pagination-size"
            ariaLabel="페이지당 행 수"
            value={pageSize === "all" ? "all" : String(pageSize)}
            options={pageSizeOptions}
            onChange={onChangePageSize}
          />
        </div>
        <div className="network-resource-page__pagination-meta">
          {pageSize === "all"
            ? `${totalRows}개`
            : totalRows === 0
              ? "0개"
              : `${Math.min((safeCurrentPage - 1) * pageSizeCount + 1, totalRows)}-${Math.min(safeCurrentPage * pageSizeCount, totalRows)} / ${totalRows}개`}
        </div>
        <div className="network-resource-page__pagination-actions">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={safeCurrentPage <= 1}
            onClick={onPrevPage}
          >
            이전
          </Button>
          <span className="network-resource-page__pagination-meta">
            {safeCurrentPage} / {totalPages}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={safeCurrentPage >= totalPages}
            onClick={onNextPage}
          >
            다음
          </Button>
        </div>
      </section>
    </section>
  );
}
