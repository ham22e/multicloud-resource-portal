import type {
  NcpCdbBackup,
  NcpCdbMysql,
  NcpCdbPostgres,
  NcpCdbCache,
  NcpLoadBalancer,
  NcpPublicIp,
  NcpStorage,
  NcpNas,
  NcpObjectStorageBucket,
  NcpTargetGroup,
} from "../../features/network/types";
import type {
  NcpLoadBalancerRow,
  NcpServerRow,
  NcpCdbBackupRow,
  NcpCdbRow,
  NcpNasRow,
  NcpObjectBucketRow,
  NcpPublicIpRow,
  NcpStorageRow,
  NcpTargetGroupRow,
} from "./accountResourcesTypes";
import {
  asRecord,
  asRecordArray,
  firstServerValue,
  formatBooleanText,
  toGbText,
  asStorageValue,
  statusText,
  toText,
} from "./accountResourcesUtils";

export function buildFilteredPublicIpRows(data: NcpPublicIp[] = [], vpcName: string): NcpPublicIpRow[] {
  return data.map((item) => ({
    id: item.publicIpInstanceNo || item.publicIp || `public-ip-${item.serverInstanceNo || "unknown"}`,
    name: item.publicIpInstanceNo || item.publicIp || "-",
    publicIp: item.publicIp || "-",
    instanceNo: item.serverInstanceNo || "-",
    instanceName: item.serverName || item.loadBalancerName || "-",
    vpcName: vpcName || "-",
    status: statusText(item.publicIpInstanceStatusName || item.publicIpInstanceStatus),
    raw: item,
  }));
}

export function buildFilteredStorageRows(data: NcpStorage[] = []): NcpStorageRow[] {
  return data.map((storage, index) => {
    const record = storage as NcpStorage & Record<string, unknown>;
    return {
      id: storage.blockStorageInstanceNo || `storage-${index}`,
      name: storage.blockStorageName || "-",
      status: storage.blockStorageInstanceStatusName || statusText(storage.blockStorageInstanceStatus),
      zone: storage.zoneCode || "-",
      typeCode: toText(
        (record.blockStorageVolumeType as Record<string, unknown>)?.codeName ||
          storage.blockStorageVolumeTypeCode ||
          ((record.blockStorageVolumeType as Record<string, unknown>)?.code as string),
      ),
      size: asStorageValue(storage.blockStorageSize),
      encrypted: toText(storage.isEncryptedVolume, "-"),
      server: storage.serverInstanceName || "-",
      raw: storage,
    };
  });
}

export function buildFilteredNasRows(data: NcpNas[] = []): NcpNasRow[] {
  return data.map((nas, index) => {
    const record = nas as NcpNas & Record<string, unknown>;
    const protocol = toText(
      record.volumeAllotmentProtocolTypeName ||
        record.volumeAllotmentProtocolTypeCode ||
        (record.volumeAllotmentProtocolType as Record<string, unknown>)?.codeName,
    );
    return {
      id: nas.nasVolumeInstanceNo || `nas-${index}`,
      name: nas.volumeName || "-",
      status: nas.nasVolumeInstanceStatusName || statusText(nas.nasVolumeInstanceStatus),
      zone: nas.zoneCode || "-",
      size: asStorageValue(nas.volumeSize),
      protocol,
      encrypted: toText(nas.isEncryptedVolume, "-"),
      returnProtection: toText(nas.isReturnProtection, "-"),
      raw: nas,
    };
  });
}

export function buildFilteredObjectStorageRows(data: NcpObjectStorageBucket[] = []): NcpObjectBucketRow[] {
  return data.map((bucket, index) => {
    const bucketName = bucket.bucketName || "-";
    return {
      id: bucketName !== "-" ? `object-storage-${bucketName}` : `object-storage-${index}`,
      name: bucketName,
      bucketName,
      status: "-",
      raw: bucket,
    };
  });
}

