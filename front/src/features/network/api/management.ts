import { ApiError, apiFetch } from "../../../shared/api/client";
import type {
  CreateNcpCertificatePayload,
  NcpCertificate,
  NcpCloudInsightItem,
  NcpNksCluster,
  NcpSubaccount,
} from "../types";
import {
  ensureCreateSuccess,
  normalizeMutationRegionCode,
  normalizeRegionCode,
  normalizeRegionPayload,
  pick,
  toRecord,
  toText,
  toTextOrUndefined,
  unwrapApiPayload,
  withSecurityHeaders,
} from "./_shared";

export async function listNcpNks(regionCode: string, vpcNo?: string): Promise<NcpNksCluster[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = vpcNo ? `&vpcNo=${encodeURIComponent(vpcNo)}` : "";
  const payload = unwrapApiPayload<Record<string, unknown>>(
    await apiFetch<unknown>(`/ncp/api/container/nks/list?regionCode=${safeRegion}${safeVpc}`),
  );
  const clusters = pick<unknown[]>(payload, "clusters");

  return clusters
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((cluster) => ({
      id: toText(cluster.id),
      instanceNo: toText(cluster.instanceNo),
      uuid: toText(cluster.uuid),
      name: toText(cluster.name, "-"),
      clusterType: toText(cluster.clusterType),
      cpuCount: toText(cluster.cpuCount),
      memorySize: toText(cluster.memorySize),
      endpoint: toText(cluster.endpoint),
      authType: toText(cluster.authType),
      iamAuth: Boolean(cluster.iamAuth),
      isDefaultIamAuth: Boolean(cluster.isDefaultIamAuth),
      hypervisorCode: toText(cluster.hypervisorCode),
      k8sVersion: toText(cluster.k8sVersion),
      kubeNetworkPlugin: toText(cluster.kubeNetworkPlugin),
      loginKeyName: toText(cluster.loginKeyName),
      nodeCount: toText(cluster.nodeCount),
      nodeMaxCount: toText(cluster.nodeMaxCount),
      capacity: toText(cluster.capacity),
      acgName: toText(cluster.acgName),
      acgNo: toText(cluster.acgNo),
      publicNetwork: Boolean(cluster.publicNetwork),
      returnProtection: Boolean(cluster.returnProtection),
      status: toText(cluster.status),
      createdAt: toText(cluster.createdAt),
      updatedAt: toText(cluster.updatedAt),
      regionCode: toText(cluster.regionCode),
      zoneCode: toText(cluster.zoneCode),
      zoneNo: toText(cluster.zoneNo),
      vpcName: toText(cluster.vpcName),
      vpcNo: toText(cluster.vpcNo),
      subnetName: toText(cluster.subnetName),
      subnetNoList: Array.isArray(cluster.subnetNoList)
        ? (cluster.subnetNoList as unknown[]).map((value) => toText(value)).filter(Boolean)
        : [],
      lbPublicSubnetName: toText(cluster.lbPublicSubnetName),
      lbPublicSubnetNo: toText(cluster.lbPublicSubnetNo),
      lbPrivateSubnetName: toText(cluster.lbPrivateSubnetName),
      lbPrivateSubnetNo: toText(cluster.lbPrivateSubnetNo),
      subnetLbName: toText(cluster.subnetLbName),
      subnetLbNo: toText(cluster.subnetLbNo),
      log:
        cluster.log && typeof cluster.log === "object"
          ? { audit: Boolean((cluster.log as Record<string, unknown>).audit) }
          : {},
      subnetNameList: Array.isArray(cluster.subnetNameList)
        ? (cluster.subnetNameList as unknown[]).map((value) => toText(value)).filter(Boolean)
        : [],
      nodePool: Array.isArray(cluster.nodePool)
        ? (cluster.nodePool as Array<Record<string, unknown>>).map((pool) => ({
          instanceNo: toText(pool.instanceNo),
          name: toText(pool.name),
          nodeCount: toText(pool.nodeCount),
          k8sVersion: toText(pool.k8sVersion),
          productCode: toText(pool.productCode),
          serverSpecCode: toText(pool.serverSpecCode),
          softwareCode: toText(pool.softwareCode),
          storageSize: toText(pool.storageSize),
          subnetNameList: Array.isArray(pool.subnetNameList)
            ? (pool.subnetNameList as unknown[]).map((value) => toText(value)).filter(Boolean)
            : [],
          subnetNoList: Array.isArray(pool.subnetNoList)
            ? (pool.subnetNoList as unknown[]).map((value) => toText(value)).filter(Boolean)
            : [],
          autoscale:
            pool.autoscale && typeof pool.autoscale === "object"
              ? {
                enabled: Boolean((pool.autoscale as Record<string, unknown>).enabled),
                min: toText((pool.autoscale as Record<string, unknown>).min),
                max: toText((pool.autoscale as Record<string, unknown>).max),
              }
              : {},
          status: toText(pool.status),
          nodes: Array.isArray(pool.nodes)
            ? (pool.nodes as Array<Record<string, unknown>>).map((node) => ({
              serverName: toText(node.serverName),
              nodePoolName: toText(node.nodePoolName),
              serverImageName: toText(node.serverImageName),
              serverSpec: toText(node.serverSpec),
              privateIp: toText(node.privateIp),
              statusName: toText(node.statusName),
              k8sStatus: toText(node.k8sStatus),
            }))
            : [],
        }))
        : [],
    }))
    .filter((item) => item.name !== "-" || Boolean(item.uuid));
}

