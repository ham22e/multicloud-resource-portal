import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import { shortTextColumn } from "../../../shared/components/table/columnPresets";
import type { NcpResourceDefinition } from "../types";

function createObjectStorageTableData({ filteredObjectStorageRows }: ResourceTableConfig): ResourceTableData {
  return {
    rows: filteredObjectStorageRows as AnyResourceRow[],
    columns: [shortTextColumn("name", "버킷명", { width: "100%", enableTooltip: true })],
  };
}

export const ncpObjectStorageResource: NcpResourceDefinition = {
  key: "object-storage",
  mode: "object-storage",
  title: "Object Storage",
  phase: "resource",
  createTableData: createObjectStorageTableData,
};
