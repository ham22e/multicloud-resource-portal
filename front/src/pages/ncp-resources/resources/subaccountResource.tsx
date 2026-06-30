import type { Column } from "../../../shared/components/table/DataTable";
import {
  actionColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow, NcpSubaccountRow } from "../../account-resources/accountResourcesTypes";
import type { NcpResourceDefinition } from "../types";

function createSubaccountTableData(config: ResourceTableConfig): ResourceTableData {
  const { filteredSubaccountRows, onOpenSubaccountPolicies } = config;

  const columns: Column<AnyResourceRow>[] = [
    shortTextColumn("loginId", "로그인 아이디", { width: "14%", enableTooltip: true }),
    shortTextColumn("userName", "사용자명", { width: "12%", enableTooltip: true }),
    shortTextColumn("email", "메일 주소", { width: "22%", enableTooltip: true }),
    shortTextColumn("consoleAccess", "콘솔 접근", { width: "10%" }),
    shortTextColumn("apiGatewayAccess", "API 접근", { width: "10%" }),
    statusBadgeColumn("accountState", "상태", { width: "10%" }),
    {
      ...actionColumn("policies", {
        header: "할당 정책",
        width: "12%",
        cellClassName: "dt-center",
        render: (row) => {
          const policyNames = Array.isArray((row as NcpSubaccountRow).policyNames)
            ? (row as NcpSubaccountRow).policyNames.filter((name) => name !== "-")
            : [];
          if (policyNames.length === 0) return "-";
          const preview = policyNames.slice(0, 1);
          const remainingCount = policyNames.length - preview.length;
          const title = preview[0] ?? "-";
          return (
            <button
              type="button"
              className="account-resource-page__subaccount-policy-summary"
              onClick={(event) => {
                event.stopPropagation();
                onOpenSubaccountPolicies?.(row as NcpSubaccountRow);
              }}
              disabled={!onOpenSubaccountPolicies}
            >
              <span className="account-resource-page__subaccount-policy-summary__title">{title}</span>
              {remainingCount > 0 ? (
                <span className="account-resource-page__subaccount-policy-summary__badge">+{remainingCount}</span>
              ) : null}
            </button>
          );
        },
      }),
    },
    shortTextColumn("createdAt", "생성 일시", { width: "10%" }),
  ];

  return { rows: filteredSubaccountRows as AnyResourceRow[], columns };
}

export const ncpSubaccountResource: NcpResourceDefinition = {
  key: "subaccount",
  mode: "subaccount",
  title: "SubAccount",
  phase: "resource",
  createTableData: createSubaccountTableData,
};
