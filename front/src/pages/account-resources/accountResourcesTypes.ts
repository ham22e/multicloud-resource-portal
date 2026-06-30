import type { NcpAcgRuleDirection } from "../../features/network/types";
import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import { RESOURCE_MODE_CONFIG } from "../../shared/constants/resourceConfig";

export type SearchScope = string;

export const isValidResourceMode = (value: string | null): value is ResourceMode => value !== null && value in RESOURCE_MODE_CONFIG;

export type PageLocationState = {
  accountAlias?: string;
  accountRegion?: string;
  openImport?: boolean;
};

export type AccountResourceViewState = {
  mode?: ResourceMode;
  cdbEngine?: CdbEngine;
  regionCode?: string;
  vpcNo?: string;
  query?: string;
  searchScope?: SearchScope;
};


export const REGION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "KR", label: "KR" },
  { value: "KRS", label: "KRS" },
];

export const CDB_ENGINE_LABELS: Readonly<Record<CdbEngine, string>> = {
  mysql: "MySQL",
  postgres: "PostgreSQL",
  redis: "Cache",
  backup: "Backup",
};

export const STORAGE_PREFIX = "mc_console_resources_view_v1";
export const PAGE_SIZE_OPTIONS = [10, 30, 50] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number] | "all";

export type LoadBalancerIpPopup = {
  row: NcpLoadBalancerRow;
  x: number;
  y: number;
};

export type PopupPair = {
  label: string;
  value: string;
  nowrap?: boolean;
};

export type BaseResourceRow = {
  id: string;
  name: string;
  status: string;
  raw: unknown;
  [key: string]: unknown;
};

export type NcpVpcRow = BaseResourceRow & {
  cidr: string;
  region: string;
  createdAt: string;
};

export type NcpAclRow = BaseResourceRow & {
  isDefault: string;
  vpcName: string;
};

export type NcpSubnetRow = BaseResourceRow & {
  acl: string;
  createdAt?: string;
  zone: string;
  vpcName: string;
  type: string;
  usage: string;
  subnet: string;
};

export type NcpNatRow = BaseResourceRow & {
  publicIp: string;
  vpcName: string;
  type: string;
  subnetName: string;
  zone: string;
  routeConnected: boolean;
};

export type NcpAcgRow = BaseResourceRow & {
  vpcName: string;
  isDefault: string;
  linkedResources: string;
  acgNo: string;
};

export type NcpAcgRuleFormState = {
  protocolTypeCode: string;
  sourceData: string;
  portRange: string;
  ruleDescription: string;
};

export type NcpAcgRuleRow = BaseResourceRow & {
  protocol: string;
  source: string;
  port: string;
  description: string;
  direction: NcpAcgRuleDirection;
  acgNo: string;
};

export type NcpCdbRow = BaseResourceRow & {
  dbType: string;
  vpcName: string;
  serviceName: string;
  serverNo?: string;
  selectedServerNo?: string;
  port?: string;
  role: string;
  isHa: string;
  isMultiZone: string;
  haMultiZone: string;
  generation: string;
  subnet: string;
  zone: string;
  server: string;
  serverSpec: string;
  storage: string;
  privateIp: string;
  privateDomain: string;
  config: string;
  servers: string;
};

export type NcpCdbBackupRow = BaseResourceRow & {
  dbType: string;
  serviceName: string;
  retention: string;
  backupTime: string;
  lastBackupDate: string;
};

export type NcpServerRow = BaseResourceRow & {
  hypervisor: string;
  os: string;
  serverType: string;
  publicIp: string;
  vpcName: string;
  subnetNo?: string;
  subnetName: string;
  cpu: string;
  memory: string;
  statusLabel: string;
  loginKeyName?: string;
};

export type NcpPublicIpRow = BaseResourceRow & {
  publicIp: string;
  instanceNo: string;
  instanceName: string;
  vpcName: string;
};

export type NcpStorageRow = BaseResourceRow & {
  zone: string;
  typeCode: string;
  size: string;
  encrypted: string;
  server: string;
};

export type NcpNasRow = BaseResourceRow & {
  zone: string;
  size: string;
  protocol: string;
  encrypted: string;
  returnProtection: string;
};

export type NcpObjectBucketRow = BaseResourceRow & {
  bucketName: string;
};

export type NcpNksRow = BaseResourceRow & {
  clusterName: string;
  hypervisor: string;
  k8sVersion: string;
  nodeCount: string;
  capacity: string;
  vpcName: string;
  nodePools: string;
};