export function buildFilteredLoadBalancerRows(data: NcpLoadBalancer[] = []): NcpLoadBalancerRow[] {
  return data.map((loadBalancer) => {
    const record = loadBalancer as Record<string, unknown>;
    const listenerNosFromListeners = Array.isArray(loadBalancer.loadBalancerListenerList)
      ? loadBalancer.loadBalancerListenerList
          .filter((listener) => listener !== null && typeof listener === "object")
          .map((listener) =>
            toText(
              (listener as Record<string, unknown>).loadBalancerListenerNo ||
                (listener as Record<string, unknown>).listenerNo ||
                (listener as Record<string, unknown>).loadBalancerListenerInstanceNo ||
                (listener as Record<string, unknown>).targetGroupNo,
            ),
          )
          .filter((listenerNo) => listenerNo && listenerNo !== "-")
      : [];
    const listenerNosFromTop = Array.isArray(loadBalancer.loadBalancerListenerNoList)
      ? loadBalancer.loadBalancerListenerNoList.map((listenerNo) => toText(listenerNo, "-")).filter((listenerNo) => listenerNo && listenerNo !== "-")
      : [];
    const listenerNoList = listenerNosFromListeners.length > 0 ? listenerNosFromListeners : listenerNosFromTop;
    const listenerItems = Array.isArray(loadBalancer.loadBalancerListenerList)
      ? loadBalancer.loadBalancerListenerList
        .filter((listener) => listener !== null && typeof listener === "object")
        .map((listener) => {
          const normalized = listener as Record<string, unknown>;
          const protocol = toText(normalized.protocolType || normalized.protocolTypeCode);
          const port = toText(normalized.port);
          const targetGroupNo = toText(normalized.targetGroupNo);
          return `${protocol} ${port}` + (targetGroupNo && targetGroupNo !== "-" ? ` / ${targetGroupNo}` : "");
        })
        .filter((item) => item.trim().length > 0)
      : [];
    const resolvedStatusText = toText(loadBalancer.loadBalancerInstanceStatusName, statusText(loadBalancer.loadBalancerInstanceStatus));
    const status = resolvedStatusText === "Running" ? "운영중" : resolvedStatusText === "Stopped" ? "중지" : resolvedStatusText;
    const memo = toText(
      record.loadBalancerDescription || record.loadBalancerInstanceDescription || (record as Record<string, unknown>).description,
      "-",
    );
    const publicIpList = Array.isArray(loadBalancer.publicIpList)
      ? loadBalancer.publicIpList.filter((entry) => typeof entry === "string" && entry.trim().length > 0)
      : [];
    const ipList = Array.isArray(loadBalancer.loadBalancerIpList)
      ? loadBalancer.loadBalancerIpList
        .filter((entry) => typeof entry === "string" && entry.trim().length > 0)
        .map((entry) => toText(entry, "-"))
      : [];
    const dedupedIpList = Array.from(new Set([...publicIpList, ...ipList]))
      .map((value) => toText(value, ""))
      .filter((entry) => entry.length > 0);
    const filteredPublicIpList = Array.from(new Set(publicIpList))
      .map((value) => toText(value, ""))
      .filter((entry) => entry.length > 0);

  return {
      id: loadBalancer.loadBalancerInstanceNo || `load-balancer-${loadBalancer.loadBalancerName || "unknown"}`,
      name: loadBalancer.loadBalancerName || "-",
      status,
      vpcName: toText(loadBalancer.vpcName, "-"),
      listeners: listenerItems.join(", "),
      listenersSimple: listenerItems[0] || "-",
      type: toText(
        (loadBalancer.loadBalancerType as Record<string, unknown>)?.code ||
          (loadBalancer.loadBalancerType as Record<string, unknown>)?.codeName,
      ),
      network: toText(
        (loadBalancer.loadBalancerNetworkType as Record<string, unknown>)?.codeName ||
          (loadBalancer.loadBalancerNetworkType as Record<string, unknown>)?.code,
      ),
      throughput: toText(
        (loadBalancer.throughputType as Record<string, unknown>)?.codeName ||
          (loadBalancer.throughputType as Record<string, unknown>)?.code,
      ),
      listenerNos: listenerNoList.length > 0 ? listenerNoList.join(", ") : "-",
      ip: dedupedIpList.length > 0 ? dedupedIpList.join(", ") : "-",
      domain: toText(loadBalancer.loadBalancerDomain, "-"),
      publicIpList: filteredPublicIpList,
      ipList: dedupedIpList,
      memo,
      raw: loadBalancer,
    };
  });
}

export function buildFilteredCdbBackupRows(data: NcpCdbBackup[] = []): NcpCdbBackupRow[] {
  return data.map((item, index) => ({
    id: `${item.dbType}-${item.serviceName}-${index}`,
    name: item.serviceName || "-",
    status: "-",
    dbType: item.dbType || "-",
    serviceName: item.serviceName || "-",
    retention: toText(item.backupFileRetentionPeriod, "-"),
    backupTime: toText(item.backupTime, "-"),
    lastBackupDate: toText(item.lastBackupDate, "-"),
    raw: item,
  }));
}

