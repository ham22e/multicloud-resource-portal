import { apiFetch } from "../../shared/api/client";
import { getAccountHeaderValue, getToken, requireAccountHeaderValue } from "../../shared/lib/storage";
import type { KtResourceMode } from "./types";

type KtExcelListResponse = {
  files?: string[];
  error?: string;
};

type KtSheetDataResponse = {
  data?: Array<Record<string, unknown>>;
  error?: string;
};

type KtSheetListResponse = {
  sheets?: string[];
  error?: string;
};

type KtImageMapResponse = Record<string, string>;
type KtServerKeyListResponse = {
  data?: {
    keys?: string[];
  };
  error?: string;
};

export type KtLoadBalancerServerDetail = {
  loadBalancerId: string;
  connectedServers: string[];
  publicPorts: string[];
  rawServerInfo: Array<{
    vmId: string;
    port: string;
  }>;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function extractComputeFaultMessage(payload: unknown): string | null {
  const root = asRecord(payload);
  const data = asRecord(root.data);
  const computeFault = asRecord(data.computeFault);

  if (Object.keys(computeFault).length === 0) {
    return null;
  }

  const code = computeFault.code;
  const message = typeof computeFault.message === "string" ? computeFault.message.trim() : "internal server error";
  const codeLabel = typeof code === "number" || typeof code === "string" ? ` (${code})` : "";
  return `KT 서버 생성 실패${codeLabel}: ${message}`;
}

const KT_SAMPLE_PATHS = {
  list: ["/ncp/list-sample-files", "/list-sample-files", "/ncp/api/util/list-sample-files"],
  download: ["/ncp/download/sample", "/download/sample", "/ncp/api/util/download/sample"],
};

export async function listKtTiers(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/tier/list");
}

export async function listKtServers(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/server/list");
}

export async function getKtServerLoginKeyList(): Promise<string[]> {
  requireAccountHeaderValue("로그인 키 목록을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetch<KtServerKeyListResponse>("/ktc/api/server/key/list");
  if (payload?.error) {
    throw new Error(payload.error);
  }
  return Array.isArray(payload?.data?.keys) ? payload.data.keys : [];
}

export async function downloadKtServerLoginKeyFile(keyName: string): Promise<{ blob: Blob; filename: string }> {
  requireAccountHeaderValue("로그인 키를 다운로드하려면 다시 로그인해 주세요.");
  const normalizedKeyName = keyName.trim().replace(/\.pem$/i, "");
  const response = await fetch(`/ktc/api/server/key/download?keyName=${encodeURIComponent(normalizedKeyName)}`, {
    method: "GET",
    headers: buildKtRawHeaders({ includeJsonContentType: false }),
    credentials: "include",
  });

  if (!response.ok) {
    const text = await response.text();
    const payload = text ? JSON.parse(text) as { error?: { message?: string }; message?: string } : {};
    const message =
      payload?.error?.message ||
      payload?.message ||
      `로그인 키 다운로드 실패 (${response.status})`;
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filenameMatch = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^"]+)"?/i);
  const encoded = filenameMatch?.[1];
  const plain = filenameMatch?.[2];
  const filename = (encoded ? decodeURIComponent(encoded) : plain) || `${normalizedKeyName}.pem`;

  return { blob, filename };
}

export async function listKtPublicIps(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/ip/list");
}

export async function listKtLoadBalancers(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/loadbalancer/list");
}

export async function listKtLoadBalancerServers(loadBalancerId: string): Promise<KtLoadBalancerServerDetail> {
  const payload = await apiFetch<unknown>(
    `/ktc/api/loadbalancer/servers?loadbalancerId=${encodeURIComponent(loadBalancerId)}`,
  );

  const root = asRecord(payload);
  const data = asRecord(root.data);
  const rawServerInfo = asArray(data.raw_server_info ?? data.rawServerInfo)
    .map((item) => asRecord(item))
    .map((item) => ({
      vmId: String(item.vmId ?? item.serverId ?? "-").trim() || "-",
      port: String(item.port ?? item.publicPort ?? "-").trim() || "-",
    }));

  return {
    loadBalancerId: String(data.loadbalancerId ?? data.loadBalancerId ?? loadBalancerId).trim() || loadBalancerId,
    connectedServers: asArray(data.connected_servers ?? data.connectedServers)
      .map((item) => String(item ?? "").trim())
      .filter(Boolean),
    publicPorts: asArray(data.public_ports ?? data.publicPorts)
      .map((item) => String(item ?? "").trim())
      .filter(Boolean),
    rawServerInfo,
  };
}

export async function listKtFirewalls(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/firewall/list");
}

export async function listKtVolumes(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/volume/list");
}

export async function listKtWatchMetrics(serverName?: string | null, signal?: AbortSignal): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/watch/metric", {
    method: "POST",
    body: JSON.stringify({ serverName: serverName?.trim() || null }),
    signal,
  });
}

