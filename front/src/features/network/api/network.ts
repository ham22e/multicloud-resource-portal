import { ApiError, apiFetch } from "../../../shared/api/client";
import { extractErrorMessageAndCode, textOrEmpty } from "../../../shared/lib/error";
import type {
  AddNcpAcgRulePayload,
  AddNcpTargetGroupServerPayload,
  CreateNcpAclPayload,
  CreateNcpAcgPayload,
  CreateNcpNatGatewayPayload,
  CreateNcpSubnetPayload,
  CreateNcpVpcPayload,
  NcpAcg,
  NcpAcgRule,
  NcpAcgRuleDirection,
  NcpLoadBalancer,
  NcpNatGateway,
  NcpNetworkAcl,
  NcpPublicIp,
  NcpSubnet,
  NcpTargetGroup,
  NcpVpc,
} from "../types";
import {
  NCP_UTIL_PATHS,
  ensureCreateSuccess,
  fetchWithFallback,
  isBooleanLike,
  isDuplicateErrorMessage,
  normalizeMutationRegionCode,
  normalizeRegionCode,
  normalizeRegionPayload,
  pick,
  safeJson,
  toStr,
  toText,
  unwrapApiPayload,
} from "./_shared";
import type { NcpListEnvelope, ResponseError } from "./_shared";

type ResponseErrorLike = ResponseError & {
  data?: {
    message?: unknown;
  };
};

function isNoOpNatRouteWarning(message: string): boolean {
  const normalized = message.toLowerCase();
  if (normalized.includes("이미") && normalized.includes("설정")) return true;
  if (normalized.includes("already") && normalized.includes("route")) return true;
  if (normalized.includes("already") && normalized.includes("exists")) return true;
  if (normalized.includes("already configured")) return true;
  return isDuplicateErrorMessage(message);
}

function throwIfNatGatewayRouteAlreadyConnected(response: unknown): void {
  if (typeof response === "string") {
    if (isNoOpNatRouteWarning(response)) {
      throw new ApiError(`[NATGW] ${response}`, 200, response);
    }
    return;
  }

  if (!response || typeof response !== "object") return;
  const body = response as ResponseErrorLike;
  const rootSuccess = isBooleanLike((body as Record<string, unknown>).success);
  if (rootSuccess === false) {
    const extracted = extractErrorMessageAndCode(body);
    const code = extracted.code;
    const message = extracted.message || "요청 처리 중 오류가 발생했습니다.";
    throw new ApiError(`[NATGW] ${code ? `${message} (${code})` : message}`, 200, body);
  }

  const messageFromData = textOrEmpty(body.data?.message) || textOrEmpty(body.message) || "";
  if (messageFromData && isNoOpNatRouteWarning(messageFromData)) {
    const code = textOrEmpty(body.error_code) || textOrEmpty(body.return_code) || "";
    const resolved = `${messageFromData}${code ? ` (${code})` : ""}`;
    throw new ApiError(`[NATGW] ${resolved}`, 200, response);
  }

  const extracted = extractErrorMessageAndCode(body);
  const message = extracted.message;
  if (!message) return;

  if (isNoOpNatRouteWarning(message)) {
    const code = extracted.code;
    const resolved = `${message}${code ? ` (${code})` : ""}`;
    throw new ApiError(`[NATGW] ${resolved}`, 200, response);
  }
}

function mapNcpAcgList(items: unknown[]): NcpAcg[] {
  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((acg) => ({
      accessControlGroupNo: String(acg.accessControlGroupNo ?? ""),
      accessControlGroupName: String(acg.accessControlGroupName ?? ""),
      vpcName: toStr(acg.vpcName),
      accessControlGroupStatus: acg.accessControlGroupStatus as NcpAcg["accessControlGroupStatus"],
      isDefault: Boolean(acg.isDefault),
      attachedResources: (acg.attachedResources as NcpAcg["attachedResources"]) ?? [],
    }))
    .filter((item) => item.accessControlGroupNo && item.accessControlGroupName);
}

