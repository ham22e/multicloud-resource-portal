import type { NcpResourceDefinition } from "../types";
import { createCacheCdbTableData } from "./cdbResourceUtils";

export const ncpCdbCacheResource: NcpResourceDefinition = {
  key: "cdb:redis",
  mode: "cdb",
  cdbEngine: "redis",
  title: "Cache",
  phase: "resource",
  createTableData: createCacheCdbTableData,
};
