import type { Column } from "../../../shared/components/table/DataTable";
import {
  longTextColumn,
  multiValueColumn,
  networkValueColumn,
  previewRevealColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { KtResourceMode, KtRow } from "../types";

type KtColumnSpec = {
  key: string;
  header: string;
  sortType?: "number" | "date" | "text";
  width?: number | string;
  cellOverflow?: "ellipsis" | "wrap" | "scroll" | "clamp-2";
};

const KT_COLUMNS_BY_MODE: Record<KtResourceMode, KtColumnSpec[]> = {
  tier: [
    { key: "name", header: "이름", cellOverflow: "ellipsis" },
    { key: "zoneid", header: "Zone", cellOverflow: "ellipsis" },
    { key: "type", header: "타입", cellOverflow: "ellipsis" },
    { key: "cidr", header: "CIDR", width: 220, cellOverflow: "scroll" },
    { key: "vlan", header: "VLAN", cellOverflow: "ellipsis" },
    { key: "gateway", header: "Gateway", cellOverflow: "ellipsis" },
    { key: "status", header: "상태", cellOverflow: "ellipsis" },
  ],
  server: [
    { key: "name", header: "서버명", width: "22%", cellOverflow: "ellipsis" },
    { key: "zone", header: "Zone", width: "10%", cellOverflow: "ellipsis" },
    { key: "ip", header: "IP", width: "18%", cellOverflow: "ellipsis" },
    { key: "secondaryIp", header: "Secondary IP", width: "14%", cellOverflow: "ellipsis" },
    { key: "flavor", header: "CPU/Memory", width: "14%", cellOverflow: "ellipsis" },
    { key: "tier", header: "Tier", width: "10%", cellOverflow: "ellipsis" },
    { key: "status", header: "상태", width: "12%", cellOverflow: "ellipsis" },
  ],
  firewall: [
    { key: "no", header: "No.", width: "5%", cellOverflow: "ellipsis" },
    { key: "action", header: "액션", width: "7%", cellOverflow: "ellipsis" },
    { key: "source_network", header: "Source Network", width: "9%", cellOverflow: "ellipsis" },
    { key: "source_cidr", header: "Source CIDR", width: "16%", cellOverflow: "scroll" },
    { key: "protocol", header: "프로토콜", width: "8%", cellOverflow: "ellipsis" },
    { key: "destination_network", header: "Destination Network", width: "10%", cellOverflow: "ellipsis" },
    { key: "destination_cidr", header: "Destination CIDR", width: "16%", cellOverflow: "scroll" },
    { key: "destination_port", header: "Destination Port", width: "10%", cellOverflow: "ellipsis" },
    { key: "status", header: "상태", width: "8%", cellOverflow: "ellipsis" },
    { key: "comments", header: "설명", width: "11%", cellOverflow: "clamp-2" },
  ],
  "load-balancer": [
    { key: "id", header: "No.", width: "6%", cellOverflow: "ellipsis" },
    { key: "zonename", header: "Zone", width: "8%", cellOverflow: "ellipsis" },
    { key: "name", header: "이름", width: "18%", cellOverflow: "ellipsis" },
    { key: "state", header: "상태", width: "8%", cellOverflow: "ellipsis" },
    { key: "loadbalanceroption", header: "옵션", width: "12%", cellOverflow: "ellipsis" },
    { key: "servicetype", header: "타입", width: "12%", cellOverflow: "ellipsis" },
    { key: "serviceip", header: "IP", width: "20%", cellOverflow: "ellipsis" },
    { key: "serviceport", header: "Port", width: "12%", cellOverflow: "ellipsis" },
  ],
  ip: [
    { key: "ip", header: "IP", width: "14%", cellOverflow: "ellipsis" },
    { key: "zoneid", header: "Zone", width: "10%", cellOverflow: "ellipsis" },
    { key: "type", header: "타입", width: "10%", cellOverflow: "ellipsis" },
    { key: "vmName", header: "서버명", width: "20%", cellOverflow: "ellipsis" },
    { key: "privateendport", header: "Private Port", width: "12%", cellOverflow: "ellipsis" },
    { key: "publicport", header: "Public Port", width: "12%", cellOverflow: "ellipsis" },
    { key: "protocol", header: "Protocol", width: "10%", cellOverflow: "ellipsis" },
    { key: "status", header: "상태", width: "12%", cellOverflow: "ellipsis" },
  ],
  volume: [
    { key: "name", header: "이름", width: "22%", cellOverflow: "ellipsis" },
    { key: "zone", header: "Zone", width: "10%", cellOverflow: "ellipsis" },
    { key: "status", header: "상태", width: "12%", cellOverflow: "ellipsis" },
    { key: "size", header: "용량(GB)", width: "10%", cellOverflow: "ellipsis" },
    { key: "type", header: "종류", width: "10%", cellOverflow: "ellipsis" },
    { key: "bootable", header: "구분", width: "10%", cellOverflow: "ellipsis" },
    { key: "serverName", header: "연결 VM", width: "18%", cellOverflow: "ellipsis" },
    { key: "device", header: "연결 정보", width: "8%", cellOverflow: "ellipsis" },
  ],
  monitoring: [
    { key: "ip", header: "IP", sortType: "text", cellOverflow: "ellipsis" },
    { key: "server", header: "서버명", sortType: "text", cellOverflow: "ellipsis" },
    { key: "cpuMax", header: "CPU Max(%)", sortType: "number", cellOverflow: "ellipsis" },
    { key: "memoryMax", header: "Memory Max(%)", sortType: "number", cellOverflow: "ellipsis" },
    { key: "cpuMaxTime", header: "CPU 최대 시각", sortType: "date", cellOverflow: "ellipsis" },
    { key: "memoryMaxTime", header: "메모리 최대 시각", sortType: "date", cellOverflow: "ellipsis" },
  ],
};

export const KT_MODE_CATEGORY_LABEL: Record<KtResourceMode, string> = {
  tier: "Computing",
  server: "Computing",
  firewall: "Computing",
  volume: "Computing",
  ip: "Computing",
  "load-balancer": "Network",
  monitoring: "Management",
};

export function makeKtColumns(mode: KtResourceMode, rows: KtRow[]): Column<KtRow>[] {
  const specs = KT_COLUMNS_BY_MODE[mode];
  const keySet = new Set<string>();

  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      if (key !== "id") keySet.add(key);
    });
  });

  if (mode === "server") {
    const serverColumns = [
      shortTextColumn<KtRow>("name", "서버명", { width: "22%", enableTooltip: true }),
      shortTextColumn<KtRow>("zone", "Zone", { width: "10%" }),
      networkValueColumn<KtRow>("ip", "IP", { width: "18%" }),
      multiValueColumn<KtRow>("secondaryIp", "Secondary IP", {
        width: "14%",
        ariaLabel: "전체 Secondary IP 보기",
      }),
      shortTextColumn<KtRow>("flavor", "CPU/Memory", { width: "14%" }),
      multiValueColumn<KtRow>("tier", "Tier", {
        width: "10%",
        ariaLabel: "전체 Tier 보기",
      }),
      statusBadgeColumn<KtRow>("status", "상태", { width: "12%" }),
    ];

    const filteredServerColumns = serverColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredServerColumns.length > 0) {
      return filteredServerColumns;
    }
  }

  if (mode === "firewall") {
    const firewallColumns = [
      shortTextColumn<KtRow>("no", "No.", { width: "5%" }),
      shortTextColumn<KtRow>("action", "액션", { width: "7%" }),
      shortTextColumn<KtRow>("source_network", "Source Network", { width: "9%" }),
      multiValueColumn<KtRow>("source_cidr", "Source CIDR", {
        width: "16%",
        ariaLabel: "전체 Source CIDR 보기",
      }),
      shortTextColumn<KtRow>("protocol", "프로토콜", { width: "8%" }),
      shortTextColumn<KtRow>("destination_network", "Destination Network", { width: "10%" }),
      multiValueColumn<KtRow>("destination_cidr", "Destination CIDR", {
        width: "16%",
        ariaLabel: "전체 Destination CIDR 보기",
      }),
      networkValueColumn<KtRow>("destination_port", "Destination Port", { width: "10%" }),
      statusBadgeColumn<KtRow>("status", "상태", { width: "8%" }),
      longTextColumn<KtRow>("comments", "설명", {
        width: "11%",
        ariaLabel: "전체 설명 보기",
      }),
    ];

    const filteredFirewallColumns = firewallColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredFirewallColumns.length > 0) {
      return filteredFirewallColumns;
    }
  }

  if (mode === "load-balancer") {
    const loadBalancerColumns = [
      shortTextColumn<KtRow>("id", "No.", { width: "6%" }),
      shortTextColumn<KtRow>("zonename", "Zone", { width: "8%" }),
      shortTextColumn<KtRow>("name", "이름", { width: "18%", enableTooltip: true }),
      statusBadgeColumn<KtRow>("state", "상태", { width: "8%" }),
      shortTextColumn<KtRow>("loadbalanceroption", "옵션", { width: "12%" }),
      shortTextColumn<KtRow>("servicetype", "타입", { width: "12%" }),
      networkValueColumn<KtRow>("serviceip", "IP", { width: "20%" }),
      networkValueColumn<KtRow>("serviceport", "Port", { width: "12%" }),
    ];

    const filteredLoadBalancerColumns = loadBalancerColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredLoadBalancerColumns.length > 0) {
      return filteredLoadBalancerColumns;
    }
  }

  if (mode === "tier") {
    const tierColumns = [
      shortTextColumn<KtRow>("name", "이름", { enableTooltip: true }),
      shortTextColumn<KtRow>("zoneid", "Zone"),
      shortTextColumn<KtRow>("type", "타입"),
      networkValueColumn<KtRow>("cidr", "CIDR", {
        width: 220,
      }),
      shortTextColumn<KtRow>("vlan", "VLAN"),
      networkValueColumn<KtRow>("gateway", "Gateway"),
      statusBadgeColumn<KtRow>("status", "상태"),
    ];

    const filteredTierColumns = tierColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredTierColumns.length > 0) {
      return filteredTierColumns;
    }
  }

  if (mode === "ip") {
    const ipColumns = [
      networkValueColumn<KtRow>("ip", "IP", { width: "14%" }),
      shortTextColumn<KtRow>("zoneid", "Zone", { width: "10%" }),
      shortTextColumn<KtRow>("type", "타입", { width: "10%" }),
      previewRevealColumn<KtRow>("vmName", "서버명", {
        width: "20%",
        maxWidth: "min(24vw, 280px)",
        ariaLabel: "전체 서버명 보기",
      }),
      networkValueColumn<KtRow>("privateendport", "Private Port", { width: "12%" }),
      networkValueColumn<KtRow>("publicport", "Public Port", { width: "12%" }),
      shortTextColumn<KtRow>("protocol", "Protocol", { width: "10%" }),
      statusBadgeColumn<KtRow>("status", "상태", { width: "12%" }),
    ];

    const filteredIpColumns = ipColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredIpColumns.length > 0) {
      return filteredIpColumns;
    }
  }

  if (mode === "volume") {
    const volumeColumns = [
      shortTextColumn<KtRow>("name", "이름", { width: "22%", enableTooltip: true }),
      shortTextColumn<KtRow>("zone", "Zone", { width: "10%" }),
      statusBadgeColumn<KtRow>("status", "상태", { width: "12%" }),
      shortTextColumn<KtRow>("size", "용량(GB)", { width: "10%" }),
      shortTextColumn<KtRow>("type", "종류", { width: "10%" }),
      shortTextColumn<KtRow>("bootable", "구분", { width: "10%" }),
      previewRevealColumn<KtRow>("serverName", "연결 VM", {
        width: "18%",
        maxWidth: "min(22vw, 260px)",
        ariaLabel: "전체 연결 VM 보기",
      }),
      shortTextColumn<KtRow>("device", "연결 정보", { width: "8%" }),
    ];

    const filteredVolumeColumns = volumeColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredVolumeColumns.length > 0) {
      return filteredVolumeColumns;
    }
  }

  if (mode === "monitoring") {
    const monitoringColumns = [
      shortTextColumn<KtRow>("zone", "Zone", {
        sortValue: (row) => String(row.zone ?? ""),
      }),
      shortTextColumn<KtRow>("server", "서버명", {
        enableTooltip: true,
        sortValue: (row) => String(row.server ?? ""),
      }),
      shortTextColumn<KtRow>("cpuMax", "CPU Max(%)", {
        sortValue: (row) => {
          const value = Number(row.cpuMax);
          return Number.isNaN(value) ? -1 : value;
        },
      }),
      shortTextColumn<KtRow>("memoryMax", "Memory Max(%)", {
        sortValue: (row) => {
          const value = Number(row.memoryMax);
          return Number.isNaN(value) ? -1 : value;
        },
      }),
      shortTextColumn<KtRow>("cpuMaxTime", "CPU 최대 시각", {
        sortValue: (row) => {
          const time = Date.parse(String(row.cpuMaxTime ?? ""));
          return Number.isNaN(time) ? 0 : time;
        },
      }),
      shortTextColumn<KtRow>("memoryMaxTime", "메모리 최대 시각", {
        sortValue: (row) => {
          const time = Date.parse(String(row.memoryMaxTime ?? ""));
          return Number.isNaN(time) ? 0 : time;
        },
      }),
    ];

    const filteredMonitoringColumns = monitoringColumns.filter((column) => keySet.has(String(column.key)));
    if (filteredMonitoringColumns.length > 0) {
      return filteredMonitoringColumns;
    }
  }

  const modeColumns = specs
    .filter((spec) => keySet.has(spec.key))
    .map((spec) => {
      return {
        key: spec.key,
        header: spec.header,
        width: spec.width,
        cellOverflow: spec.cellOverflow,
        sortable: true,
        align: "left" as const,
        render: (row: KtRow) => String(row[spec.key] ?? "-"),
        sortValue: (row: KtRow) => {
          const raw = row[spec.key];
          if (spec.sortType === "number") {
            const n = Number(raw);
            return Number.isNaN(n) ? -1 : n;
          }
          if (spec.sortType === "date") {
            const time = Date.parse(String(raw ?? ""));
            return Number.isNaN(time) ? 0 : time;
          }
          return String(raw ?? "");
        },
        tooltip: undefined,
        ellipsis: spec.cellOverflow !== "scroll" && spec.cellOverflow !== "wrap" && spec.cellOverflow !== "clamp-2",
      };
    });

  if (modeColumns.length > 0) {
    return modeColumns as Column<KtRow>[];
  }

  const fallback = keySet.size > 0 ? Array.from(keySet) : ["status", "name"];
  return fallback.map((key) => ({
    key,
    header: key,
    sortable: true,
    align: "left",
    render: (row) => String(row[key] ?? "-"),
  })) as Column<KtRow>[];
}