export async function listNcpVpcs(regionCode: string): Promise<NcpVpc[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const payload = unwrapApiPayload<NcpListEnvelope<NcpVpc>>(
    await apiFetch<unknown>(`/ncp/api/network/vpc/list?regionCode=${safeRegion}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getVpcListResponse");
  const vpcs = pick<unknown[]>(raw, "vpcList");

  return vpcs
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((vpc) => ({
      vpcNo: String(vpc.vpcNo ?? ""),
      vpcName: String(vpc.vpcName ?? ""),
      ipv4CidrBlock: String(vpc.ipv4CidrBlock ?? ""),
      regionCode: String(vpc.regionCode ?? ""),
      vpcStatus: vpc.vpcStatus as NcpNetworkAcl["networkAclStatus"],
      createDate: String(vpc.createDate ?? ""),
    }))
    .filter((item) => item.vpcNo && item.vpcName);
}

export async function listNcpNacls(regionCode: string, vpcNo: string): Promise<NcpNetworkAcl[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpNetworkAcl>>(
    await apiFetch<unknown>(`/ncp/api/network/nacl/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getNetworkAclListResponse");
  const items = pick<unknown[]>(raw, "networkAclList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((nacl) => ({
      networkAclNo: String(nacl.networkAclNo ?? ""),
      networkAclName: String(nacl.networkAclName ?? ""),
      vpcName: String(nacl.vpcName ?? ""),
      networkAclStatus: nacl.networkAclStatus as NcpNetworkAcl["networkAclStatus"],
      isDefault: Boolean(nacl.isDefault),
    }))
    .filter((item) => item.networkAclNo && item.networkAclName);
}

export async function listNcpSubnets(regionCode: string, vpcNo: string): Promise<NcpSubnet[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpSubnet>>(
    await apiFetch<unknown>(`/ncp/api/network/subnet/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getSubnetListResponse");
  const items = pick<unknown[]>(raw, "subnetList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((subnet) => ({
      subnetNo: String(subnet.subnetNo ?? ""),
      subnetName: String(subnet.subnetName ?? ""),
      subnet: String(subnet.subnet ?? ""),
      zoneCode: String(subnet.zoneCode ?? ""),
      vpcName: String(subnet.vpcName ?? ""),
      networkAclName: String(subnet.networkAclName ?? ""),
      subnetType: subnet.subnetType as NcpSubnet["subnetType"],
      usageType: subnet.usageType as NcpSubnet["usageType"],
      subnetStatus: subnet.subnetStatus as NcpSubnet["subnetStatus"],
    }))
    .filter((item) => item.subnetNo && item.subnetName);
}

export async function listNcpNatGateways(regionCode: string, vpcNo: string): Promise<NcpNatGateway[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpNatGateway>>(
    await apiFetch<unknown>(`/ncp/api/network/natgw/list?regionCode=${safeRegion}&vpcName=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getNatGatewayInstanceListResponse");
  const items = pick<unknown[]>(raw, "natGatewayInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((natgw) => ({
      ...natgw,
      natGatewayInstanceNo: String(natgw.natGatewayInstanceNo ?? ""),
      natGatewayName: String(natgw.natGatewayName ?? ""),
      publicIp: (natgw.publicIp as string | null) ?? null,
      zoneCode: String(natgw.zoneCode ?? ""),
      vpcName: String(natgw.vpcName ?? ""),
      subnetName: String(natgw.subnetName ?? ""),
      natGatewayType: natgw.natGatewayType as NcpNatGateway["natGatewayType"],
      natGatewayInstanceStatus: natgw.natGatewayInstanceStatus as NcpNatGateway["natGatewayInstanceStatus"],
    }))
    .filter((item) => item.natGatewayInstanceNo && item.natGatewayName);
}

