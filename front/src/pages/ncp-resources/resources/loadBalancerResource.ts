import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  longTextColumn,
  multiValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";
import { toText } from "../shared/columns";

function createLoadBalancerTableData({ filteredLoadBalancerRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredLoadBalancerRows as AnyResourceRow[],
    columns: [
      {
        ...shortTextColumn("name", "이름", { width: 220, enableTooltip: true }),
        render: (row) => toText(row.name),
      },
      statusBadgeColumn("status", "상태", { width: 120 }),
      shortTextColumn("network", "네트워크", { width: 110 }),
      shortTextColumn("type", "유형", { width: 110 }),
      shortTextColumn("throughput", "부하 처리 성능", { width: 140 }),
      shortTextColumn("vpcName", "VPC", { width: 180 }),
      multiValueColumn("listenerNos", "LB 리스너 No.", {
        ariaLabel: "전체 리스너 보기",
        cellClassName: "network-resource-page__cell-lb-listener",
      }),
      longTextColumn("memo", "메모", {
        ariaLabel: "전체 메모 보기",
        cellClassName: "network-resource-page__long-text-cell-td",
      }),
    ],
  };
}

export const ncpLoadBalancerResource: NcpResourceDefinition = {
  key: "load-balancer",
  mode: "load-balancer",
  title: "Load Balancer",
  phase: "resource",
  createTableData: createLoadBalancerTableData,
};
