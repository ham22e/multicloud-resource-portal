import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { NcpResourceDefinition, NcpResourceRegistry, NcpResourceRegistryKey } from "../types";
import { ncpAcgResource } from "./acgResource";
import { ncpAcgRuleResource } from "./acgRuleResource";
import { ncpCdbBackupResource } from "./cdbBackupResource";
import { ncpCdbCacheResource } from "./cdbCacheResource";
import { ncpCdbMysqlResource } from "./cdbMysqlResource";
import { ncpCdbPostgresResource } from "./cdbPostgresResource";
import { ncpCertificateResource } from "./certificateResource";
import { ncpCloudInsightResource } from "./cloudInsightResource";
import { ncpLoadBalancerResource } from "./loadBalancerResource";
import { ncpNaclResource } from "./naclResource";
import { ncpNasResource } from "./nasResource";
import { ncpNatGatewayResource } from "./natGatewayResource";
import { ncpNksResource } from "./nksResource";
import { ncpObjectStorageResource } from "./objectStorageResource";
import { ncpPublicIpResource } from "./publicIpResource";
import { ncpServerResource } from "./serverResource";
import { ncpStorageResource } from "./storageResource";
import { ncpSubaccountResource } from "./subaccountResource";
import { ncpSubnetResource } from "./subnetResource";
import { ncpTargetGroupResource } from "./targetGroupResource";
import { ncpVpcResource } from "./vpcResource";

export const NCP_RESOURCE_REGISTRY: NcpResourceRegistry = {
  vpc: ncpVpcResource,
  server: ncpServerResource,
  nacl: ncpNaclResource,
  acg: ncpAcgResource,
  "acg-rule": ncpAcgRuleResource,
  subnet: ncpSubnetResource,
  natgw: ncpNatGatewayResource,
  nks: ncpNksResource,
  "public-ip": ncpPublicIpResource,
  storage: ncpStorageResource,
  nas: ncpNasResource,
  "object-storage": ncpObjectStorageResource,
  "load-balancer": ncpLoadBalancerResource,
  "target-group": ncpTargetGroupResource,
  "cloud-insight": ncpCloudInsightResource,
  cm: ncpCertificateResource,
  subaccount: ncpSubaccountResource,
  "cdb:mysql": ncpCdbMysqlResource,
  "cdb:postgres": ncpCdbPostgresResource,
  "cdb:redis": ncpCdbCacheResource,
  "cdb:backup": ncpCdbBackupResource,
};

export function getNcpResourceRegistryKey(mode: ResourceMode, cdbEngine: CdbEngine = "mysql"): NcpResourceRegistryKey {
  if (mode === "cdb") {
    return `cdb:${cdbEngine}`;
  }

  return mode;
}

export function getNcpResourceDefinition(mode: ResourceMode, cdbEngine: CdbEngine = "mysql"): NcpResourceDefinition {
  return NCP_RESOURCE_REGISTRY[getNcpResourceRegistryKey(mode, cdbEngine)];
}

export function createNcpResourceTableData(config: ResourceTableConfig): ResourceTableData {
  return getNcpResourceDefinition(config.mode, config.cdbEngine).createTableData(config);
}

export function listNcpResourceDefinitions(): NcpResourceDefinition[] {
  return Object.values(NCP_RESOURCE_REGISTRY);
}

export {
  ncpAcgResource,
  ncpAcgRuleResource,
  ncpCdbBackupResource,
  ncpCdbCacheResource,
  ncpCdbMysqlResource,
  ncpCdbPostgresResource,
  ncpCertificateResource,
  ncpCloudInsightResource,
  ncpLoadBalancerResource,
  ncpNaclResource,
  ncpNasResource,
  ncpNatGatewayResource,
  ncpNksResource,
  ncpObjectStorageResource,
  ncpPublicIpResource,
  ncpServerResource,
  ncpStorageResource,
  ncpSubaccountResource,
  ncpSubnetResource,
  ncpTargetGroupResource,
  ncpVpcResource,
};
