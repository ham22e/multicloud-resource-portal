import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import { toText } from "../shared/columns";

function getCacheMemoryText(row: Record<string, unknown>): string {
  const generation = toText(row.generation, "-");
  const spec = toText(row.serverSpec, "-");
  const memoryOnly = spec.includes(",") ? spec.split(",")[1].trim().replace(/\s*Mem$/i, "") : "-";
  if (generation === "-" && memoryOnly === "-") return "-";
  if (generation === "-") return memoryOnly;
  if (memoryOnly === "-") return generation;
  return `${generation}-${memoryOnly}`;
}

function createMysqlLikeCdbTableData({ activeCdbRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: activeCdbRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "DB Service 이름", { width: "18%", enableTooltip: true }),
      shortTextColumn("role", "DB Role", { width: "8%" }),
      shortTextColumn("server", "DB Server 이름", { width: "18%", enableTooltip: true }),
      shortTextColumn("serverSpec", "DB Server 타입", { width: "14%" }),
      shortTextColumn("storage", "데이터 스토리지", { width: "12%" }),
      statusBadgeColumn("status", "Status", { width: "10%" }),
      shortTextColumn("vpcName", "VPC", { width: "10%" }),
      shortTextColumn("subnet", "Subnet", { width: "10%" }),
    ],
  };
}

export function createMysqlCdbTableData(config: ResourceTableConfig): ResourceTableData {
  return createMysqlLikeCdbTableData(config);
}

export function createPostgresCdbTableData(config: ResourceTableConfig): ResourceTableData {
  return createMysqlLikeCdbTableData(config);
}

export function createCacheCdbTableData({ activeCdbRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: activeCdbRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "서비스 이름", { width: "22%", enableTooltip: true }),
      shortTextColumn("role", "Cache Server Role", { width: "12%" }),
      {
        key: "memory",
        header: "Memory",
        width: "18%",
        sortable: true,
        render: (row) => getCacheMemoryText(row as Record<string, unknown>),
        sortValue: (row) => getCacheMemoryText(row as Record<string, unknown>),
      },
      statusBadgeColumn("status", "Status", { width: "12%" }),
      shortTextColumn("vpcName", "VPC", { width: "18%" }),
      shortTextColumn("subnet", "Subnet", { width: "18%" }),
    ],
  };
}

export function createBackupCdbTableData({ activeCdbRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: activeCdbRows as AnyResourceRow[],
    columns: [
      shortTextColumn("dbType", "DB", { width: "12%" }),
      shortTextColumn("name", "서비스 이름", { width: "24%", enableTooltip: true }),
      shortTextColumn("retention", "파일 보관 기간", { width: "16%" }),
      shortTextColumn("backupTime", "백업 시간", { width: "18%" }),
      shortTextColumn("lastBackupDate", "마지막 백업 날짜", { width: "30%" }),
    ],
  };
}
