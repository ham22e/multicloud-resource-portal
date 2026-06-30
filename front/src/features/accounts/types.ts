export type CloudProvider = "AWS" | "NCP" | "KT Cloud" | "GCP" | "Naver Cloud";
export type AccountUiProvider = "NCP" | "KT Cloud";
export type AccountSelectProvider = "NCP" | "KTC";

export type ResourceStatus = "Running" | "Stopped" | "Pending" | "Failed";

export type CloudResource = {
  id: string;
  name: string;
  status: ResourceStatus;
  ip: string;
  cpuCore: number;
  memoryGb: number;
  region: string;
  updatedAt: string;
  provider: CloudProvider;
};

export type AccountResource = {
  accountId: string;
  accountAlias: string;
  provider: CloudProvider;
  region: string;
  resources: CloudResource[];
};

export type NcpServerRaw = {
  serverInstanceNo?: string;
  serverInstanceStatusName?: string;
  serverInstanceStatus?: {
    code?: string;
    codeName?: string;
    codeNameKo?: string;
  } | string;
  serverName?: string;
  vpcNo?: string;
  vpcName?: string;
  regionCode?: string;
  ip?: string;
  privateIp?: string;
  publicIp?: string;
  networkInterfaceList?: Array<{
    ip?: string;
    networkInterfaceType?: {
      codeName?: string;
    };
  }>;
  memorySize?: number;
  memory?: number | string;
  cpuCount?: number;
  vCPU?: number | string;
  createDate?: string;
  updatedAt?: string;
};

export type NcpZoneCode = "gov" | "pub";
export type KtcZoneCode = "gd1" | "d1" | "d2" | "d3" | "gd4";

export type NcpVpc = {
  vpcNo: string;
  vpcName: string;
};

export type NcpSubnet = {
  subnetNo: string;
  subnetName: string;
};

export type NcpAccessControlGroup = {
  accessControlGroupNo: string;
  accessControlGroupName: string;
};

export type CreateNcpServerPayload = {
  regionCode: string;
  vpcName: string;
  subnetName: string;
  networkInterface_1_accessControlGroupNoList_1: string;
  networkInterface_1_accessControlGroupNoList_2?: string;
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

// 추가
export type CloudAccount = {
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
  id: string;
  alias: string;
  provider: string; // 'naver' | 'kt' | 'NCP' etc.
  createdAt: string;
  regions: string[];
  isVerified: boolean;
};

export type CreateAccountData = {
  provider: "naver" | "kt" | string;
  alias: string;
  accessKeyId: string;
  secretAccessKey: string;
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
};