export function buildFilteredTargetGroupRows(
  data: NcpTargetGroup[] = [],
  regionCode: string,
): NcpTargetGroupRow[] {
  return data.map((targetGroup, index) => {
    const raw = targetGroup as Record<string, unknown>;
    const rawLbInfo = (raw.lbInfo as Record<string, unknown>) ?? {};
    const rawTargetNoList = Array.isArray(targetGroup.targetNoList)
      ? targetGroup.targetNoList
        .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
        .map((value) => value.trim())
      : [];
    const targetNameList = Array.isArray(targetGroup.serverNameList)
      ? targetGroup.serverNameList
        .filter((name) => typeof name === "string" && name.trim().length > 0)
        .map((name) => String(name))
      : [];
    const normalizedTargetNames =
      targetNameList.length > 0
        ? targetNameList
        : Array.isArray(rawLbInfo.serverNameList)
          ? rawLbInfo.serverNameList
            .filter((name) => typeof name === "string" && name.trim().length > 0)
            .map((name) => String(name))
          : [];
    const targetCount = normalizedTargetNames.length > 0
      ? normalizedTargetNames.length
      : Array.isArray(targetGroup.targetNoList)
        ? targetGroup.targetNoList.length
        : 0;

    return {
      no: targetGroup.targetGroupNo || `${index + 1}`,
      id: targetGroup.targetGroupNo || `target-group-${targetGroup.targetGroupName || "unknown"}`,
      name: targetGroup.targetGroupName || "-",
      region: regionCode || "-",
      status: toText(
        (rawLbInfo.status as string) ||
          (rawLbInfo.lbInfoStatus as string) ||
          (rawLbInfo.state as string) ||
          "-",
      ),
      targetNoList: rawTargetNoList,
      vpcName: toText(targetGroup.vpcName, "-"),
      targetType: toText(
        (targetGroup.targetType as Record<string, unknown>)?.codeName ||
          (targetGroup.targetType as Record<string, unknown>)?.code,
      ),
      protocol: toText(
        (targetGroup.targetGroupProtocolType as Record<string, unknown>)?.codeName ||
          (targetGroup.targetGroupProtocolType as Record<string, unknown>)?.code,
      ),
      port: toText(targetGroup.targetGroupPort, "-"),
      healthProtocol: toText(
        (targetGroup.healthCheckProtocolType as Record<string, unknown>)?.codeName ||
          (targetGroup.healthCheckProtocolType as Record<string, unknown>)?.code,
      ),
      healthPort: toText(targetGroup.healthCheckPort, "-"),
      method: toText(targetGroup.healthCheckHttpMethodTypeCode, "-"),
      targets: targetCount > 0 ? `${targetCount}개` : "-",
      lbName: toText((rawLbInfo.name as string) || (rawLbInfo.lbName as string), "-"),
      targetNameList: normalizedTargetNames,
      lbInfo: {
        status: toText(
          (rawLbInfo.status as string) ||
            (rawLbInfo.lbInfoStatus as string) ||
            (rawLbInfo.state as string) ||
            "-",
        ),
        name: toText(
          (rawLbInfo.name as string) || (rawLbInfo.lbName as string),
          "-",
        ),
        network: toText(
          (rawLbInfo.network as string) ||
            (rawLbInfo.networkType as string) ||
            (rawLbInfo.networkTypeCode as string),
          "-",
        ),
        type: toText(
          (rawLbInfo.type as string) ||
            (rawLbInfo.typeCode as string),
          "-",
        ),
        throughput: toText(
          (rawLbInfo.throughput as string) ||
            (rawLbInfo.throughputType as string) ||
            (rawLbInfo.throughputTypeCode as string),
          "-",
        ),
        ip: toText(
          (rawLbInfo.ip as string) ||
            (rawLbInfo.publicIp as string) ||
            (rawLbInfo.listenerIp as string),
          "-",
        ),
        domain: toText((rawLbInfo.Domain as string) || (rawLbInfo.domain as string), "-"),
      },
      raw: targetGroup,
    };
  });
}

export function getCdbServerRecord(record: Record<string, unknown> | undefined, engine: "mysql" | "postgres" | "redis"): Record<string, unknown> | undefined {
  const source = record ?? {};
  const list =
    engine === "mysql"
      ? source.cloudMysqlServerInstanceList
      : engine === "postgres"
        ? source.cloudPostgresqlServerInstanceList
        : source.cloudCacheServerInstanceList;
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const first = list[0];
  return first && typeof first === "object" ? (first as Record<string, unknown>) : undefined;
}

