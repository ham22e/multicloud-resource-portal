import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import { RESOURCE_MODE_CONFIG } from "../../shared/constants/resourceConfig";
import { CDB_ENGINE_LABELS } from "../account-resources/accountResourcesTypes";
import type { NcpResourceRegistryKey } from "./types";

export const NCP_RESOURCE_SPLIT_PHASE = "registry-adapter" as const;

export const NCP_RESOURCE_REGISTRY_KEYS: ReadonlyArray<NcpResourceRegistryKey> = [
  "vpc",
  "server",
  "nacl",
  "acg",
  "acg-rule",
  "subnet",
  "natgw",
  "nks",
  "public-ip",
  "storage",
  "nas",
  "object-storage",
  "load-balancer",
  "target-group",
  "cloud-insight",
  "cm",
  "subaccount",
  "cdb:mysql",
  "cdb:postgres",
  "cdb:redis",
  "cdb:backup",
] as const;

export function getNcpResourceTitle(mode: ResourceMode, cdbEngine: CdbEngine = "mysql"): string {
  if (mode === "cdb") return CDB_ENGINE_LABELS[cdbEngine];
  return RESOURCE_MODE_CONFIG[mode].label;
}