export type NcpSubaccountRow = BaseResourceRow & {
  no: string;
  loginId: string;
  userName: string;
  email: string;
  consoleAccess: string;
  apiGatewayAccess: string;
  accountState: string;
  policies: string;
  policyNames: string[];
  createdAt: string;
};

export type NcpCertificateRow = BaseResourceRow & {
  certificateNo: string;
  certificateName: string;
  domainAddress: string;
  validStartDate: string;
  validEndDate: string;
  statusName: string;
};

export type NcpCloudInsightRow = BaseResourceRow & {
  resourceType: string;
  serverName: string;
  cpuMax: string;
  memoryMax: string;
  diskMax: string;
  cpuMaxTimeKst: string;
  memoryMaxTimeKst: string;
};

export type NcpLoadBalancerRow = BaseResourceRow & {
  vpcName: string;
  listenerNos: string;
  listeners: string;
  listenersSimple: string;
  type: string;
  network: string;
  throughput: string;
  ip: string;
  ipList: string[];
  domain: string;
  publicIpList: string[];
  memo: string;
};

export type NcpTargetGroupLbInfo = {
  status: string;
  name: string;
  network: string;
  type: string;
  throughput: string;
  ip: string;
  domain: string;
};

export type NcpTargetGroupRow = BaseResourceRow & {
  no: string;
  vpcName: string;
  targetType: string;
  protocol: string;
  port: string;
  healthProtocol: string;
  healthPort: string;
  method: string;
  targets: string;
  lbName: string;
  targetNameList: string[];
  targetNoList: string[];
  lbInfo: NcpTargetGroupLbInfo;
};

export type AnyResourceRow = BaseResourceRow & {
  "__select"?: string;
  no?: string;
  cidr?: string;
  region?: string;
  createdAt?: string;
  isDefault?: string;
  vpcName?: string;
  acl?: string;
  zone?: string;
  type?: string;
  usage?: string;
  subnet?: string;
  subnetName?: string;
  publicIp?: string;
  linkedResources?: string;
  acgNo?: string;
  clusterName?: string;
  k8sVersion?: string;
  nodeCount?: string;
  nodePools?: string;
  loginId?: string;
  userName?: string;
  email?: string;
  consoleAccess?: string;
  apiGatewayAccess?: string;
  accountState?: string;
  policies?: string;
  certificateNo?: string;
  certificateName?: string;
  domainAddress?: string;
  validStartDate?: string;
  validEndDate?: string;
  statusName?: string;
  protocol?: string;
  source?: string;
  port?: string;
  description?: string;
  direction?: NcpAcgRuleDirection;
  hypervisor?: string;
  os?: string;
  serverType?: string;
  cpu?: string;
  memory?: string;
  statusLabel?: string;
  storage?: string;
  instanceNo?: string;
  instanceName?: string;
  dbType?: string;
  serviceName?: string;
  retention?: string;
  backupTime?: string;
  lastBackupDate?: string;
  isHa?: string;
  isMultiZone?: string;
  haMultiZone?: string;
  generation?: string;
  config?: string;
  servers?: string;
  role?: string;
  serverSpec?: string;
  listeners?: string;
  listenersSimple?: string;
  listenerNos?: string;
  network?: string;
  throughput?: string;
  ip?: string;
  ipList?: string[];
  memo?: string;
  targetType?: string;
  healthProtocol?: string;
  method?: string;
  healthPort?: string;
  targets?: string;
  targetNoList?: string | string[];
  resourceType?: string;
  serverName?: string;
  cpuMax?: string;
  memoryMax?: string;
  diskMax?: string;
  cpuMaxTimeKst?: string;
  memoryMaxTimeKst?: string;
  privateIp?: string;
  privateDomain?: string;
};

export function storageKeyForAccount(accountId: string | null) {
  return `${STORAGE_PREFIX}:${accountId || "default"}`;
}

export function loadAccountResourceState(accountId: string | null): AccountResourceViewState {
  try {
    const raw = window.sessionStorage.getItem(storageKeyForAccount(accountId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<AccountResourceViewState>;
    return parsed ?? {};
  } catch {
    return {};
  }
}

export function saveAccountResourceState(accountId: string | null, next: AccountResourceViewState) {
  try {
    window.sessionStorage.setItem(storageKeyForAccount(accountId), JSON.stringify(next));
  } catch {
    // noop
  }
}