export async function downloadKtWatchExcel(
  items: Array<Record<string, unknown>>,
  date?: string | null,
): Promise<void> {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  headers.set("X-Client-App", "renewal-v2");
  const accountHeaderValue = getAccountHeaderValue();
  if (accountHeaderValue) headers.set("X-Account-Id", accountHeaderValue);
  const token = getToken();
  if (token) headers.set("X-Auth-Token", token);

  const response = await fetch("/ktc/api/watch/excel", {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify({
      items,
      date: date?.trim() || null,
    }),
  });
  if (!response.ok) {
    throw new Error(`엑셀 저장 실패 (${response.status})`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filenameMatch = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^"]+)"?/i);
  const encoded = filenameMatch?.[1];
  const plain = filenameMatch?.[2];
  const filename = (encoded ? decodeURIComponent(encoded) : plain) || "kt-watch-metric.xlsx";

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildKtRawHeaders(options?: { includeJsonContentType?: boolean }): Headers {
  const headers = new Headers();
  headers.set("X-Client-App", "renewal-v2");
  const accountHeaderValue = getAccountHeaderValue();
  if (accountHeaderValue) headers.set("X-Account-Id", accountHeaderValue);
  const token = getToken();
  if (token) headers.set("X-Auth-Token", token);
  if (options?.includeJsonContentType !== false) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

export async function getKtExcelFileList(): Promise<string[]> {
  requireAccountHeaderValue("엑셀 파일을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetch<KtExcelListResponse>("/ktc/get_ktc_excel_list");
  if (payload?.error) {
    throw new Error(payload.error);
  }
  return Array.isArray(payload?.files) ? payload.files : [];
}

export async function getKtSampleFiles(): Promise<string[]> {
  let lastError: unknown;

  for (const path of KT_SAMPLE_PATHS.list) {
    try {
      const payload = await apiFetch<KtExcelListResponse>(path);
      if (payload?.error) {
        throw new Error(payload.error);
      }
      return Array.isArray(payload?.files) ? payload.files : [];
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  return [];
}

export async function downloadKtSampleFile(filename: string): Promise<{ blob: Blob; filename: string }> {
  const encoded = encodeURIComponent(filename);
  let lastStatus = 0;

  for (const basePath of KT_SAMPLE_PATHS.download) {
    const response = await fetch(`${basePath}/${encoded}`, {
      method: "GET",
      headers: buildKtRawHeaders({ includeJsonContentType: false }),
      credentials: "include",
    });

    if (!response.ok) {
      lastStatus = response.status;
      if (response.status === 404) {
        continue;
      }
      const text = await response.text();
      throw new Error(text || `샘플 템플릿 다운로드 실패 (${response.status})`);
    }

    const blob = await response.blob();
    return { blob, filename };
  }

  throw new Error(`샘플 템플릿 다운로드 실패 (${lastStatus || 404})`);
}

export async function uploadKtExcelFile(file: File): Promise<void> {
  requireAccountHeaderValue("엑셀 파일을 업로드하려면 다시 로그인해 주세요.");
  const formData = new FormData();
  formData.append("files", file);

  const response = await fetch("/ktc/upload_ktc_excel", {
    method: "POST",
    body: formData,
    headers: buildKtRawHeaders({ includeJsonContentType: false }),
    credentials: "include",
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) as { error?: string } : {};

  if (!response.ok) {
    throw new Error(payload?.error || `엑셀 업로드 실패 (${response.status})`);
  }

  if (payload?.error) {
    throw new Error(payload.error);
  }
}

export async function getKtSheetData(
  filename: string,
  sheetName: string,
): Promise<Array<Record<string, unknown>>> {
  requireAccountHeaderValue("엑셀 데이터를 불러오려면 다시 로그인해 주세요.");
  const payload = await apiFetch<KtSheetDataResponse>("/ktc/get_ktc_sheet_data", {
    method: "POST",
    body: JSON.stringify({ filename, sheet_name: sheetName }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return Array.isArray(payload?.data) ? payload.data : [];
}

export async function getKtExcelSheets(filename: string): Promise<string[]> {
  requireAccountHeaderValue("시트 목록을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetch<KtSheetListResponse>("/ktc/get_ktc_excel_sheets", {
    method: "POST",
    body: JSON.stringify({ filename }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return Array.isArray(payload?.sheets) ? payload.sheets : [];
}

export async function getKtImageMap(): Promise<Record<string, string>> {
  const payload = await apiFetch<KtImageMapResponse>("/ktc/image-map");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }
  return payload;
}

export async function createKtServer(payload: Record<string, unknown>): Promise<unknown> {
  const result = await apiFetch<unknown>("/ktc/api/server/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const computeFaultMessage = extractComputeFaultMessage(result);
  if (computeFaultMessage) {
    throw new Error(computeFaultMessage);
  }

  return result;
}

export async function createKtTier(payload: Record<string, unknown>): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/tier/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createKtVolume(payload: Record<string, unknown>): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/volume/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function attachKtVolume(payload: Record<string, unknown>): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/volume/attach", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createKtLoadBalancer(payload: Record<string, unknown>): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/loadbalancer/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function attachKtLoadBalancer(payload: Record<string, unknown>): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/loadbalancer/attach", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createKtPublicIp(): Promise<unknown> {
  return apiFetch<unknown>("/ktc/api/ip/create", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function fetchKtResourceRaw(
  mode: KtResourceMode,
  options?: { serverName?: string | null; signal?: AbortSignal },
): Promise<unknown> {
  if (mode === "tier") return listKtTiers();
  if (mode === "server") return listKtServers();
  if (mode === "ip") return listKtPublicIps();
  if (mode === "load-balancer") return listKtLoadBalancers();
  if (mode === "firewall") return listKtFirewalls();
  if (mode === "volume") return listKtVolumes();
  if (mode === "monitoring") return listKtWatchMetrics(options?.serverName, options?.signal);
  return null;
}
