import type { NcpImportMode } from "../../features/network/types";

export type ResourceMode =
  | "vpc"
  | "server"
  | "cdb"
  | "nacl"
  | "acg"
  | "acg-rule"
  | "subnet"
  | "natgw"
  | "nks"
  | "public-ip"
  | "storage"
  | "nas"
  | "object-storage"
  | "load-balancer"
  | "target-group"
  | "cloud-insight"
  | "cm"
  | "subaccount";

export type CdbEngine = "mysql" | "postgres" | "redis" | "backup";

export type ResourceModeConfig = {
  label: string;
  requiresVpc: boolean;
  supportsList: boolean;
  supportsServerCreate: boolean;
  supportsImportCreate: boolean;
  ready: boolean;
};

export const RESOURCE_MODE_CONFIG: Readonly<Record<ResourceMode, ResourceModeConfig>> = {
  vpc: { label: "VPC", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  server: { label: "Server", requiresVpc: true, supportsList: true, supportsServerCreate: true, supportsImportCreate: true, ready: true },
  nacl: { label: "Network ACL", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  subnet: { label: "Subnet", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  natgw: { label: "NAT Gateway", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  acg: { label: "ACG", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "acg-rule": { label: "ACG Rule", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  cdb: { label: "CDB", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "nks": { label: "NKS", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "public-ip": { label: "Public IP", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: false, ready: true },
  "storage": { label: "Storage", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "nas": { label: "NAS", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "object-storage": { label: "Object Storage", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "load-balancer": { label: "Load Balancer", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "target-group": { label: "Target Group", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
  "cloud-insight": { label: "Cloud Insight", requiresVpc: true, supportsList: true, supportsServerCreate: false, supportsImportCreate: false, ready: true },
  "cm": { label: "CM", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: false, ready: true },
  "subaccount": { label: "SubAccount", requiresVpc: false, supportsList: true, supportsServerCreate: false, supportsImportCreate: true, ready: true },
};

export type ResourceNavItem = {
  key: string;
  label: string;
  mode: ResourceMode;
  icon: string;
  cdbEngine?: CdbEngine;
};

export type ResourceCategory = {
  key: string;
  title: string;
  icon: string;
  items: ReadonlyArray<ResourceNavItem>;
};

export const RESOURCE_NAV_CATEGORIES: ReadonlyArray<ResourceCategory> = [
  {
    key: "network",
    title: "Network",
    icon: "lan",
    items: [
      { key: "vpc", label: "VPC", mode: "vpc", icon: "cloud" },
      { key: "subnet", label: "Subnet", mode: "subnet", icon: "device_hub" },
      { key: "nacl", label: "Network ACL", mode: "nacl", icon: "rule" },
      { key: "natgw", label: "NAT Gateway", mode: "natgw", icon: "route" },
    ],
  },
  {
    key: "compute",
    title: "Compute",
    icon: "dns",
    items: [
      { key: "server", label: "Server", mode: "server", icon: "memory" },
      { key: "acg", label: "ACG", mode: "acg", icon: "security" },
      { key: "acg-rule", label: "ACG Rule", mode: "acg-rule", icon: "rule" },
      { key: "public-ip", label: "Public IP", mode: "public-ip", icon: "language" },
    ],
  },
  {
    key: "storage",
    title: "Storage",
    icon: "hard_drive",
    items: [
      { key: "storage", label: "Storage", mode: "storage", icon: "hard_drive" },
      { key: "nas", label: "NAS", mode: "nas", icon: "folder_copy" },
      {
        key: "object-storage",
        label: "Object Storage",
        mode: "object-storage",
        icon: "cloud_queue",
      },
    ],
  },
  {
    key: "load-balancer",
    title: "Load Balancer",
    icon: "hub",
    items: [
      { key: "load-balancer", label: "Load Balancer", mode: "load-balancer", icon: "swap_horiz" },
      { key: "target-group", label: "Target Group", mode: "target-group", icon: "view_list" },
    ],
  },
  {
    key: "cdb",
    title: "CDB",
    icon: "database",
    items: [
      { key: "cdb-mysql", label: "MySQL", mode: "cdb", cdbEngine: "mysql", icon: "storage" },
      { key: "cdb-postgres", label: "PostgreSQL", mode: "cdb", cdbEngine: "postgres", icon: "storage" },
      { key: "cdb-cache", label: "Cache", mode: "cdb", cdbEngine: "redis", icon: "storage" },
      { key: "cdb-backup", label: "Backup", mode: "cdb", cdbEngine: "backup", icon: "backup" },
    ],
  },
  {
    key: "nks",
    title: "NKS",
    icon: "hub",
    items: [{ key: "nks", label: "NKS", mode: "nks", icon: "hub" }],
  },
  {
    key: "management",
    title: "Management",
    icon: "manage_accounts",
    items: [
      { key: "subaccount", label: "SubAccount", mode: "subaccount", icon: "badge" },
      { key: "cm", label: "CM", mode: "cm", icon: "monitoring" },
      { key: "cloud-insight", label: "Cloud Insight", mode: "cloud-insight", icon: "insights" },
    ],
  },
];

export const NCP_IMPORT_MODES: ReadonlyArray<NcpImportMode> = [
  "vpc",
  "server",
  "nacl",
  "subnet",
  "natgw",
  "acg",
  "acg-rule",
  "storage",
  "nas",
  "object-storage",
  "load-balancer",
  "target-group",
  "nks",
  "subaccount",
  "cdb",
];

export function isNcpImportMode(mode: ResourceMode): mode is NcpImportMode {
  return (NCP_IMPORT_MODES as ReadonlyArray<ResourceMode>).includes(mode);
}

export const MODE_TO_SHEET: Record<NcpImportMode, ReadonlyArray<string>> = {
  vpc: ["VPC"],
  server: ["Server", "VM", "서버"],
  nacl: ["NACL"],
  acg: ["ACG"],
  "acg-rule": ["INBOUND", "OUTBOUND"],
  subnet: ["Subnet"],
  natgw: ["NATGW"],
  storage: ["Block Storage", "Storage", "Disk"],
  nas: ["NAS"],
  "object-storage": ["ObjectStorage", "Object Storage"],
  "load-balancer": ["LoadBalancer", "Load Balancer", "Load_balancer", "LB"],
  "target-group": ["TargetGroup", "Target Group"],
  nks: ["NKS"],
  subaccount: ["Subaccount"],
  cdb: ["CDB", "CDB(MySQL)", "CDB(PostgreSQL)", "CDB(Cache)", "MySQL", "PostgreSQL", "Cache"],
};

export const REQUIRED_COLUMN_GROUPS: Record<NcpImportMode, ReadonlyArray<ReadonlyArray<string>>> = {
  server: [
    ["regionCode"],
    ["vpcName", "vpcNo"],
    ["subnetName", "subnetNo", "subnet"],
    ["networkInterface_1_accessControlGroupNoList_1", "acgName", "acg", "aclName"],
    ["serverName", "name"],
    ["os", "osName"],
    ["vCPU", "cpu", "cpuCount"],
    ["memory", "memorySize", "mem", "ram"],
    ["blockStorageMappingList_1_blockStorageSize", "osDisk", "diskSize"],
    ["networkInterface_1_ip", "privateIp", "privateIpAddress", "ip"],
    ["associateWithPublicIp", "publicIp", "usePublicIp"],
    ["loginKeyName", "loginKey", "keyName"],
  ],
  vpc: [["vpcName"], ["ipv4CidrBlock", "CIDR", "cidr"]],
  nacl: [["vpcName", "vpcNo"], ["networkAclName", "name"]],
  subnet: [
    ["vpcName", "vpcNo"],
    ["zoneCode", "zone"],
    ["subnetName", "name"],
    ["subnet", "subnetCidr", "vpcCidr"],
    ["subnetTypeCode", "subnetType", "typeCode"],
    ["usageTypeCode", "usageType", "usageTypeCd"],
  ],
  natgw: [
    ["vpcName", "vpcNo"],
    ["zoneCode", "zone"],
    ["subnetName", "subnetNo", "subnet"],
    ["natGatewayName", "natgwName", "natGatewayNm", "name"],
  ],
  acg: [["vpcName", "vpcNo"], ["accessControlGroupName", "acgName", "name"]],
  "acg-rule": [
    ["vpcName", "vpcNo", "vpc"],
    ["acgName", "name", "accessControlGroupName", "accessControlGroupNo", "acgNo", "acg"],
    ["protocolTypeCode", "protocol", "protocolCode"],
    ["sourceData", "source", "sourceValue", "sourceIp"],
    ["portRange", "port"],
  ],
  storage: [
    ["storageName", "blockStorageName", "name"],
    ["zoneCode", "zone", "zoneName", "zoneCodeName"],
    ["blockStorageVolumeTypeCode", "blockStorageTypeCode", "storageType", "storageTypeCode", "typeCode"],
    ["blockStorageSize", "size", "storageSize"],
  ],
  nas: [
    ["nasVolumeName", "volumeName", "name"],
    ["zoneCode", "zone", "zoneName"],
    ["volumeSize", "size"],
    ["volumeAllotmentProtocolTypeCode", "protocolTypeCode", "protocolCode", "protocol"],
    ["isEncryptedVolume", "isEncrypted", "encrypted"],
    ["isReturnProtection", "isReturnProtect", "returnProtection", "returnProtectionVolume"],
  ],
  "object-storage": [["bucketName", "name"]],
  "load-balancer": [["loadBalancerName", "lbName", "name"]],
  "target-group": [["targetGroupName", "name"]],
  nks: [
    ["vpcName", "vpcNo"],
    ["subnetName", "subnetNo", "subnet"],
    ["clusterName", "name"],
    ["nodepool_cpu", "cpu", "CPU"],
    ["nodepool_memory", "memory", "Memory"],
  ],
  subaccount: [["subAccountId", "subAccountName", "name"]],
  cdb: [
    [
      "serviceName",
      "serviceNameForRedis",
      "mysqlServiceName",
      "postgresqlServiceName",
      "redisServiceName",
      "cloudMysqlServiceName",
      "cloudPostgresqlServiceName",
      "cloudCacheServiceName",
      "name",
    ],
  ],
};

export const REQUIRED_COLUMN_GROUPS_BY_CDB_ENGINE: Record<CdbEngine, ReadonlyArray<ReadonlyArray<string>>> = {
  mysql: [
    ["vpcName", "vpcNo"],
    ["subnetName", "subnetNo", "subnet"],
    [
      "cloudMysqlServiceName",
      "mysqlServiceName",
      "serviceName",
      "serviceNameForMysql",
      "name",
    ],
    ["engineVersionCode"],
    ["cpu", "CPU"],
    ["memory", "Memory"],
    ["cloudMysqlUserName", "userName", "user", "userId", "USER_ID"],
    ["cloudMysqlUserPassword", "userPassword", "password", "pw", "USER_PW"],
  ],
  postgres: [
    ["vpcName", "vpcNo"],
    ["subnetName", "subnetNo", "subnet"],
    [
      "cloudPostgresqlServiceName",
      "postgresqlServiceName",
      "serviceName",
      "serviceNameForPostgresql",
      "name",
    ],
    ["engineVersionCode"],
    ["cpu", "CPU"],
    ["memory", "Memory"],
    ["cloudPostgresqlUserName", "userName", "user", "userId", "USER_ID"],
    ["cloudPostgresqlUserPassword", "userPassword", "password", "pw", "USER_PW"],
  ],
  redis: [
    ["vpcName", "vpcNo"],
    ["subnetName", "subnetNo", "subnet"],
    [
      "cloudCacheServiceName",
      "cacheServiceName",
      "redisServiceName",
      "serviceNameForRedis",
      "name",
    ],
    ["cloudCacheDbmsCode", "cacheDbmsCode", "dbmsCode", "dbms"],
    ["engineVersionCode"],
    ["memory", "Memory"],
    ["cloudCacheUserName", "userName", "user", "userId", "USER_ID"],
    ["cloudCacheUserPassword", "userPassword", "password", "pw", "USER_PW"],
  ],
  backup: [["serviceName"]],
};
