import type {
  AddNcpAcgRulePayload,
  CreateNcpAcgPayload,
  CreateNcpAclPayload,
  CreateNcpNatGatewayPayload,
  CreateNcpServerPayload,
  CreateNcpSubnetPayload,
  CreateNcpVpcPayload,
  ExcelSheetRow,
  NcpImportMode,
} from "../types";
import type { CdbEngine } from "../../../shared/constants/resourceConfig";

function toStr(value: unknown) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

export type ResourceCreatePayloadByMode =
  | CreateNcpVpcPayload
  | CreateNcpAclPayload
  | CreateNcpSubnetPayload
  | CreateNcpNatGatewayPayload
  | CreateNcpAcgPayload
  | AddNcpAcgRulePayload
  | CreateNcpServerPayload
  | Record<string, unknown>;

function mapVarchar(value: unknown): string | null {
  const next = toStr(value);
  return next ? next : null;
}

function mapBoolLike(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "Y" : "N";
  const text = String(value).trim().toLowerCase();
  if (!text) return "";
  if (["y", "yes", "true", "1", "on", "o"].includes(text)) return "Y";
  if (["n", "no", "false", "0", "off", "x"].includes(text)) return "N";
  return text;
}

function parseBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  const next = toStr(value).trim().toLowerCase();
  if (!next) return fallback;
  if ("y|1|true|on|o|yes".split("|").includes(next)) return true;
  if ("n|0|false|off|x|no".split("|").includes(next)) return false;
  return fallback;
}

function parseNumber(value: unknown): number | null {
  const next = toStr(value);
  if (!next) return null;
  const numeric = Number(next);
  return Number.isFinite(numeric) ? numeric : null;
}

function parsePublicIpFlag(value: unknown): "O" | "X" {
  const normalized = mapBoolLike(value).toUpperCase();
  if (!normalized) {
    const text = toStr(value).toUpperCase();
    if (text === "O") return "O";
    if (text === "X") return "X";
    return "X";
  }
  return normalized === "Y" ? "O" : "X";
}

