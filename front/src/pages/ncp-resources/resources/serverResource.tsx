import type { ChangeEvent } from "react";
import type { Column } from "../../../shared/components/table/DataTable";
import {
  actionColumn,
  shortTextColumn,
  stackedMetaColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import type { NcpResourceDefinition } from "../types";
import { toText } from "../shared/columns";

function createServerTableData(config: ResourceTableConfig): ResourceTableData {
  const {
    filteredServerRows,
    selectedServerIds,
    onToggleServerSelection,
    isAllServerSelected = false,
    onToggleAllServerSelection,
    isServerActionPending = false,
  } = config;

  const columns: Column<AnyResourceRow>[] = [
    actionColumn("__select", {
      header: (
        <input
          type="checkbox"
          aria-label="서버 전체 선택"
          checked={isAllServerSelected}
          disabled={isServerActionPending || filteredServerRows.length === 0}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            onToggleAllServerSelection?.(event.currentTarget.checked);
          }}
          onClick={(event) => event.stopPropagation()}
        />
      ),
      width: "50px",
      render: (row) => {
        const serverId = String(row.id);
        const checked = selectedServerIds?.has(serverId) ?? false;
        return (
          <input
            type="checkbox"
            aria-label={`${row.name || "서버"} 선택`}
            checked={checked}
            disabled={isServerActionPending}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              onToggleServerSelection?.(serverId, event.currentTarget.checked);
            }}
            onClick={(event) => event.stopPropagation()}
          />
        );
      },
    }),
    {
      ...shortTextColumn("name", "서버명", { width: "18%", enableTooltip: true }),
      render: (row) => <span className="resource-truncate">{toText(row.name)}</span>,
    },
    stackedMetaColumn("os", "OS / Hypervisor", {
      width: "20%",
      primary: (row) => toText(row.os, "-"),
      secondary: (row) => toText(row.hypervisor, "-"),
    }),
    shortTextColumn("serverType", "서버 타입", { width: "12%" }),
    {
      ...shortTextColumn("cpu", "사양", { width: "14%" }),
      render: (row) => {
        const cpu = toText(row.cpu, "-");
        const memory = toText(row.memory, "-");
        const memoryText = memory === "-" ? "-" : `${memory} GB`;
        return `${cpu} vCPU / ${memoryText}`;
      },
      tooltip: () => "",
    },
    stackedMetaColumn("publicIp", "네트워크", {
      width: "24%",
      primary: (row) => toText(row.publicIp, "-"),
      secondary: (row) => `${toText(row.vpcName, "-")} / ${toText(row.subnetName, "-")}`,
    }),
    statusBadgeColumn("statusLabel", "상태", { width: "8%" }),
  ];

  return { rows: filteredServerRows as AnyResourceRow[], columns };
}

export const ncpServerResource: NcpResourceDefinition = {
  key: "server",
  mode: "server",
  title: "Server",
  phase: "resource",
  createTableData: createServerTableData,
};