export async function listNcpLoadBalancers(regionCode: string, vpcNo: string): Promise<NcpLoadBalancer[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpLoadBalancer>>(
    await apiFetch<unknown>(`/ncp/api/loadbalancer/lb/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getLoadBalancerInstanceListResponse");
  const items = pick<unknown[]>(raw, "loadBalancerInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((loadBalancer) => {
      const loadBalancerType = (loadBalancer.loadBalancerType as Record<string, unknown>) || {};
      const networkType = (loadBalancer.loadBalancerNetworkType as Record<string, unknown>) || {};
      const throughputType = (loadBalancer.throughputType as Record<string, unknown>) || {};
      const status = (loadBalancer.loadBalancerInstanceStatus as Record<string, unknown>) || {};
      const rawListeners = Array.isArray(loadBalancer.loadBalancerListenerList)
        ? (loadBalancer.loadBalancerListenerList as Array<Record<string, unknown>>)
        : [];
      const rawListenerNos = Array.isArray(loadBalancer.loadBalancerListenerNoList)
        ? (loadBalancer.loadBalancerListenerNoList as unknown[]).map((listenerNo) => toText(listenerNo))
        : [];

      const listeners = rawListeners
        .map((listener) => ({
          protocolTypeCode: toText(listener.protocolTypeCode ?? (listener.protocolType as Record<string, unknown>)?.code),
          protocolType:
            (listener.protocolType as NcpLoadBalancer["loadBalancerType"] & { codeName?: string })?.codeName ||
            toText(listener.protocolTypeCode),
          port: toText(listener.port),
          targetGroupNo: toText(listener.targetGroupNo),
        }))
        .filter((listener) => listener.protocolTypeCode || listener.port || listener.targetGroupNo);

      const publicIpList = Array.isArray(loadBalancer.loadBalancerIpList)
        ? (loadBalancer.loadBalancerIpList as unknown[]).map((ip) => toText(ip))
        : Array.isArray(loadBalancer.publicIpList)
          ? (loadBalancer.publicIpList as unknown[]).map((ip) => toText(ip))
          : [];

      return {
        loadBalancerInstanceNo: toText(loadBalancer.loadBalancerInstanceNo),
        loadBalancerName: toText(loadBalancer.loadBalancerName, "-"),
        vpcName: toText(loadBalancer.vpcName),
        vpcNo: toText(loadBalancer.vpcNo),
        publicIpList,
        loadBalancerDomain: toText(loadBalancer.loadBalancerDomain),
        loadBalancerType: {
          code: toText(loadBalancerType.code),
          codeName: toText(loadBalancerType.codeName, toText(loadBalancerType.code)),
        },
        loadBalancerTypeCode: toText(loadBalancer.loadBalancerTypeCode ?? loadBalancerType.code),
        loadBalancerNetworkType: {
          code: toText(networkType.code),
          codeName: toText(networkType.codeName, toText(networkType.code)),
        },
        loadBalancerNetworkTypeCode: toText(loadBalancer.loadBalancerNetworkTypeCode ?? networkType.code),
        throughputType: {
          code: toText(throughputType.code),
          codeName: toText(throughputType.codeName, toText(throughputType.code)),
        },
        throughputTypeCode: toText(loadBalancer.throughputTypeCode ?? throughputType.code),
        loadBalancerInstanceStatusName: toText(
          loadBalancer.loadBalancerInstanceStatusName ??
            (status.codeName as string | undefined) ??
            (status.code as string | undefined) ??
            "",
        ),
        loadBalancerInstanceStatus: loadBalancer.loadBalancerInstanceStatus as NcpLoadBalancer["loadBalancerInstanceStatus"],
        loadBalancerListenerList: listeners,
        loadBalancerListenerNoList: rawListenerNos,
        loadBalancerDescription: toText(loadBalancer.loadBalancerDescription),
        loadBalancerInstanceDescription: toText(loadBalancer.loadBalancerInstanceDescription),
      };
    })
    .filter((item) => item.loadBalancerName !== "-" || item.loadBalancerInstanceNo !== "");
}

export async function listNcpTargetGroups(regionCode: string, vpcNo: string): Promise<NcpTargetGroup[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpTargetGroup>>(
    await apiFetch<unknown>(`/ncp/api/loadbalancer/tg/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getTargetGroupListResponse");
  const items = pick<unknown[]>(raw, "targetGroupList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((targetGroup) => {
      const targetType = (targetGroup.targetType as Record<string, unknown>) || {};
      const protocolType = (targetGroup.targetGroupProtocolType as Record<string, unknown>) || {};
      const healthProtocol = (targetGroup.healthCheckProtocolType as Record<string, unknown>) || {};
      const lbInfo = (targetGroup.lbInfo as Record<string, unknown>) || {};

      return {
        targetGroupNo: toText(targetGroup.targetGroupNo),
        targetGroupName: toText(targetGroup.targetGroupName, "-"),
        vpcName: toText(targetGroup.vpcName),
        vpcNo: toText(targetGroup.vpcNo),
        targetType: {
          code: toText(targetType.code),
          codeName: toText(targetType.codeName, toText(targetType.code)),
        },
        targetTypeCode: toText(targetGroup.targetTypeCode ?? targetType.code),
        targetGroupProtocolType: {
          code: toText(protocolType.code),
          codeName: toText(protocolType.codeName, toText(protocolType.code)),
        },
        targetGroupProtocolTypeCode: toText(targetGroup.targetGroupProtocolTypeCode ?? protocolType.code),
        targetGroupPort: toText(targetGroup.targetGroupPort, "-"),
        healthCheckProtocolType: {
          code: toText(healthProtocol.code),
          codeName: toText(healthProtocol.codeName, toText(healthProtocol.code)),
        },
        healthCheckProtocolTypeCode: toText(targetGroup.healthCheckProtocolTypeCode ?? healthProtocol.code),
        healthCheckPort: toText(targetGroup.healthCheckPort, "-"),
        healthCheckHttpMethodTypeCode: toText(
          (targetGroup.healthCheckHttpMethodType as Record<string, unknown>)?.code,
        ),
        targetNoList: Array.isArray(targetGroup.targetNoList) ? (targetGroup.targetNoList as string[]) : [],
        lbInfo: {
          status: toText(lbInfo.lbInfoStatus ?? lbInfo.status, "-"),
          name: toText(lbInfo.name ?? lbInfo.lbName, "-"),
          network: toText(lbInfo.networkType ?? lbInfo.networkTypeCode ?? lbInfo.networkTypeName ?? lbInfo.network, "-"),
          type: toText(lbInfo.type ?? lbInfo.typeCode, "-"),
          throughput: toText(lbInfo.throughputType ?? lbInfo.throughputTypeCode ?? lbInfo.throughput, "-"),
          ip: toText(lbInfo.ip ?? lbInfo.publicIp ?? lbInfo.listenerIp, "-"),
          Domain: toText(lbInfo.Domain, toText(lbInfo.domain)),
          domain: toText(lbInfo.domain, toText(lbInfo.Domain)),
          serverNameList: Array.isArray(lbInfo.serverNameList)
            ? (lbInfo.serverNameList as string[])
            : Array.isArray(lbInfo.serverList)
              ? (lbInfo.serverList as string[])
              : [],
        },
        serverNameList: Array.isArray(targetGroup.serverNameList)
          ? (targetGroup.serverNameList as string[])
          : Array.isArray(lbInfo.serverNameList)
            ? (lbInfo.serverNameList as string[])
            : [],
      };
    })
    .filter((item) => item.targetGroupName !== "-" || item.targetGroupNo !== "");
}

export async function listNcpAcgs(regionCode: string, vpcNo: string): Promise<NcpAcg[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpAcg>>(
    await apiFetch<unknown>(`/ncp/api/server/acg/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getAccessControlGroupListResponse");
  const items = pick<unknown[]>(raw, "accessControlGroupList");
  return mapNcpAcgList(items);
}

export async function listNcpSimpleAcgs(regionCode: string, vpcNo: string): Promise<NcpAcg[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpAcg>>(
    await apiFetch<unknown>(`/ncp/api/server/acg/simple-list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getAccessControlGroupListResponse");
  const items = pick<unknown[]>(raw, "accessControlGroupList");
  return mapNcpAcgList(items);
}

export async function listNcpAcgRules(
  regionCode: string,
  acgNo: string,
  ruleType: NcpAcgRuleDirection,
): Promise<NcpAcgRule[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeAcg = encodeURIComponent(acgNo);
  const safeRuleType = encodeURIComponent(ruleType);
  const payload = unwrapApiPayload<NcpListEnvelope<NcpAcgRule>>(
    await apiFetch<unknown>(
      `/ncp/api/server/acg/rule/list?regionCode=${safeRegion}&acgNo=${safeAcg}&ruleType=${safeRuleType}`,
    ),
  );

  const raw = pick<Record<string, unknown>>(payload, "getAccessControlGroupRuleListResponse");
  const items = pick<unknown[]>(raw, "accessControlGroupRuleList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => {
      const protocolValue = item.protocolType as Record<string, unknown> | undefined;
      const protocolTypeCode = toText(
        item.protocolTypeCode ?? protocolValue?.code ?? protocolValue?.codeName ?? protocolValue?.name,
        "",
      );
      const protocolTypeName = toText(
        item.protocolTypeName ?? protocolValue?.codeName ?? protocolValue?.name ?? protocolTypeCode,
        protocolTypeCode || "-",
      );

      return {
        protocolTypeCode,
        protocolTypeName,
        ipBlock: toText(item.ipBlock, "-"),
        sourceValue: toText(item.sourceValue ?? item.accessControlGroupSequence),
        accessControlGroupName: toText(item.accessControlGroupName),
        accessControlGroupSequence: toText(item.accessControlGroupSequence),
        accessControlGroupRuleDescription: toText(item.accessControlGroupRuleDescription, "-"),
        portRange: toText(item.portRange, "-"),
      };
    })
    .filter(
      (item) =>
        Boolean(item.protocolTypeCode) ||
        Boolean(item.protocolTypeName) ||
        Boolean(item.ipBlock) ||
        Boolean(item.sourceValue),
    );
}

export async function listNcpPublicIps(regionCode: string, vpcNo: string): Promise<NcpPublicIp[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo || "");
  const payload = unwrapApiPayload<NcpListEnvelope<NcpPublicIp>>(
    await apiFetch<unknown>(`/ncp/api/server/ip/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getPublicIpInstanceListResponse");
  const items = pick<unknown[]>(raw, "publicIpInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((ip) => {
      const publicIpInstanceNo = String(ip.publicIpInstanceNo ?? "").trim();
      const publicIp = String(ip.publicIp ?? "").trim();
      return {
        publicIpInstanceNo,
        publicIp,
        publicIpInstanceStatusName: String(
          ip.publicIpInstanceStatusName ??
            (ip.publicIpInstanceStatus as Record<string, unknown> | undefined)?.codeName ??
            (ip.publicIpInstanceStatus as Record<string, unknown> | undefined)?.code ??
            "",
        ),
        publicIpInstanceStatus: ip.publicIpInstanceStatus as NcpPublicIp["publicIpInstanceStatus"],
        serverInstanceNo: String(ip.serverInstanceNo ?? ""),
        serverName: String(ip.serverName ?? ""),
        loadBalancerName: String(ip.loadBalancerName ?? ""),
      };
    })
    .filter((item) => item.publicIpInstanceNo !== "" || item.publicIp !== "");
}

export async function createNcpVpc(payload: CreateNcpVpcPayload) {
  const response = await apiFetch(`/ncp/api/network/vpc/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createVpc");
}

export async function createNcpAcl(payload: CreateNcpAclPayload) {
  const response = await apiFetch(`/ncp/api/network/nacl/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createAcl");
}

export async function createNcpSubnet(payload: CreateNcpSubnetPayload) {
  const response = await apiFetch(`/ncp/api/network/subnet/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createSubnet");
}

export async function createNcpNatGateway(payload: CreateNcpNatGatewayPayload) {
  const response = await apiFetch(`/ncp/api/network/natgw/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createNatGateway");
}

export function addNcpNatGatewayRoute(payload: {
  vpcName: string;
  natGatewayInstanceNo: string;
  natGatewayName: string;
}) {
  return apiFetch<unknown>(`/ncp/api/network/natgw/add-route`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  }).then((response) => {
    throwIfNatGatewayRouteAlreadyConnected(response);
    return response;
  });
}

export async function createNcpAcg(payload: CreateNcpAcgPayload) {
  const response = await apiFetch(`/ncp/api/server/acg/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createAcg");
}

export async function addNcpAcgRule(
  direction: NcpAcgRuleDirection,
  payload: AddNcpAcgRulePayload | AddNcpAcgRulePayload[],
) {
  const endpoint =
    direction === "INBND" ? "/ncp/api/server/acg/add_inbound_rule" : "/ncp/api/server/acg/add_outbound_rule";
  const payloads = Array.isArray(payload) ? payload : [payload];
  const response = await apiFetch(endpoint, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payloads)),
  });
  return ensureCreateSuccess(response, "addAcgRule");
}

export async function createNcpLoadBalancer(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/loadbalancer/lb/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createLoadBalancer");
}

export async function createNcpTargetGroup(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/loadbalancer/tg/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createTargetGroup");
}

export async function addNcpTargetGroupServers(payload: AddNcpTargetGroupServerPayload) {
  const response = await apiFetch(`/ncp/api/loadbalancer/tg/add-target`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "addTargetGroupServers");
}

export async function downloadNcpLoadBalancerExcel(payload: {
  regionCode: string;
  vpcNo: string;
}): Promise<Blob> {
  const response = await fetchWithFallback(NCP_UTIL_PATHS.loadBalancerExport, {
    method: "POST",
    body: (() => {
      const formData = new FormData();
      formData.append("regionCode", normalizeMutationRegionCode(payload.regionCode));
      formData.append("vpcNo", payload.vpcNo);
      return formData;
    })(),
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream,*/*",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || `엑셀 저장 실패 (${response.status})`
        : `엑셀 저장 실패 (${response.status})`;
    throw new Error(message);
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (
    contentType.includes("application/json") ||
    contentType.includes("text/plain") ||
    contentType.includes("text/html")
  ) {
    const text = await response.text();
    throw new Error(text || "엑셀 저장 응답이 텍스트입니다. 대상 API를 확인해 주세요.");
  }

  return response.blob();
}
