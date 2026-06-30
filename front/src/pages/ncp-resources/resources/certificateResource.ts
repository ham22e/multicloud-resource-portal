import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createCertificateTableData({ filteredCertificateRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredCertificateRows as AnyResourceRow[],
    columns: [
      shortTextColumn("certificateName", "이름", { width: "18%", enableTooltip: true }),
      shortTextColumn("domainAddress", "도메인 주소", { width: "28%", enableTooltip: true }),
      shortTextColumn("validStartDate", "인증서 유효 시작일", { width: "20%" }),
      shortTextColumn("validEndDate", "인증서 유효 종료일", { width: "20%" }),
      statusBadgeColumn("statusName", "상태", { width: "14%" }),
    ],
  };
}

export const ncpCertificateResource: NcpResourceDefinition = {
  key: "cm",
  mode: "cm",
  title: "CM",
  phase: "resource",
  createTableData: createCertificateTableData,
};
