import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  multiValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createAcgTableData({ filteredAcgRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredAcgRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "ACG 이름", { width: "24%", enableTooltip: true }),
      statusBadgeColumn("status", "상태", { width: "14%" }),
      shortTextColumn("isDefault", "유형", { width: "10%" }),
      {
        ...multiValueColumn("linkedResources", "연결 리소스", {
          width: "52%",
          ariaLabel: "전체 연결 리소스 보기",
        }),
        cellClassName: "network-resource-page__cell-acg-linked",
      },
    ],
  };
}

export const ncpAcgResource: NcpResourceDefinition = {
  key: "acg",
  mode: "acg",
  title: "ACG",
  phase: "resource",
  createTableData: createAcgTableData,
};