export function formatRowsForMode(
  mode: NcpImportMode,
  rows: ExcelSheetRow[],
  regionCode: string,
  vpcName: string,
  defaults?: { acgName?: string },
  cdbEngine?: CdbEngine,
): ResourceCreatePayloadByMode[] {
  const normalizedRegion = regionCode || "KR";

  switch (mode) {
    case "vpc":
      return rows
        .map((row) => {
          const payload: CreateNcpVpcPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            vpcName: toStr(row.vpcName),
            ipv4CidrBlock: toStr(row.ipv4CidrBlock || row.CIDR || row.cidr),
          };
          return payload;
        })
        .filter((payload) => Boolean(payload.vpcName && payload.ipv4CidrBlock));

    case "nacl":
      return rows
        .map((row) => {
          const payload: CreateNcpAclPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            vpcName: toStr(row.vpcName || row.vpcNo),
            networkAclName: toStr(row.networkAclName || row.name),
          };
          return payload;
        })
        .filter((payload) => Boolean(payload.vpcName && payload.networkAclName));

    case "subnet":
      return rows
        .map((row) => {
          const acl = mapVarchar(row.networkAclName || row.networkAclNo);
          const payload: CreateNcpSubnetPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            zoneCode: toStr(row.zoneCode || row.zone),
            vpcName: toStr(row.vpcName || row.vpcNo || vpcName),
            subnetName: toStr(row.subnetName || row.name),
            subnet: toStr(row.subnet || row.subnetCidr || row.vpcCidr),
            networkAclName: acl,
            subnetTypeCode: toStr(row.subnetTypeCode || row.subnetType || row.typeCode),
            usageTypeCode: toStr(row.usageTypeCode || row.usageType || row.usageTypeCd),
          };
          return payload;
        })
        .filter((payload) => {
          return Boolean(
            payload.vpcName &&
              payload.subnetName &&
              payload.zoneCode &&
              payload.subnet &&
              payload.subnetTypeCode &&
              payload.usageTypeCode
          );
        });

    case "natgw":
      return rows
        .map((row) => {
          const rawPublicIp = toStr(row.publicIpInstanceNo || row.publicIp || row.publicIpNo || row.publicIpId);
          const upperPublicIp = rawPublicIp.toUpperCase();
          const normalizedPublicIp =
            !rawPublicIp || upperPublicIp === "NULL" || upperPublicIp === "NONE" || upperPublicIp === "-" ? null : rawPublicIp;

          const payload: CreateNcpNatGatewayPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            zoneCode: toStr(row.zoneCode || row.zone),
            vpcName: toStr(row.vpcName || row.vpcNo || row.vpc || vpcName),
            subnetName: toStr(row.subnetName || row.subnetNo || row.subnet || row.name),
            natGatewayName: toStr(row.natGatewayName || row.natgwName || row.natGatewayNm || row.name),
            publicIpInstanceNo: normalizedPublicIp,
          };
          return payload;
        })
        .filter((payload) => Boolean(payload.vpcName && payload.subnetName && payload.natGatewayName && payload.zoneCode));
    case "acg":
      return rows
        .map((row) => {
          const payload: CreateNcpAcgPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            vpcName: toStr(row.vpcName || row.vpcNo || vpcName),
            accessControlGroupName: toStr(row.accessControlGroupName || row.name || row.acgName),
          };
          return payload;
        })
        .filter((payload) => Boolean(payload.vpcName && payload.accessControlGroupName));
    case "server":
      return rows
        .map((row) => {
          const payload: CreateNcpServerPayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            vpcName: toStr(row.vpcName || row.vpcNo || vpcName),
            subnetName: toStr(row.subnetName || row.subnetNo || row.subnet),
            networkInterface_1_accessControlGroupNoList_1: toStr(
              row.networkInterface_1_accessControlGroupNoList_1 || row.accessControlGroupName || row.acgName || row.aclName,
            ),
            serverName: toStr(row.serverName || row.name),
            os: toStr(row.os || row.osName),
            vCPU: Number(parseNumber(row.vCPU ?? row.cpu ?? row.cpuCount ?? row.cpu_size) ?? 0),
            memory: Number(parseNumber(row.memory ?? row.memorySize ?? row.mem) ?? 0),
            useASpec: parseBoolean(row.useASpec ?? row.aSpec ?? row.use_a_spec, true),
            blockStorageMappingList_1_blockStorageSize: Number(
              parseNumber(
                row.blockStorageMappingList_1_blockStorageSize ||
                  row.osDisk ||
                  row.diskSize ||
                  row.blockStorageSize ||
                  row.storageSize,
              ) ?? 0,
            ),
            networkInterface_1_ip: toStr(row.networkInterface_1_ip || row.privateIp || row.privateIpAddress || row.ipAddress || row.ip),
            associateWithPublicIp: parsePublicIpFlag(
              row.associateWithPublicIp || row.publicIp || row.withPublicIp || row.usePublicIp,
            ),
            loginKeyName: toStr(row.loginKeyName || row.loginKey || row.keyName),
            initScriptName: toStr(
              row.initScriptName || row.initScript || row.initScriptFile || row.scriptName,
            ) || null,
            networkInterface_2_subnetName: row.networkInterface_2_subnetName
              ? toStr(row.networkInterface_2_subnetName)
              : toStr(row.networkInterface_2_subnetNo || row.secondarySubnetName),
            networkInterface_2_ip: row.networkInterface_2_ip ? toStr(row.networkInterface_2_ip) : toStr(row.secondaryIp),
          };
          return payload;
        })
        .filter(
          (payload) =>
            Boolean(payload.vpcName) &&
            Boolean(payload.subnetName) &&
            Boolean(payload.networkInterface_1_accessControlGroupNoList_1) &&
            Boolean(payload.serverName) &&
            Boolean(payload.os) &&
            payload.vCPU > 0 &&
            payload.memory > 0 &&
            payload.blockStorageMappingList_1_blockStorageSize > 0 &&
            Boolean(payload.networkInterface_1_ip) &&
            Boolean(payload.associateWithPublicIp) &&
            Boolean(payload.loginKeyName),
        );
    case "acg-rule":
      return rows
        .map((row) => {
          const acgName = toStr(
            row.accessControlGroupName ||
              row.accessControlGroupNo ||
              row.acgNo ||
              row.name ||
              row.acgName ||
              row.acg ||
              defaults?.acgName,
          );
          const payload: AddNcpAcgRulePayload = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            vpcName: toStr(row.vpcName || row.vpcNo || vpcName),
            acgName,
            rules: [
              {
                protocolTypeCode: toStr(row.protocolTypeCode || row.protocol),
                sourceData: toStr(
                  row.sourceData || row.source || row.ipBlock || row.sourceIp || row.sourceValue || row.sourceAcgNo,
                ),
                portRange: toStr(row.portRange || row.port || "-"),
                acgRuleDescription: toStr(row.acgRuleDescription || row.description || row.desc),
              },
            ],
          };
          return payload;
        })
        .filter((payload) => Boolean(payload.vpcName && payload.acgName && payload.rules[0].protocolTypeCode));
    case "storage":
      return rows
        .map((row) => {
          const payload: Record<string, unknown> = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            zoneCode: toStr(row.zoneCode || row.zone || row.zoneName || row.zoneCodeName),
            blockStorageName: toStr(row.blockStorageName || row.storageName || row.name),
            blockStorageVolumeTypeCode: toStr(
              row.blockStorageVolumeTypeCode ||
                row.blockStorageTypeCode ||
                row.storageType ||
                row.storageTypeCode ||
                row.typeCode,
            ),
            blockStorageSize: toStr(row.blockStorageSize || row.storageSize || row.size),
            serverName: toStr((row as Record<string, unknown>).serverName || (row as Record<string, unknown>).connectedServer),
          };
          if (payload.blockStorageName && payload.zoneCode && payload.blockStorageVolumeTypeCode && payload.blockStorageSize) {
            return payload;
          }
          return null;
        })
        .filter((item) => Boolean(item)) as Record<string, unknown>[];
    case "load-balancer":
      return rows.map((row) => {
        const source = row as Record<string, unknown>;
        const pick = (...keys: string[]) => {
          for (const key of keys) {
            const value = source[key];
            if (value !== undefined && value !== null && String(value).trim() !== "") return value;
          }
          return "";
        };
        const listeners =
          Array.isArray(source.listeners) && source.listeners.length > 0
            ? source.listeners
            : (() => {
                const protocolTypeCode = toStr(
                  pick("protocolTypeCode", "listenerProtocolTypeCode", "protocol", "LB 리스너 프로토콜"),
                );
                const port = toStr(pick("port", "listenerPort", "LB 리스너 포트"));
                const targetGroupNo = toStr(pick("targetGroupNo", "targetGroupName", "targetGroup", "타겟 그룹"));
                if (!protocolTypeCode || !port || !targetGroupNo) return [];
                const useHttp2 = toStr(pick("useHttp2", "HTTP/2 사용 여부"));
                const sslCertificateNo = toStr(pick("sslCertificateNo", "SSL 인증서"));
                const tlsMinVersionTypeCode = toStr(pick("tlsMinVersionTypeCode", "TLS 버전"));
                return [{
                  protocolTypeCode,
                  port,
                  targetGroupNo,
                  useHttp2: useHttp2 && useHttp2 !== "-" ? useHttp2 : undefined,
                  sslCertificateNo: sslCertificateNo && sslCertificateNo !== "-" ? sslCertificateNo : undefined,
                  tlsMinVersionTypeCode:
                    tlsMinVersionTypeCode && tlsMinVersionTypeCode !== "-" ? tlsMinVersionTypeCode : undefined,
                }];
              })();

        const normalizeLbType = (value: unknown) => {
          const raw = toStr(value).toUpperCase();
          if (!raw) return "";
          if (raw === "ALB" || raw.includes("APP")) return "APPLICATION";
          if (raw === "NLB" || raw.includes("NET")) return "NETWORK";
          return raw;
        };

        return {
          ...source,
          regionCode: toStr(pick("regionCode", "region", "리전") || normalizedRegion),
          vpcName: toStr(
            pick("vpcName", "vpc", "VPC", "vpcNo") || vpcName,
          ),
          subnetName: toStr(
            pick(
              "subnetName",
              "subnet",
              "Subnet",
              "subnetNo",
              "loadBalancerSubnetList_1_subnetNo",
              "loadBalancerSubnetName",
              "lbSubnetName",
            ),
          ),
          loadBalancerName: toStr(
            pick("loadBalancerName", "lbName", "name", "이름"),
          ),
          loadBalancerTypeCode: normalizeLbType(
            pick("loadBalancerTypeCode", "loadBalancerType", "typeCode", "type", "유형"),
          ),
          loadBalancerNetworkTypeCode: toStr(
            pick("loadBalancerNetworkTypeCode", "networkTypeCode", "networkType", "네트워크"),
          ),
          throughputTypeCode: toStr(pick("throughputTypeCode", "throughputCode", "throughput", "부하 처리 성능")),
          listeners,
        };
      });
    case "target-group":
    case "subaccount":
      return rows.map((row) => ({
        ...(row as Record<string, unknown>),
        regionCode: toStr(row.regionCode || normalizedRegion),
        vpcName: toStr((row as Record<string, unknown>).vpcName || (row as Record<string, unknown>).vpcNo || vpcName),
      }));
    case "nks":
      return rows.map((row) => {
        const source = row as Record<string, unknown>;
        return {
          ...source,
          regionCode: toStr(source.regionCode || normalizedRegion),
          zoneCode: toStr(source.zoneCode || source.zone),
          vpcName: toStr(source.vpcName || source.vpcNo || vpcName),
          subnetName: toStr(source.subnetName || source.subnetNo || source.subnet),
          lbPublicSubnetName: toStr(source.lbPublicSubnetName || source.lbPublicSubnetNo),
          lbPrivateSubnetName: toStr(source.lbPrivateSubnetName || source.lbPrivateSubnetNo),
          clusterName: toStr(source.clusterName || source.name),
          nodepool_cpu: source.nodepool_cpu ?? source.cpu ?? source.CPU,
          nodepool_memory: source.nodepool_memory ?? source.memory ?? source.Memory,
        };
      });
    case "cdb":
      return rows.map((row) => {
        const source = row as Record<string, unknown>;
        const base: Record<string, unknown> = {
          ...source,
          regionCode: toStr(source.regionCode || normalizedRegion),
          vpcName: toStr(source.vpcName || source.vpcNo || vpcName),
          subnetName: toStr(source.subnetName || source.subnetNo || source.subnet),
        };

        if (cdbEngine === "mysql") {
          return {
            ...base,
            cloudMysqlServiceName: toStr(
              source.cloudMysqlServiceName || source.mysqlServiceName || source.serviceName || source.name,
            ),
            cloudMysqlUserName: toStr(
              source.cloudMysqlUserName || source.userName || source.user || source.userId || source.USER_ID,
            ),
            cloudMysqlUserPassword: toStr(
              source.cloudMysqlUserPassword || source.userPassword || source.password || source.pw || source.USER_PW,
            ),
            engineVersionCode: toStr(source.engineVersionCode || source.dbEngineVersion || source.mysqlEngineVersion),
            cpu: source.cpu ?? source.CPU,
            memory: source.memory ?? source.Memory,
          };
        }

        if (cdbEngine === "postgres") {
          return {
            ...base,
            cloudPostgresqlServiceName: toStr(
              source.cloudPostgresqlServiceName || source.postgresqlServiceName || source.serviceName || source.name,
            ),
            cloudPostgresqlUserName: toStr(
              source.cloudPostgresqlUserName || source.userName || source.user || source.userId || source.USER_ID,
            ),
            cloudPostgresqlUserPassword: toStr(
              source.cloudPostgresqlUserPassword || source.userPassword || source.password || source.pw || source.USER_PW,
            ),
            engineVersionCode: toStr(source.engineVersionCode || source.dbEngineVersion || source.postgresqlEngineVersion),
            cpu: source.cpu ?? source.CPU,
            memory: source.memory ?? source.Memory,
          };
        }

        if (cdbEngine === "redis") {
          const dbmsCode = toStr(source.cloudCacheDbmsCode || source.cacheDbmsCode || source.dbmsCode || source.dbms || "REDIS");
          return {
            ...base,
            cloudCacheServiceName: toStr(
              source.cloudCacheServiceName || source.cacheServiceName || source.redisServiceName || source.serviceName || source.name,
            ),
            cloudCacheDbmsCode: dbmsCode.toUpperCase(),
            cloudCacheUserName: toStr(
              source.cloudCacheUserName || source.userName || source.user || source.userId || source.USER_ID,
            ),
            cloudCacheUserPassword: toStr(
              source.cloudCacheUserPassword || source.userPassword || source.password || source.pw || source.USER_PW,
            ),
            engineVersionCode: toStr(source.engineVersionCode || source.cacheEngineVersion),
            memory: source.memory ?? source.Memory,
          };
        }

        return base;
      });
    case "nas":
      return rows
        .map((row) => {
          const payload: Record<string, unknown> = {
            regionCode: toStr(row.regionCode || normalizedRegion),
            zoneCode: toStr(row.zoneCode || row.zone || row.zoneName),
            volumeName: toStr(row.volumeName || row.nasVolumeName || row.name),
            volumeSize: toStr(row.volumeSize || row.size || row.volumeTotalSize),
            volumeAllotmentProtocolTypeCode: toStr(
              row.volumeAllotmentProtocolTypeCode ||
                row.protocolTypeCode ||
                row.protocolCode ||
                row.protocol ||
                row.protocolType,
            ),
            isEncryptedVolume: mapBoolLike((row as Record<string, unknown>).isEncryptedVolume ?? row.encrypted ?? row.encryptedVolume),
            isReturnProtection: mapBoolLike((row as Record<string, unknown>).isReturnProtection ?? row.returnProtection ?? row.returnProtectionVolume),
          };
          if (
            payload.volumeName &&
            payload.zoneCode &&
            payload.volumeSize &&
            payload.volumeAllotmentProtocolTypeCode
          ) {
            return payload;
          }
          return null;
        })
        .filter((item) => Boolean(item)) as Record<string, unknown>[];
    case "object-storage":
      return rows.map((row) => ({
        ...(row as Record<string, unknown>),
        regionCode: toStr(row.regionCode || normalizedRegion),
        bucketName: toStr(row.bucketName || row.bucket || row.name),
        vpcName: toStr((row as Record<string, unknown>).vpcName || (row as Record<string, unknown>).vpcNo || vpcName),
      }));
    default:
      return [];
  }
}
