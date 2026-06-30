import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  networkValueColumn,
  previewRevealColumn,
  shortTextColumn,
} from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";
import { toText } from "../shared/columns";

function normalizeProtocolLabel(value: unknown): string {
  const text = toText(value, "-").trim();
  if (text === "-" || text.length === 0) {
    return "-";
  }

  return text
    .replace(/\s+protocol$/i, "")
    .replace(/\s+protocal$/i, "")
    .trim();
}

function createTargetGroupTableData({ filteredTargetGroupRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredTargetGroupRows as AnyResourceRow[],
    columns: [
      shortTextColumn("name", "이름", { width: "22%", enableTooltip: true }),
      shortTextColumn("targetType", "Target 유형", { width: "12%" }),
      previewRevealColumn("lbName", "연결 로드밸런서", {
        width: "20%",
        maxWidth: "min(24vw, 280px)",
        ariaLabel: "전체 연결 로드밸런서명 보기",
      }),
      {
        ...networkValueColumn("protocol", "프로토콜/포트", { width: "16%" }),
        render: (row) => `${normalizeProtocolLabel(row.protocol)} / ${toText(row.port, "-")}`,
        tooltip: () => "",
      },
      {
        ...networkValueColumn("healthProtocol", "헬스체크", { width: "16%" }),
        render: (row) => `${normalizeProtocolLabel(row.healthProtocol)} / ${toText(row.healthPort, "-")}`,
        tooltip: () => "",
      },
      shortTextColumn("vpcName", "VPC", { width: "14%" }),
    ],
  };
}

export const ncpTargetGroupResource: NcpResourceDefinition = {
  key: "target-group",
  mode: "target-group",
  title: "Target Group",
  phase: "resource",
  createTableData: createTargetGroupTableData,
};
