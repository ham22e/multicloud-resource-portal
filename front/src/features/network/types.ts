export type NetworkStatus = {
  code?: string;
  codeName?: string;
};

export type NcpVpc = {
  vpcNo: string;
  vpcName: string;
  ipv4CidrBlock?: string;
  regionCode?: string;
  vpcStatus?: NetworkStatus;
  createDate?: string;
};

export type NcpNetworkAcl = {
  networkAclNo: string;
  networkAclName: string;
  vpcName: string;
  networkAclStatus?: NetworkStatus;
  isDefault?: boolean;
};

export type NcpSubnet = {
  subnetNo: string;
  subnetName: string;
  subnet?: string;
  zoneCode?: string;
  vpcName: string;
  networkAclName?: string;
  subnetType?: NetworkStatus;
  usageType?: NetworkStatus;
  subnetStatus?: NetworkStatus;
};

export type NcpNatGateway = {
  natGatewayInstanceNo: string;
  natGatewayName: string;
  publicIp?: string | null;
  zoneCode?: string;
  vpcName?: string;
  subnetName?: string;
  natGatewayType?: NetworkStatus;
  natGatewayInstanceStatus?: NetworkStatus;
};

export type NcpLoadBalancerListener = {
  protocolType?: string | NetworkStatus;
  protocolTypeCode?: string;
  port?: string | number;
  targetGroupNo?: string;
  loadBalancerListenerNo?: string;
  listenerNo?: string;
  loadBalancerListenerInstanceNo?: string;
};

export type NcpLoadBalancer = {
  loadBalancerInstanceNo?: string;
  loadBalancerName?: string;
  vpcName?: string;
  vpcNo?: string;
  publicIpList?: Array<string>;
  loadBalancerIpList?: Array<string>;
  loadBalancerDomain?: string;
  loadBalancerType?: NetworkStatus;
  loadBalancerTypeCode?: string;
  loadBalancerNetworkType?: NetworkStatus;
  loadBalancerNetworkTypeCode?: string;
  throughputType?: NetworkStatus;
  throughputTypeCode?: string;
  loadBalancerInstanceStatus?: string | NetworkStatus;
  loadBalancerInstanceStatusName?: string;
  loadBalancerListenerList?: NcpLoadBalancerListener[];
  loadBalancerListenerNoList?: Array<string | number>;
  loadBalancerDescription?: string;
  loadBalancerInstanceDescription?: string;
  description?: string;
};

export type NcpTargetGroup = {
  targetGroupNo?: string;
  targetGroupName?: string;
  vpcName?: string;
  vpcNo?: string;
  targetType?: NetworkStatus;
  targetTypeCode?: string;
  targetGroupProtocolType?: NetworkStatus;
  targetGroupProtocolTypeCode?: string;
  targetGroupPort?: string | number;
  healthCheckProtocolType?: NetworkStatus;
  healthCheckProtocolTypeCode?: string;
  healthCheckPort?: string | number;
  healthCheckHttpMethodType?: NetworkStatus;
  healthCheckHttpMethodTypeCode?: string;
  targetNoList?: Array<string>;
  serverNameList?: Array<string>;
  lbInfo?: {
    status?: string;
    name?: string;
    network?: string;
    type?: string;
    throughput?: string;
    ip?: string;
    Domain?: string;
    domain?: string;
    serverNameList?: Array<string>;
  };
};

export type NcpServer = {
  serverInstanceNo: string;
  serverInstanceStatusName?: string;
  serverInstanceStatus?: string | NetworkStatus;
  serverName?: string;
  vpcNo?: string;
  vpcName?: string;
  regionCode?: string;
  privateIp?: string;
  publicIp?: string;
  zoneCode?: string;
  createDate?: string;
  serverProductCode?: string;
  hypervisorType?: string;
  osName?: string;
  serverType?: string;
  subnetName?: string;
  cpu?: string | number;
  memorySize?: string | number;
  blockStorageSize?: string | number;
  loginKeyName?: string;
};

export type NcpNksNode = {
  serverName?: string;
  nodePoolName?: string;
  serverImageName?: string;
  serverSpec?: string;
  privateIp?: string;
  statusName?: string;
  k8sStatus?: string;
};

export type NcpNksNodePool = {
  instanceNo?: number | string;
  name?: string;
  nodeCount?: number | string;
  k8sVersion?: string;
  productCode?: string;
  serverSpecCode?: string;
  softwareCode?: string;
  storageSize?: number | string;
  subnetNameList?: string[];
  subnetNoList?: Array<number | string>;
  autoscale?: {
    enabled?: boolean;
    min?: number | string;
    max?: number | string;
  };
  status?: string;
  nodes?: NcpNksNode[];
};

