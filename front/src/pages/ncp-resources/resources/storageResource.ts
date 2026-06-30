import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  multiValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";
 

function createStorageTableData({ filteredStorageRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredStorageRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "스토리지명", { width: "25%", enableTooltip: true }),
      shortTextColumn("zone", "Zone", { width: "10%" }),
      shortTextColumn("typeCode", "타입", { width: "13%" }),
      shortTextColumn("size", "크기", { width: "11%" }),
      shortTextColumn("encrypted", "암호화", { width: "10%" }),
      multiValueColumn("server", "연결 서버", {
        width: "20%",
        ariaLabel: "전체 연결 서버 보기",
        cellClassName: "network-resource-page__cell-storage-server",
      }),
      statusBadgeColumn("status", "상태", { width: "11%" }),
    ],
  };
}

export const ncpStorageResource: NcpResourceDefinition = {
  key: "storage",
  mode: "storage",
  title: "Storage",
  phase: "resource",
  createTableData: createStorageTableData,
};
