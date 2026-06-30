import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import { shortTextColumn } from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createCloudInsightTableData({ filteredCloudInsightRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredCloudInsightRows as AnyResourceRow[],
    columns: [
      shortTextColumn("resourceType", "리소스", { width: "10%" }),
      shortTextColumn("serverName", "서버명", { width: "22%", enableTooltip: true }),
      shortTextColumn("cpuMax", "CPU(Max)", {
        width: "10%",
        sortValue: (row) => {
          const value = Number(row.cpuMax);
          return Number.isNaN(value) ? -1 : value;
        },
      }),
      shortTextColumn("memoryMax", "Memory(Max)", {
        width: "12%",
        sortValue: (row) => {
          const value = Number(row.memoryMax);
          return Number.isNaN(value) ? -1 : value;
        },
      }),
      shortTextColumn("diskMax", "Disk", {
        width: "16%",
        sortValue: (row) => {
          const value = Number(row.diskMax);
          return Number.isNaN(value) ? -1 : value;
        },
      }),
      shortTextColumn("cpuMaxTimeKst", "CPU 시간", {
        width: "15%",
        sortValue: (row) => {
          const time = Date.parse(String(row.cpuMaxTimeKst ?? ""));
          return Number.isNaN(time) ? 0 : time;
        },
      }),
      shortTextColumn("memoryMaxTimeKst", "Memory 시간", {
        width: "15%",
        sortValue: (row) => {
          const time = Date.parse(String(row.memoryMaxTimeKst ?? ""));
          return Number.isNaN(time) ? 0 : time;
        },
      }),
    ],
  };
}

export const ncpCloudInsightResource: NcpResourceDefinition = {
  key: "cloud-insight",
  mode: "cloud-insight",
  title: "Cloud Insight",
  phase: "resource",
  createTableData: createCloudInsightTableData,
};