export type NcpNksCluster = {
  id?: number | string;
  instanceNo?: number | string;
  uuid?: string;
  name?: string;
  clusterType?: string;
  cpuCount?: number | string;
  memorySize?: number | string;
  endpoint?: string;
  authType?: string;
  iamAuth?: boolean;
  isDefaultIamAuth?: boolean;
  hypervisorCode?: string;
  k8sVersion?: string;
  kubeNetworkPlugin?: string;
  loginKeyName?: string;
  nodeCount?: number | string;
  nodeMaxCount?: number | string;
  capacity?: number | string;
  acgName?: string;
  acgNo?: number | string;
  publicNetwork?: boolean;
  returnProtection?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  regionCode?: string;
  zoneCode?: string;
  zoneNo?: number | string;
  vpcName?: string;
  vpcNo?: number | string;
  subnetName?: string;
  subnetNoList?: Array<number | string>;
  lbPublicSubnetName?: string;
  lbPublicSubnetNo?: number | string;
  lbPrivateSubnetName?: string;
  lbPrivateSubnetNo?: number | string;
  subnetLbName?: string;
  subnetLbNo?: number | string;
  log?: {
    audit?: boolean;
  };
  subnetNameList?: string[];
  nodePool?: NcpNksNodePool[];
};

export type NcpSubaccountPolicy = {
  policyName?: string;
};

export type NcpSubaccount = {
  subAccountNo?: string;
  subAccountId?: string;
  loginId?: string;
  name?: string;
  email?: string;
  canConsoleAccess?: boolean;
  canAPIGatewayAccess?: boolean;
  active?: boolean;
  createTime?: string;
  policies?: NcpSubaccountPolicy[];
};

export type NcpCertificate = {
  certificateNo?: string;
  certificateName?: string;
  domainAddress?: string;
  validStartDate?: string;
  validEndDate?: string;
  statusName?: string;
};

export type CreateNcpCertificatePayload = {
  certificateName: string;
  privateKey: string;
  publicKeyCertificate: string;
  certificateChain: string;
};

export type NcpCloudInsightDisk = {
  mount?: string;
  usage?: number | string;
};

export type NcpCloudInsightItem = {
  resourceType?: string;
  serverName?: string;
  cpuMax?: number | string;
  memoryMax?: number | string;
  cpuMaxTimeKst?: string;
  memoryMaxTimeKst?: string;
  diskList?: NcpCloudInsightDisk[];
};

export type NcpPublicIp = {
  publicIpInstanceNo: string;
  publicIp?: string;
  publicIpInstanceStatus?: NetworkStatus;
  publicIpInstanceStatusName?: string;
  serverInstanceNo?: string;
  serverName?: string;
  loadBalancerName?: string;
};

export type NcpStorage = {
  blockStorageInstanceNo: string;
  blockStorageName?: string;
  blockStorageVolumeType?: {
    code?: string;
    codeName?: string;
  };
  blockStorageVolumeTypeCode?: string;
  blockStorageSize?: string | number;
  maxIopsThroughput?: string | number;
  isEncryptedVolume?: string | boolean;
  zoneCode?: string;
  blockStorageInstanceStatusName?: string;
  blockStorageInstanceStatus?: NetworkStatus;
  serverInstanceName?: string;
  hypervisorType?: {
    codeName?: string;
  };
};

export type NcpNas = {
  nasVolumeInstanceNo: string;
  volumeName?: string;
  volumeSize?: string | number;
  volumeAllotmentProtocolType?: {
    code?: string;
    codeName?: string;
  };
  volumeAllotmentProtocolTypeCode?: string;
  volumeAllotmentProtocolTypeName?: string;
  isEncryptedVolume?: string | boolean;
  isReturnProtection?: string | boolean;
  zoneCode?: string;
  nasVolumeInstanceStatus?: NetworkStatus;
  nasVolumeInstanceStatusName?: string;
};

export type NcpObjectStorageBucket = {
  bucketName: string;
};

export type NcpAcg = {
  accessControlGroupNo: string;
  accessControlGroupName: string;
  vpcName?: string;
  accessControlGroupStatus?: NetworkStatus;
  isDefault?: boolean;
  attachedResources?: Array<{
    type?: string;
    name?: string;
  }>;
};

export type NcpAcgRuleDirection = "INBND" | "OTBND";

export type NcpAcgRule = {
  protocolTypeCode?: string;
  protocolTypeName?: string;
  ipBlock?: string;
  sourceValue?: string;
  accessControlGroupName?: string;
  accessControlGroupSequence?: string;
  accessControlGroupRuleDescription?: string;
  portRange?: string;
};

export type AddNcpAcgRulePayload = {
  regionCode: string;
  vpcName: string;
  acgName: string;
  rules: Array<{
    protocolTypeCode: string;
    sourceData: string;
    portRange: string;
    acgRuleDescription: string;
  }>;
};

export type CreateNcpVpcPayload = {
  regionCode: string;
  vpcName: string;
  ipv4CidrBlock: string;
};

export type CreateNcpAclPayload = {
  regionCode: string;
  vpcName: string;
  networkAclName: string;
};

