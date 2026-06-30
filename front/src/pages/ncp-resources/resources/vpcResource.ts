import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  networkValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createVpcTableData({ filteredVpcRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredVpcRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "VPC 이름", { width: "24%" }),
      networkValueColumn("cidr", "IPv4 CIDR", { width: "22%" }),
      shortTextColumn("region", "리전", { width: "12%" }),
      statusBadgeColumn("status", "상태", { width: "12%" }),
      shortTextColumn("createdAt", "생성일시", { width: "30%" }),
    ],
  };
}

export const ncpVpcResource: NcpResourceDefinition = {
  key: "vpc",
  mode: "vpc",
  title: "VPC",
  phase: "resource",
  createTableData: createVpcTableData,
};
