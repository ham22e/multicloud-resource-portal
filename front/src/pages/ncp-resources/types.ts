import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import type { ResourceTableConfig, ResourceTableData } from "../account-resources/accountResourcesTable";

export type NcpCdbRegistryKey = `cdb:${CdbEngine}`;

export type NcpResourceRegistryKey = Exclude<ResourceMode, "cdb"> | NcpCdbRegistryKey;

export type NcpResourceDefinition = {
  key: NcpResourceRegistryKey;
  mode: ResourceMode;
  title: string;
  phase: "resource";
  cdbEngine?: CdbEngine;
  createTableData: (config: ResourceTableConfig) => ResourceTableData;
};

export type NcpResourceRegistry = Record<NcpResourceRegistryKey, NcpResourceDefinition>;