export type CreateNcpSubnetPayload = {
  regionCode: string;
  zoneCode: string;
  vpcName: string;
  subnetName: string;
  subnet: string;
  networkAclName?: string | null;
  subnetTypeCode: string;
  usageTypeCode: string;
};

export type CreateNcpNatGatewayPayload = {
  regionCode: string;
  zoneCode: string;
  vpcName: string;
  subnetName: string;
  natGatewayName: string;
  publicIpInstanceNo?: string | null;
};

export type CreateNcpAcgPayload = {
  regionCode: string;
  vpcName: string;
  accessControlGroupName: string;
};

export type CreateNcpServerPayload = {
  regionCode: string;
  vpcName: string;
  subnetName: string;
  networkInterface_1_accessControlGroupNoList_1: string;
  serverName: string;
  os: string;
  vCPU: number;
  memory: number;
  useASpec: boolean;
  blockStorageMappingList_1_blockStorageSize: number;
  networkInterface_1_ip: string;
  associateWithPublicIp: "O" | "X";
  loginKeyName: string;
  initScriptName?: string | null;
  networkInterface_2_subnetName?: string;
  networkInterface_2_ip?: string;
};

export type AddNcpTargetGroupServerPayload = {
  regionCode: string;
  targetGroupNo: string;
  serverInstances: string[];
  vpcNo?: string;
};

export type CdbProvider = "mysql" | "postgres" | "redis" | "backup";

export type NcpCdbServer = {
  cloudMysqlServerInstanceNo?: string;
  cloudMysqlServerName?: string;
  cloudPostgresqlServerInstanceNo?: string;
  cloudPostgresqlServerName?: string;
  cloudCacheServerInstanceNo?: string;
  cloudCacheServerName?: string;
  cloudMysqlServerInstanceStatusName?: string;
  cloudPostgresqlServerInstanceStatusName?: string;
  cloudCacheServerInstanceStatusName?: string;
  cloudMysqlServerRole?: NetworkStatus | { codeName?: string; code?: string };
  cloudPostgresqlServerRole?: NetworkStatus | { codeName?: string; code?: string };
  cloudCacheServerRole?: NetworkStatus | { codeName?: string; code?: string };
  privateIp?: string;
  privateDomain?: string;
  zoneCode?: string;
  vpcName?: string;
  subnetName?: string;
  cpuCount?: number | string;
  memorySize?: number | string;
  dataStorageSize?: number | string;
};

export type NcpCdbMysql = {
  cloudMysqlInstanceNo: string;
  cloudMysqlServiceName: string;
  cloudMysqlInstanceStatusName?: string;
  cloudMysqlInstanceStatus?: string | NetworkStatus;
  vpcName?: string;
  regionCode?: string;
  isHa?: boolean | string;
  isMultiZone?: boolean | string;
  generationCode?: string;
  accessControlGroupNameList?: Array<string>;
  accessControlGroupNoList?: Array<string>;
  cloudMysqlConfigList?: Array<{ paramName?: string; paramValue?: string }>;
  configGroupName?: string;
  cloudMysqlServerInstanceList?: NcpCdbServer[];
};

export type NcpCdbPostgres = {
  cloudPostgresqlInstanceNo: string;
  cloudPostgresqlServiceName: string;
  cloudPostgresqlInstanceStatusName?: string;
  cloudPostgresqlInstanceStatus?: string | NetworkStatus;
  vpcName?: string;
  regionCode?: string;
  isHa?: boolean | string;
  isMultiZone?: boolean | string;
  accessControlGroupNameList?: Array<string>;
  accessControlGroupNoList?: Array<string>;
  cloudPostgresqlConfigList?: Array<{ paramName?: string; paramValue?: string }>;
  cloudPostgresqlServerInstanceList?: NcpCdbServer[];
};

export type NcpCdbCache = {
  cloudCacheInstanceNo: string;
  cloudCacheServiceName: string;
  cloudCacheInstanceStatusName?: string;
  cloudCacheInstanceStatus?: string | NetworkStatus;
  vpcName?: string;
  regionCode?: string;
  isHa?: boolean | string;
  isMultiZone?: boolean | string;
  role?: NetworkStatus;
  generationCode?: string;
  configGroupName?: string;
  accessControlGroupNameList?: Array<string>;
  accessControlGroupNoList?: Array<string>;
  cloudCacheServerInstanceList?: NcpCdbServer[];
};

export type NcpCdbBackup = {
  dbType: string;
  serviceName: string;
  backupFileRetentionPeriod?: string | number;
  backupTime?: string;
  lastBackupDate?: string;
};

export type NcpImportMode =
  | "vpc"
  | "server"
  | "nacl"
  | "subnet"
  | "natgw"
  | "acg"
  | "acg-rule"
  | "storage"
  | "nas"
  | "object-storage"
  | "load-balancer"
  | "target-group"
  | "nks"
  | "subaccount"
  | "cdb";

export type ExcelSheetRow = Record<string, unknown>;
