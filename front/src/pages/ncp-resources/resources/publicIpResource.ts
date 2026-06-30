import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  networkValueColumn,
  previewRevealColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createPublicIpTableData({ filteredPublicIpRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredPublicIpRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "Public IP ID", { width: "18%" }),
      networkValueColumn("publicIp", "공인 IP", { width: "18%" }),
      statusBadgeColumn("status", "상태", { width: "12%" }),
      shortTextColumn("instanceNo", "연결 대상 번호", { width: "18%" }),
      previewRevealColumn("instanceName", "연결 대상명", {
        width: "20%",
        maxWidth: "min(24vw, 280px)",
        ariaLabel: "전체 연결 대상명 보기",
      }),
      shortTextColumn("vpcName", "VPC", { width: "14%" }),
    ],
  };
}

export const ncpPublicIpResource: NcpResourceDefinition = {
  key: "public-ip",
  mode: "public-ip",
  title: "Public IP",
  phase: "resource",
  createTableData: createPublicIpTableData,
};