export async function listNcpSubaccounts(): Promise<NcpSubaccount[]> {
  const payload = unwrapApiPayload<Record<string, unknown>>(
    await apiFetch<unknown>(`/ncp/api/mgmt/subaccount/list`),
  );
  const items = pick<unknown[]>(payload, "items");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((record) => ({
      subAccountNo: toText(record.subAccountNo ?? record.subAccountId),
      subAccountId: toText(record.subAccountId),
      loginId: toText(record.loginId),
      name: toText(record.name, "-"),
      email: toText(record.email),
      canConsoleAccess: Boolean(record.canConsoleAccess),
      canAPIGatewayAccess: Boolean(record.canAPIGatewayAccess),
      active: Boolean(record.active),
      createTime: toText(record.createTime),
      policies: Array.isArray(record.policies)
        ? (record.policies as Array<Record<string, unknown>>).map((policy) => ({
          policyName: toText(policy.policyName),
        }))
        : [],
    }))
    .filter((item) => Boolean(item.subAccountNo || item.loginId || item.name));
}

export async function listNcpCertificates(): Promise<NcpCertificate[]> {
  const payload = unwrapApiPayload<Record<string, unknown>>(
    await apiFetch<unknown>(`/ncp/api/mgmt/certificate/list`),
  );
  const items = pick<unknown[]>(payload, "sslCertificateList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((record) => ({
      certificateNo: toText(record.certificateNo),
      certificateName: toText(record.certificateName, "-"),
      domainAddress: toText(record.domainAddress),
      validStartDate: toText(record.validStartDate),
      validEndDate: toText(record.validEndDate),
      statusName: toText(record.statusName),
    }))
    .filter((item) => Boolean(item.certificateNo || item.certificateName));
}

