import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  networkValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createSubnetTableData({ filteredSubnetRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredSubnetRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "Subnet 이름", { width: "20%" }),
      networkValueColumn("subnet", "IP 범위", { width: "20%" }),
      shortTextColumn("zone", "가용 Zone", { width: "12%" }),
      shortTextColumn("vpcName", "VPC", { width: "18%" }),
      shortTextColumn("type", "타입", { width: "10%" }),
      shortTextColumn("usage", "사용 유형", { width: "10%" }),
      statusBadgeColumn("status", "상태", { width: "10%" }),
    ],
  };
}

export const ncpSubnetResource: NcpResourceDefinition = {
  key: "subnet",
  mode: "subnet",
  title: "Subnet",
  phase: "resource",
  createTableData: createSubnetTableData,
};
