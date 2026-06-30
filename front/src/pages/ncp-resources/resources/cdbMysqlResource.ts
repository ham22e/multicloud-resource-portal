import type { NcpResourceDefinition } from "../types";
import { createMysqlCdbTableData } from "./cdbResourceUtils";

export const ncpCdbMysqlResource: NcpResourceDefinition = {
  key: "cdb:mysql",
  mode: "cdb",
  cdbEngine: "mysql",
  title: "MySQL",
  phase: "resource",
  createTableData: createMysqlCdbTableData,
};
