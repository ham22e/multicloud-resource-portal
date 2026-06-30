import { apiFetch } from "../../../shared/api/client";
import type { CreateNcpServerPayload, NcpServer } from "../types";
import {
  NCP_UTIL_PATHS,
  apiFetchWithFallback,
  ensureCreateSuccess,
  extractFilenameFromContentDisposition,
  fetchWithFallback,
  normalizeMutationRegionCode,
  normalizeRegionCode,
  normalizeRegionPayload,
  normalizeServerNumeric,
  normalizeServerOsLabel,
  pick,
  pickServerTextWithFallback,
  safeJson,
  toStr,
  unwrapApiPayload,
} from "./_shared";
import type { NcpListEnvelope, ResponseError } from "./_shared";
import { extractErrorMessageAndCode } from "../../../shared/lib/error";
import { getAccountHeaderValue, requireAccountHeaderValue } from "../../../shared/lib/storage";

export async function listNcpServers(regionCode: string, vpcNo: string): Promise<NcpServer[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo || "");

  const payload = unwrapApiPayload<NcpListEnvelope<NcpServer>>(
    await apiFetch<unknown>(`/ncp/api/server/vm/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getServerInstanceListResponse");
  const items = pick<unknown[]>(raw, "serverInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => ({
      serverInstanceNo: String((item as Record<string, unknown>).serverInstanceNo ?? ""),
      serverInstanceStatusName: String((item as Record<string, unknown>).serverInstanceStatusName ?? ""),
      serverInstanceStatus: (item as Record<string, unknown>).serverInstanceStatus as NcpServer["serverInstanceStatus"],
      serverName: String((item as Record<string, unknown>).serverName ?? ""),
      vpcNo: String((item as Record<string, unknown>).vpcNo ?? ""),
      vpcName: String((item as Record<string, unknown>).vpcName ?? ""),
      regionCode: String((item as Record<string, unknown>).regionCode ?? ""),
      privateIp: String((item as Record<string, unknown>).privateIp ?? ""),
      publicIp: String((item as Record<string, unknown>).publicIp ?? ""),
      zoneCode: String((item as Record<string, unknown>).zoneCode ?? ""),
      createDate: String((item as Record<string, unknown>).createDate ?? ""),
      serverProductCode: String((item as Record<string, unknown>).serverProductCode ?? ""),
      hypervisorType: toStr(
        pickServerTextWithFallback(
          item as Record<string, unknown>,
          [
            "hypervisorType",
            "hypervisorTypeName",
            "hypervisor",
            "platformType",
            "platformTypeName",
            "hostType",
            "serverHostType",
          ],
          ["hypervisor", "host", "platformtype", "platform", "virtual", "vmdisplay"],
        ),
      ),
      osName: toStr(
        normalizeServerOsLabel(
          pickServerTextWithFallback(
            item as Record<string, unknown>,
            ["osInformation", "osName", "osType", "imageName", "platformName", "platformTypeName"],
            ["os", "operatingsystem", "operating system", "osname", "image", "template", "platformname"],
            { allowNumeric: false },
          ),
        ),
      ),
      serverType: toStr(
        pickServerTextWithFallback(
          item as Record<string, unknown>,
          [
            "serverInstanceType",
            "serverType",
            "serverProductType",
            "serverProductCode",
            "serverTypeCode",
            "productType",
          ],
          ["servertype", "producttype", "producttypecode", "instancetype", "instancetypename", "instanceType"],
        ),
      ),
      subnetName: toStr(
        (item as Record<string, unknown>).subnetName ??
          ((item as Record<string, unknown>).networkInterfaceList as Array<Record<string, unknown>> | undefined)?.[0]?.subnetName ??
          ((item as Record<string, unknown>).networkInterfaceList as Array<Record<string, unknown>> | undefined)?.[0]?.subnetNo,
      ),
      cpu: normalizeServerNumeric(
        (item as Record<string, unknown>).cpu ??
          (item as Record<string, unknown>).cpuCount ??
          (item as Record<string, unknown>).vCore ??
          (item as Record<string, unknown>).vCPU,
      ),
      memorySize: normalizeServerNumeric((item as Record<string, unknown>).memorySize),
      blockStorageSize: normalizeServerNumeric(
        (item as Record<string, unknown>).blockStorageSize ??
          (item as Record<string, unknown>).blockStorageTotalSize ??
          (item as Record<string, unknown>).baseBlockStorageSize ??
          (item as Record<string, unknown>).storageSize,
      ),
      loginKeyName: String((item as Record<string, unknown>).loginKeyName ?? ""),
    }))
    .filter((item) => item.serverInstanceNo || item.serverName);
}

export async function createNcpServer(payload: CreateNcpServerPayload) {
  const response = await apiFetch(`/ncp/api/server/vm/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createServer");
}

export async function startNcpServers(payload: { regionCode: string; serverInstanceNoList: string[] }) {
  const response = await apiFetch(`/ncp/api/server/vm/start`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "startServers");
}

export async function stopNcpServers(payload: { regionCode: string; serverInstanceNoList: string[] }) {
  const response = await apiFetch(`/ncp/api/server/vm/stop`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "stopServers");
}

export async function exportNcpServerCredentialFile(payload: {
  regionCode?: string;
  vpcNo: string;
  keyFile: File;
  loginKeyName?: string;
  serverInstanceNoList?: string[] | null;
}): Promise<{ blob: Blob; filename: string }> {
  const formData = new FormData();
  formData.append("keyFile", payload.keyFile);
  formData.append("vpcNo", payload.vpcNo);
  if (payload.regionCode) formData.append("regionCode", normalizeMutationRegionCode(payload.regionCode));
  if (payload.loginKeyName) formData.append("loginKeyName", payload.loginKeyName);
  if (Array.isArray(payload.serverInstanceNoList)) {
    for (const serverInstanceNo of payload.serverInstanceNoList) {
      if (!serverInstanceNo) continue;
      formData.append("serverInstanceNoList", serverInstanceNo);
    }
  }

  const response = await fetchWithFallback(NCP_UTIL_PATHS.serverExportWithKey, {
    method: "POST",
    body: formData,
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream,*/*",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || `서버 접속정보 저장 실패 (${response.status})`
        : `서버 접속정보 저장 실패 (${response.status})`;
    throw new Error(message);
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("application/json") || contentType.includes("text/plain") || contentType.includes("text/html")) {
    const text = await response.text();
    throw new Error(text || "서버 접속정보 저장 응답이 텍스트입니다.");
  }

  const blob = await response.blob();
  return {
    blob,
    filename: extractFilenameFromContentDisposition(response.headers.get("content-disposition")) || "server_list.xlsx",
  };
}

export async function getNcpServerLoginKeyList(): Promise<string[]> {
  requireAccountHeaderValue("로그인 키 목록을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<{
    data?: {
      keys?: string[];
    };
    keys?: string[];
    files?: string[];
  }>(NCP_UTIL_PATHS.serverKeyList);
  if (Array.isArray(payload?.data?.keys)) return payload.data.keys;
  if (Array.isArray(payload?.keys)) return payload.keys;
  if (Array.isArray(payload?.files)) return payload.files;
  return [];
}

export async function downloadNcpServerLoginKeyFile(keyName: string): Promise<{ blob: Blob; filename: string }> {
  requireAccountHeaderValue("로그인 키를 다운로드하려면 다시 로그인해 주세요.");
  const normalizedKeyName = keyName.trim().replace(/\.pem$/i, "");
  const encoded = encodeURIComponent(normalizedKeyName);
  const accountHeaderValue = getAccountHeaderValue();
  const response = await fetch(`/ncp/api/server/key/download?keyName=${encoded}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/octet-stream,*/*",
      "X-Client-App": "renewal-v2",
      ...(accountHeaderValue ? { "X-Account-Id": accountHeaderValue } : {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || `로그인 키 다운로드 실패 (${response.status})`
        : `로그인 키 다운로드 실패 (${response.status})`;
    throw new Error(message);
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("application/json") || contentType.includes("text/plain") || contentType.includes("text/html")) {
    const text = await response.text();
    throw new Error(text || "로그인 키 다운로드 응답이 텍스트입니다. 대상 API를 확인해 주세요.");
  }

  const blob = await response.blob();
  return {
    blob,
    filename: extractFilenameFromContentDisposition(response.headers.get("content-disposition")) || `${normalizedKeyName}.pem`,
  };
}
