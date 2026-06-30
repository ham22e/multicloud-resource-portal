import type { NcpResourceDefinition } from "../types";
import { createPostgresCdbTableData } from "./cdbResourceUtils";

export const ncpCdbPostgresResource: NcpResourceDefinition = {
  key: "cdb:postgres",
  mode: "cdb",
  cdbEngine: "postgres",
  title: "PostgreSQL",
  phase: "resource",
  createTableData: createPostgresCdbTableData,
};