export function getCdbServerName(server: Record<string, unknown> | undefined, engine: "mysql" | "postgres" | "redis"): string {
  if (!server) return "-";
  if (engine === "mysql") return toText(server.cloudMysqlServerInstanceName ?? server.cloudMysqlServerName, "-");
  if (engine === "postgres") return toText(server.cloudPostgresqlServerName, "-");
  return toText(server.cloudCacheServerName, "-");
}

export function getCdbServerNo(server: Record<string, unknown> | undefined, engine: "mysql" | "postgres" | "redis"): string {
  if (!server) return "-";
  if (engine === "mysql") return toText(server.cloudMysqlServerInstanceNo, "-");
  if (engine === "postgres") return toText(server.cloudPostgresqlServerInstanceNo, "-");
  return toText(server.cloudCacheServerInstanceNo, "-");
}

export function getCdbServerRole(server: Record<string, unknown> | undefined, engine: "mysql" | "postgres" | "redis"): string {
  if (!server) return "-";
  const role =
    engine === "mysql"
      ? asRecord(server.cloudMysqlServerRole)
      : engine === "postgres"
        ? asRecord(server.cloudPostgresqlServerRole)
        : asRecord(server.cloudCacheServerRole);
  return toText(role?.codeName ?? role?.name ?? role?.code, "-");
}

export function getCdbServerStatus(server: Record<string, unknown> | undefined, engine: "mysql" | "postgres" | "redis"): string {
  if (!server) return "-";
  if (engine === "mysql") return toText(server.cloudMysqlServerInstanceStatusName, "-");
  if (engine === "postgres") return toText(server.cloudPostgresqlServerInstanceStatusName, "-");
  return toText(server.cloudCacheServerInstanceStatusName, "-");
}

export function getCdbServerPort(
  server: Record<string, unknown> | undefined,
  raw: Record<string, unknown> | undefined,
): string {
  const sourceCandidates = [server, raw].filter(Boolean) as Record<string, unknown>[];
  const keys = [
    "port",
    "servicePort",
    "serverPort",
    "cachePort",
    "redisPort",
    "accessPort",
    "endpointPort",
    "cloudCachePort",
  ];

  for (const source of sourceCandidates) {
    for (const key of keys) {
      const value = source[key];
      if (value !== undefined && value !== null && value !== "") {
        return toText(value, "-");
      }
    }
  }

  return "-";
}

export function getCdbServerSpec(server: Record<string, unknown> | undefined): string {
  if (!server) return "-";
  const cpu = toText(server.cpuCount, "-");
  const memoryGb = toGbText(server.memorySize, "-");
  if (cpu === "-" && memoryGb === "-") return "-";
  return `${cpu}vCPU, ${memoryGb}GB Mem`;
}

export function getCdbStorageText(server: Record<string, unknown> | undefined): string {
  if (!server) return "-";
  const storageGb = toGbText(server.dataStorageSize, "-");
  return storageGb === "-" ? "-" : `${storageGb} GB`;
}

export function getCdbGenerationText(
  server: Record<string, unknown> | undefined,
  raw: Record<string, unknown> | undefined,
): string {
  const productCode = toText(
    server?.cloudPostgresqlProductCode ??
      server?.cloudMysqlProductCode ??
      server?.cloudCacheProductCode ??
      raw?.generationCode,
    "-",
  );
  if (productCode === "-") {
    return "-";
  }
  const gToken = productCode.split(".").find((entry) => /^G\d+/i.test(entry));
  if (gToken) {
    const numberValue = Number(gToken.replace(/^G/i, ""));
    return Number.isFinite(numberValue) ? `G${numberValue}` : gToken.toUpperCase();
  }
  const cToken = productCode.split(".").find((entry) => /^C\d+/i.test(entry));
  return cToken ? cToken.toUpperCase() : productCode;
}

