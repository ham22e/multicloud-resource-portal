import type { NcpResourceDefinition } from "../types";
import { createBackupCdbTableData } from "./cdbResourceUtils";

export const ncpCdbBackupResource: NcpResourceDefinition = {
  key: "cdb:backup",
  mode: "cdb",
  cdbEngine: "backup",
  title: "Backup",
  phase: "resource",
  createTableData: createBackupCdbTableData,
};
