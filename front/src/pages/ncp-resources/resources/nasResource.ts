import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createNasTableData({ filteredNasRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredNasRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "NAS 이름", { width: "24%", enableTooltip: true }),
      shortTextColumn("zone", "Zone", { width: "10%" }),
      shortTextColumn("size", "용량", { width: "16%" }),
      shortTextColumn("protocol", "프로토콜", { width: "12%" }),
      shortTextColumn("encrypted", "암호화", { width: "12%" }),
      shortTextColumn("returnProtection", "반납 보호", { width: "14%" }),
      statusBadgeColumn("status", "상태", { width: "12%" }),
    ],
  };
}

export const ncpNasResource: NcpResourceDefinition = {
  key: "nas",
  mode: "nas",
  title: "NAS",
  phase: "resource",
  createTableData: createNasTableData,
};