export function getCdbStorageUsedText(value: unknown): string {
  if (value === undefined || value === null || value === "") return "-";
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) return toText(value, "-");
  const gb = bytes / (1024 * 1024 * 1024);
  const rounded = Math.round(gb * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)} GB`;
}

export function buildFilteredCdbMysqlRows(data: NcpCdbMysql[] = []): NcpCdbRow[] {
  return data.flatMap((item, index) => {
    const record = item as Record<string, unknown>;
    const serverList = Array.isArray(record.cloudMysqlServerInstanceList)
      ? (record.cloudMysqlServerInstanceList as unknown[])
      : undefined;
    const normalizedServers = Array.isArray(serverList)
      ? serverList
          .map((server) => asRecord(server))
          .filter((server): server is Record<string, unknown> => Boolean(server))
      : [];
    const rows = normalizedServers.length > 0 ? normalizedServers : [getCdbServerRecord(record, "mysql")].filter(Boolean) as Record<string, unknown>[];
    const configRows = asRecordArray(record.cloudMysqlConfigList);
    const configGroupName = toText(
      record.configGroupName ?? record.cloudMysqlConfigGroupName,
      "-",
    );
    const configText = configRows
      .map((row) => `${toText(row.paramName)}:${toText(row.paramValue)}`)
      .filter((entry) => entry !== "-")
      .join(", ");
    const rawStatus = record.cloudMysqlInstanceStatus as unknown;
    return rows.map((server, serverIndex) => {
      const serverNo = toText(server.cloudMysqlServerInstanceNo, item.cloudMysqlInstanceNo || "-");
      const serverStatus = toText(
        server.cloudMysqlServerInstanceStatusName,
        toText(item.cloudMysqlInstanceStatusName, statusText(rawStatus as { codeName?: string; code?: string })),
      );
      return {
        id: `${item.cloudMysqlInstanceNo}-${serverNo}-${index}-${serverIndex}`,
        name: item.cloudMysqlServiceName || "-",
        dbType: "MySQL",
        vpcName: toText(server.vpcName, item.vpcName || "-"),
        serviceName: item.cloudMysqlServiceName || "-",
        serverNo,
        selectedServerNo: serverNo,
        isHa: formatBooleanText(item.isHa),
        isMultiZone: formatBooleanText(item.isMultiZone),
        haMultiZone: `${formatBooleanText(item.isHa)} / ${formatBooleanText(item.isMultiZone)}`,
        generation: getCdbGenerationText(server, record),
        subnet: toText(server.subnetName, firstServerValue(serverList, "subnetName")),
        zone: toText(server.zoneCode, firstServerValue(serverList, "zoneCode")),
        port: getCdbServerPort(server, record),
        role: getCdbServerRole(server, "mysql"),
        server: getCdbServerName(server, "mysql"),
        serverSpec: getCdbServerSpec(server),
        storage: getCdbStorageText(server),
        privateIp: toText(server.privateIp, "-"),
        privateDomain: toText(server.privateDomain, "-"),
        config: configText || (configGroupName !== "-" ? configGroupName : "-"),
        servers: rows.length ? `${rows.length}개` : "0개",
        status: serverStatus,
        raw: item,
      };
    });
  });
}

export function buildFilteredCdbPostgresRows(data: NcpCdbPostgres[] = []): NcpCdbRow[] {
  return data.flatMap((item, index) => {
    const record = item as Record<string, unknown>;
    const serverList = Array.isArray(record.cloudPostgresqlServerInstanceList)
      ? (record.cloudPostgresqlServerInstanceList as unknown[])
      : undefined;
    const normalizedServers = Array.isArray(serverList)
      ? serverList
          .map((server) => asRecord(server))
          .filter((server): server is Record<string, unknown> => Boolean(server))
      : [];
    const configRows = asRecordArray(record.cloudPostgresqlConfigList);
    const rows = normalizedServers.length > 0 ? normalizedServers : [getCdbServerRecord(record, "postgres")].filter(Boolean) as Record<string, unknown>[];
    const rawStatus = record.cloudPostgresqlInstanceStatus as unknown;
    return rows.map((server, serverIndex) => {
      const serverNo = toText(server.cloudPostgresqlServerInstanceNo, item.cloudPostgresqlInstanceNo || "-");
      const serverStatus = toText(
        server.cloudPostgresqlServerInstanceStatusName,
        toText(item.cloudPostgresqlInstanceStatusName, statusText(rawStatus as { codeName?: string; code?: string })),
      );
      return {
        id: `${item.cloudPostgresqlInstanceNo}-${serverNo}-${index}-${serverIndex}`,
        name: item.cloudPostgresqlServiceName || "-",
        dbType: "PostgreSQL",
        vpcName: toText(server.vpcName, item.vpcName || "-"),
        serviceName: item.cloudPostgresqlServiceName || "-",
        serverNo,
        selectedServerNo: serverNo,
        isHa: formatBooleanText(item.isHa),
        isMultiZone: formatBooleanText(item.isMultiZone),
        haMultiZone: `${formatBooleanText(item.isHa)} / ${formatBooleanText(item.isMultiZone)}`,
        generation: getCdbGenerationText(server, record),
        subnet: toText(server.subnetName, firstServerValue(serverList, "subnetName")),
        zone: toText(server.zoneCode, firstServerValue(serverList, "zoneCode")),
        port: getCdbServerPort(server, record),
        role: getCdbServerRole(server, "postgres"),
        server: getCdbServerName(server, "postgres"),
        serverSpec: getCdbServerSpec(server),
        storage: getCdbStorageText(server),
        privateIp: toText(server.privateIp, "-"),
        privateDomain: toText(server.privateDomain, "-"),
        config: configRows
          .map((row) => `${toText(row.paramName)}:${toText(row.paramValue)}`)
          .filter((entry) => entry !== "-")
          .join(", ") || "-",
        servers: rows.length ? `${rows.length}개` : "0개",
        status: serverStatus,
        raw: item,
      };
    });
  });
}

export function buildFilteredCdbCacheRows(data: NcpCdbCache[] = []): NcpCdbRow[] {
  return data.flatMap((item, index) => {
    const record = item as Record<string, unknown>;
    const serverList = Array.isArray(record.cloudCacheServerInstanceList)
      ? (record.cloudCacheServerInstanceList as unknown[])
      : undefined;
    const normalizedServers = Array.isArray(serverList)
      ? serverList
          .map((server) => asRecord(server))
          .filter((server): server is Record<string, unknown> => Boolean(server))
      : [];
    const rows = normalizedServers.length > 0 ? normalizedServers : [getCdbServerRecord(record, "redis")].filter(Boolean) as Record<string, unknown>[];
    const configValue = toText(record.configGroupName);
    const rawStatus = record.cloudCacheInstanceStatus as unknown;
    return rows.map((server, serverIndex) => {
      const serverNo = toText(server.cloudCacheServerInstanceNo, item.cloudCacheInstanceNo || "-");
      const serverStatus = toText(
        server.cloudCacheServerInstanceStatusName,
        toText(item.cloudCacheInstanceStatusName, statusText(rawStatus as { codeName?: string; code?: string })),
      );
      return {
        id: `${item.cloudCacheInstanceNo}-${serverNo}-${index}-${serverIndex}`,
        name: item.cloudCacheServiceName || "-",
        dbType: "Cache",
        vpcName: toText(server.vpcName, item.vpcName || "-"),
        serviceName: item.cloudCacheServiceName || "-",
        serverNo,
        selectedServerNo: serverNo,
        isHa: formatBooleanText(item.isHa),
        isMultiZone: formatBooleanText(item.isMultiZone),
        haMultiZone: `${formatBooleanText(item.isHa)} / ${formatBooleanText(item.isMultiZone)}`,
        generation: getCdbGenerationText(server, record),
        subnet: toText(server.subnetName, firstServerValue(serverList, "subnetName")),
        zone: toText(server.zoneCode, firstServerValue(serverList, "zoneCode")),
        port: getCdbServerPort(server, record),
        role: getCdbServerRole(server, "redis"),
        server: getCdbServerName(server, "redis"),
        serverSpec: getCdbServerSpec(server),
        storage: getCdbStorageText(server),
        privateIp: toText(server.privateIp, "-"),
        privateDomain: toText(server.privateDomain, "-"),
        config: configValue && configValue !== "-" ? configValue : "-",
        servers: rows.length ? `${rows.length}개` : "0개",
        status: serverStatus,
        raw: item,
      };
    });
  });
}

export type TargetGroupServerRow = NcpServerRow & {
  isConnected: boolean;
};

export function buildTargetGroupAttachableServerRows(
  servers: NcpServerRow[] = [],
  targetNoList?: string[],
): TargetGroupServerRow[] {
  const attachedServerIds = new Set(targetNoList ?? []);
  return servers.map((server) => ({
    ...server,
    isConnected: attachedServerIds.has(server.id),
  }));
}

export function canSubmitTargetGroupConnection({
  targetGroupRow,
  selectedServerIds,
  isPending,
}: {
  targetGroupRow: { targetNoList?: string[] } | null;
  selectedServerIds: Set<string>;
  isPending: boolean;
}): boolean {
  if (!targetGroupRow || isPending) return false;
  const attachedServerIds = new Set(targetGroupRow.targetNoList ?? []);
  return Array.from(selectedServerIds).some((serverId) => !attachedServerIds.has(serverId));
}
