import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  longTextColumn,
  multiValueColumn,
  networkValueColumn,
  shortTextColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createAcgRuleTableData({ filteredAcgRuleRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredAcgRuleRows as AnyResourceRow[],
    columns: [
      shortTextColumn("protocol", "Protocol", { width: "14%" }),
      multiValueColumn("source", "Source", {
        width: "28%",
        ariaLabel: "전체 Source 보기",
      }),
      networkValueColumn("port", "Port", { width: "16%" }),
      longTextColumn("description", "Description", {
        width: "28%",
        ariaLabel: "전체 Description 보기",
      }),
      shortTextColumn("direction", "Direction", { width: "14%" }),
    ],
  };
}

export const ncpAcgRuleResource: NcpResourceDefinition = {
  key: "acg-rule",
  mode: "acg-rule",
  title: "ACG Rule",
  phase: "resource",
  createTableData: createAcgRuleTableData,
};