export async function listNcpCloudInsightDailyMax(payload: {
  regionCode: string;
  vpcNo: string;
  date: string;
  resourceKinds: { vm: boolean; mysql: boolean; postgres: boolean; redis: boolean };
  serverName?: string;
  time?: { start: string; end: string };
}, signal?: AbortSignal): Promise<NcpCloudInsightItem[]> {
  const kinds = {
    vm: Boolean(payload.resourceKinds?.vm),
    mysql: Boolean(payload.resourceKinds?.mysql),
    postgres: Boolean(payload.resourceKinds?.postgres),
    redis: Boolean(payload.resourceKinds?.redis),
  };

  if (!kinds.vm && !kinds.mysql && !kinds.postgres && !kinds.redis) {
    return [];
  }

  const body = {
    regionCode: normalizeMutationRegionCode(payload.regionCode),
    vpcNo: payload.vpcNo,
    date: payload.date,
    resourceKinds: {
      ...kinds,
      cdb: kinds.mysql && kinds.postgres && kinds.redis,
    },
    ...(payload.serverName ? { serverName: payload.serverName } : {}),
    ...(payload.time ? { time: payload.time } : {}),
  };

  const raw = unwrapApiPayload<Record<string, unknown>>(
    await apiFetch<unknown>(`/ncp/api/mgmt/cloudinsight/daily-max`, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
    }),
  );
  const items = pick<unknown[]>(raw, "items");
  const normalizeDiskMount = (value: unknown): string => {
    const text = toText(value, "-");
    if (/^[A-Za-z]__$/.test(text)) {
      return `${text[0]}:\\`;
    }
    if (/^[A-Za-z]__:$/.test(text)) {
      return `${text[0]}:\\`;
    }
    return text;
  };
  const formatPercent = (value: unknown): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "-";
    if (numeric === 0) return "-";
    return `${Math.round(numeric)}%`;
  };
  const formatRawValue = (value: unknown): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "-";
    const rounded = numeric >= 100 ? Math.round(numeric) : Math.round(numeric * 10) / 10;
    return rounded % 1 === 0 ? rounded.toString() : rounded.toFixed(1);
  };

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => {
      const record = item as Record<string, unknown>;
      const diskSource = Array.isArray(record.diskList ?? record.disks ?? record.diskUsages)
        ? ((record.diskList ?? record.disks ?? record.diskUsages) as Array<Record<string, unknown>>)
        : [];

      return {
        resourceType: toText(record.resourceType || record.resourceTypeName || "-"),
        serverName: toText(record.serverName || record.name || record.resourceName || "-", "-"),
        cpuMax: toText(record.cpuMax ?? record.cpuMaxValue ?? record.cpu, "0"),
        memoryMax: toText(record.memoryMax ?? record.memoryMaxValue ?? record.memory, "0"),
        cpuMaxTimeKst: toText(record.cpuMaxTimeKst ?? record.cpuMaxTime ?? record.cpuTime, "-"),
        memoryMaxTimeKst: toText(record.memoryMaxTimeKst ?? record.memoryMaxTime ?? record.memoryTime, "-"),
        diskList: diskSource.map((disk) => ({
          mount: normalizeDiskMount(disk.mount ?? disk.disk ?? disk.mountPoint ?? disk.mnt),
          usage: formatPercent(
            disk.usage ??
              disk.usagePct ??
              disk.usageRate ??
              disk.used ??
              disk.value ??
              disk.usagePercent,
          ),
        })),
      };
    })
    .map((item) => ({
      ...item,
      serverName: toText(item.serverName, "-"),
      resourceType: toText(item.resourceType, "-"),
      cpuMax: formatRawValue(item.cpuMax),
      memoryMax: formatRawValue(item.memoryMax),
    }));
}

export async function downloadNcpCloudInsightExcel(payload: {
  date: string | null;
  items: unknown[];
}): Promise<Blob> {
  const normalizedItems = payload.items.map((item) => {
    if (!item || typeof item !== "object") return item;
    const record = item as Record<string, unknown>;
    const diskList = Array.isArray(record.diskList)
      ? (record.diskList as Array<Record<string, unknown>>).map((disk) => {
        const usageText = toText(disk.usagePct ?? disk.usage, "-");
        const usagePct = usageText === "-" ? "-" : usageText.replace(/%$/, "");
        return {
          ...disk,
          usagePct,
        };
      })
      : record.diskList;

    return {
      ...record,
      diskList,
    };
  });

  const response = await fetch(`/ncp/api/mgmt/cloudinsight/excel`, {
    method: "POST",
    credentials: "include",
    ...withSecurityHeaders({
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalizeRegionPayload({
        ...payload,
        items: normalizedItems,
      })),
    }),
  });

  if (!response.ok) {
    let message = "Cloud Insight 엑셀 생성에 실패했습니다.";
    try {
      const body = (await response.json()) as { error?: unknown; message?: unknown };
      message = toText(body.error ?? body.message, message);
    } catch {
      // noop
    }
    throw new ApiError(message, response.status);
  }

  return response.blob();
}

export async function getNcpSubaccountLoginAlias(): Promise<string> {
  const response = await apiFetch(`/ncp/api/mgmt/subaccount/login-alias`);
  const payload = unwrapApiPayload<unknown>(response);
  const record = toRecord(payload);
  if (!record) return "";
  return toTextOrUndefined(record.loginAlias) ?? "";
}

export async function createNcpSubaccountLoginAlias(aliasId: string) {
  const response = await apiFetch(`/ncp/api/mgmt/subaccount/login-alias`, {
    method: "POST",
    body: JSON.stringify({ aliasId }),
  });
  return ensureCreateSuccess(response, "createSubaccountLoginAlias");
}

export async function createNcpSubaccount(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/mgmt/subaccount/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createSubaccount");
}

export async function createNcpCertificate(payload: CreateNcpCertificatePayload) {
  const response = await apiFetch(`/ncp/api/mgmt/certificate/import`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createCertificate");
}

export async function createNcpNks(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/container/nks/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createNks");
}
