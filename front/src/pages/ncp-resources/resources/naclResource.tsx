import type { Column } from "../../../shared/components/table/DataTable";
import {
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import type { NcpResourceDefinition } from "../types";

function createNaclTableData({ filteredAclRows }: ResourceTableConfig): ResourceTableData {
  const columns: Column<AnyResourceRow>[] = [
    shortTextColumn("name", "ACL 이름", { width: "32%" }),
    shortTextColumn("vpcName", "VPC", { width: "30%" }),
    statusBadgeColumn("status", "상태", { width: "16%" }),
    {
      key: "isDefault",
      header: "유형",
      width: "22%",
      sortable: true,
      render: (row) => {
        const isDefault = String(row.isDefault ?? "").includes("기본");
        return (
          <span className={`resource-type-chip ${isDefault ? "is-default" : "is-general"}`}>
            <span className="material-symbols-outlined resource-type-chip__icon" aria-hidden>
              {isDefault ? "verified" : "adjust"}
            </span>
            <span>{isDefault ? "기본" : "일반"}</span>
          </span>
        );
      },
      tooltip: () => "",
    },
  ];

  return { rows: filteredAclRows as AnyResourceRow[], columns };
}

export const ncpNaclResource: NcpResourceDefinition = {
  key: "nacl",
  mode: "nacl",
  title: "Network ACL",
  phase: "resource",
  createTableData: createNaclTableData,
};
