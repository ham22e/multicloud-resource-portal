import type { MouseEvent } from "react";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import type {
  AnyResourceRow,
  NcpNasRow,
  NcpStorageRow,
  NcpTargetGroupRow,
} from "../../account-resources/accountResourcesTypes";

export type NcpRowClickParams = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  expandedCdbNo: string;
  onAcgRowClick: (row: AnyResourceRow, idx: number) => void;
  onOpenTargetGroupConnect: (row: NcpTargetGroupRow, event: MouseEvent<HTMLElement>) => void;
  onServerRowToggle: (row: AnyResourceRow) => void;
  onToggleLoadBalancerRow: (rowId: string) => void;
  onToggleNksRow: (rowId: string) => void;
  onOpenNasAccessControl: (row: NcpNasRow) => void;
  onOpenStorageAttachControl: (row: NcpStorageRow) => void;
  onToggleCdbRow: (rowId: string) => void;
};

export function handleNcpTableRowClick(
  params: NcpRowClickParams,
  row: AnyResourceRow,
  idx: number,
  event: MouseEvent<HTMLElement>,
) {
  const {
    mode,
    cdbEngine,
    onAcgRowClick,
    onOpenTargetGroupConnect,
    onServerRowToggle,
    onToggleLoadBalancerRow,
    onToggleNksRow,
    onOpenNasAccessControl,
    onOpenStorageAttachControl,
    onToggleCdbRow,
  } = params;

  if (mode === "acg") {
    event.stopPropagation();
    onAcgRowClick(row, idx);
    return;
  }
  if (mode === "target-group") {
    event.stopPropagation();
    onOpenTargetGroupConnect(row as NcpTargetGroupRow, event);
    return;
  }
  if (mode === "server") {
    event.stopPropagation();
    onServerRowToggle(row);
    return;
  }
  if (mode === "load-balancer") {
    event.stopPropagation();
    onToggleLoadBalancerRow(row.id);
    return;
  }
  if (mode === "nks") {
    event.stopPropagation();
    onToggleNksRow(row.id);
    return;
  }
  if (mode === "nas") {
    event.stopPropagation();
    onOpenNasAccessControl(row as NcpNasRow);
    return;
  }
  if (mode === "storage") {
    event.stopPropagation();
    onOpenStorageAttachControl(row as NcpStorageRow);
    return;
  }
  if (mode === "cdb" && cdbEngine !== "backup") {
    event.stopPropagation();
    onToggleCdbRow(row.id);
  }
}

export type NcpRowClassNameParams = {
  mode: ResourceMode;
  expandedAcgNo: string;
  selectedServerIds: Set<string>;
  selectedCdbNo: string;
  expandedCdbNo: string;
  expandedLoadBalancerNo: string;
  expandedNksNo: string;
  selectedNasRowId?: string;
};

export function getNcpTableRowClassName(params: NcpRowClassNameParams, row: AnyResourceRow): string {
  const {
    mode,
    expandedAcgNo,
    selectedServerIds,
    selectedCdbNo,
    expandedCdbNo,
    expandedLoadBalancerNo,
    expandedNksNo,
    selectedNasRowId,
  } = params;

  if (mode === "acg") {
    const isExpanded = row.id === expandedAcgNo;
    return `dt-row-acg ${isExpanded ? "dt-row-acg-expanded" : ""}`.trim();
  }
  if (mode === "server") {
    return selectedServerIds.has(String(row.id)) ? "network-resource-page__server-row-selected" : "";
  }
  if (mode === "cdb") {
    return [
      row.id === selectedCdbNo ? "dt-row-cdb-selected" : "",
      row.id === expandedCdbNo ? "dt-row-cdb-expanded" : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (mode === "load-balancer") {
    return row.id === expandedLoadBalancerNo ? "dt-row-lb-expanded" : "";
  }
  if (mode === "nks") {
    return row.id === expandedNksNo ? "dt-row-nks-expanded" : "";
  }
  if (mode === "nas") {
    return selectedNasRowId === row.id ? "network-resource-page__nas-row-selected" : "";
  }
  return "";
}
