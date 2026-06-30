import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  multiValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createNksTableData({ filteredNksRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredNksRows as AnyResourceRow[],
    columns: [
      shortTextColumn("clusterName", "클러스터 이름", { width: "20%", enableTooltip: true }),
      shortTextColumn("hypervisor", "하이퍼바이저", { width: "10%" }),
      shortTextColumn("k8sVersion", "Kubernetes 버전", { width: "13%" }),
      shortTextColumn("nodeCount", "노드 수", { width: "8%" }),
      shortTextColumn("capacity", "용량", { width: "12%" }),
      statusBadgeColumn("status", "상태", { width: "10%" }),
      shortTextColumn("vpcName", "VPC", { width: "12%" }),
      multiValueColumn("nodePools", "노드풀", {
        width: "15%",
        ariaLabel: "전체 노드풀 보기",
      }),
    ],
  };
}

export const ncpNksResource: NcpResourceDefinition = {
  key: "nks",
  mode: "nks",
  title: "NKS",
  phase: "resource",
  createTableData: createNksTableData,
};
