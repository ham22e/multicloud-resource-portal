import { apiFetch, ApiError } from "../../shared/api/client";
import type { AccountSelectProvider, AccountUiProvider } from "./types";
import type {
  CreateNcpServerPayload,
  NcpAccessControlGroup,
  NcpServerRaw,
  NcpSubnet,
  NcpVpc,
  CloudAccount,
  CreateAccountData,
  NcpZoneCode,
  KtcZoneCode
} from "./types";

export type { CloudAccount, CreateAccountData };

export interface ConnectAccountPayload {
  provider: "naver" | "kt";
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
  accessKeyId: string;
  secretAccessKey: string;
  alias?: string;
}

let accountsCache: CloudAccount[] | null = null;
let accountsCacheFetchedAt = 0;
let accountsInflight: Promise<CloudAccount[]> | null = null;
const ACCOUNTS_CACHE_TTL_MS = 10_000;

export function clearAccountsCache() {
  accountsCache = null;
  accountsCacheFetchedAt = 0;
  accountsInflight = null;
}

function normalizeProvider(provider: unknown): "NCP" | "KT Cloud" {
  const raw = String(provider || "").trim().toLowerCase();
  if (raw === "naver" || raw === "ncp" || raw === "naver cloud" || raw === "ncp cloud" || raw === "ncp cloud platform") {
    return "NCP";
  }
  if (raw === "kt" || raw === "k t" || raw === "kt cloud" || raw === "ktc" || raw === "kakao" || raw === "kt cloud platform") {
    return "KT Cloud";
  }
  return raw.includes("kt") ? "KT Cloud" : "NCP";
}

/**
 * 계정 목록 조회
 * GET /api/account/list
 */
export async function getAccounts(): Promise<CloudAccount[]> {
  const now = Date.now();
  if (accountsCache && now - accountsCacheFetchedAt < ACCOUNTS_CACHE_TTL_MS) {
    return accountsCache;
  }

  if (accountsInflight) {
    return accountsInflight;
  }

  accountsInflight = apiFetch<{ accounts: any[] }>("/api/account/list")
    .then((response) =>
      response.accounts.map((acc) => ({
        id: String(acc.id),
        alias: acc.alias,
        provider: normalizeProvider(acc.provider),
        createdAt: acc.created_at,
        ncpType: acc.ncp_type,
        ktcZone: acc.ktc_zone,
        regions: [],
        isVerified: typeof acc.is_verified === "boolean" ? acc.is_verified
          : typeof acc.isVerified === "boolean" ? acc.isVerified : true,
      }))
    )
    .then((mapped) => {
      accountsCache = mapped;
      accountsCacheFetchedAt = Date.now();
      return mapped;
    })
    .finally(() => {
      accountsInflight = null;
    });

  return accountsInflight;
}

/**
 * 계정 추가
 * POST /api/account/add
 */
export async function createAccount(data: CreateAccountData): Promise<CloudAccount> {
  const provider = normalizeProvider(data.provider);
  const ncpType = data.ncpType || "gov";
  const ktcZone = data.ktcZone || "gd1";
  const commonPayload = {
    alias: data.alias,
    provider,
  };

  const payload =
    provider === "KT Cloud"
      ? {
          ...commonPayload,
          ktcId: data.accessKeyId,
          ktcPassword: data.secretAccessKey,
          ktcZone,
        }
      : {
          ...commonPayload,
          ncpType,
          accessKey: data.accessKeyId,
          secretKey: data.secretAccessKey,
        };

  const response = await apiFetch<{ message: string; id: number }>("/api/account/add", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  clearAccountsCache();

  return {
    id: String(response.id),
    alias: data.alias,
    provider: provider,
    ncpType: provider === "KT Cloud" ? undefined : ncpType,
    ktcZone: provider === "KT Cloud" ? ktcZone : undefined,
    createdAt: new Date().toISOString(),
    regions: [],
    isVerified: true
  };
}

/**
 * 계정 선택
 * POST /api/account/select/:id
 */
function toAccountSelectProvider(provider: AccountUiProvider): AccountSelectProvider {
  return provider === "KT Cloud" ? "KTC" : "NCP";
}

export async function selectAccount(accountId: string, provider: AccountUiProvider): Promise<void> {
  await apiFetch(`/api/account/select/${accountId}`, {
    method: "POST",
    body: JSON.stringify({
      accountId,
      provider: toAccountSelectProvider(provider),
    }),
  });
}

/**
 * 현재 활성화된 계정 조회
 * GET /api/account/active
 */
export async function getActiveAccount(): Promise<CloudAccount | null> {
  try {
    const response = await apiFetch<{ active: boolean; account?: any }>("/api/account/active");

    if (response.active && response.account) {
      return {
        id: String(response.account.id),
        alias: response.account.alias,
        provider: normalizeProvider(response.account.provider),
        ncpType: response.account.ncp_type,
        ktcZone: response.account.ktc_zone,
        createdAt: "",
        regions: [],
        isVerified: true
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * 계정 업데이트
 */
export async function updateAccount(id: string, data: Partial<CreateAccountData>): Promise<void> {
  const payload = {
    ...(data.alias ? { alias: data.alias } : {}),
    ...(data.provider ? { provider: normalizeProvider(data.provider) } : {}),
  };

  await apiFetch(`/api/account/update/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  clearAccountsCache();
}

/**
 * 계정 삭제
 */
export async function deleteAccount(id: string, provider: AccountUiProvider): Promise<void> {
  const normalizedProvider = normalizeProvider(provider);
  const query = new URLSearchParams({ provider: normalizedProvider });

  await apiFetch(`/api/account/delete/${id}?${query.toString()}`, {
    method: "DELETE",
  });
  clearAccountsCache();
}


// =============================================================================
// [Legacy] 기존 리소스 조회 및 헬퍼 함수
// =============================================================================

function normalizeRegionCode(regionCode: string): string {
  const value = (regionCode || "KR").trim();
  const short = value.match(/^([A-Za-z]{2})-\d+$/);
  return short ? short[1].toUpperCase() : value.toUpperCase();
}

type NcpServerListResponse = {
  getServerInstanceListResponse?: {
    serverInstanceList?: NcpServerRaw[];
  };
};

function pick<T>(value: unknown, key: string): T {
  if (!value || typeof value !== "object") return [] as unknown as T;
  const next = (value as Record<string, any>)[key];
  return next as T;
}

function isBooleanLike(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if ("true|1|y|yes".includes(`|${normalized}|`)) return true;
    if ("false|0|n|no|none".includes(`|${normalized}|`)) return false;
  }
  return undefined;
}

function toTextOrUndefined(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const next = String(value).trim();
  return next.length > 0 ? next : undefined;
}

function toRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  return value as Record<string, unknown>;
}

function ensureCreateSuccess<T>(body: T, context = "create") {
  const root = toRecord(body);
  if (!root) return body as T;

  const rootSuccess = isBooleanLike(root.success);
  const data = toRecord(root.data);
  const dataSuccess = isBooleanLike(data?.success);
  const hasExplicitFailure = rootSuccess === false || dataSuccess === false;

  const hasFailureSignal =
    toTextOrUndefined(root.error) !== undefined ||
    toTextOrUndefined(root.message) !== undefined ||
    toTextOrUndefined(root.returnMessage) !== undefined ||
    hasExplicitFailure;

  if (!hasFailureSignal) return body as T;

  const dataError = toRecord(root.responseError);
  const code = toTextOrUndefined(root.returnCode) ??
    toTextOrUndefined(root.return_code) ??
    toTextOrUndefined(root.error_code) ??
    toTextOrUndefined(dataError?.returnCode) ??
    toTextOrUndefined(dataError?.return_code) ??
    toTextOrUndefined(dataError?.error_code);
  const rawMessage =
    toTextOrUndefined(root.error) ??
    toTextOrUndefined(root.message) ??
    toTextOrUndefined(root.returnMessage) ??
    toTextOrUndefined(data?.error) ??
    toTextOrUndefined(data?.message) ??
    toTextOrUndefined(data?.returnMessage);

  const message = rawMessage
    ? `${rawMessage}${code ? ` (${code})` : ""}`
    : `요청 처리 중 오류가 발생했습니다.${code ? ` (${code})` : ""}`;

  throw new ApiError(`[${context}] ${message}`, 200, body);
}

export function listNcpVpcs(regionCode: string): Promise<NcpVpc[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));

  return apiFetch(`/ncp/api/network/vpc/list?regionCode=${safeRegion}`).then((data) => {
    const raw = pick<Record<string, any>>(data, "getVpcListResponse");
    const vpcs = pick<unknown[]>(raw, "vpcList");
    return vpcs
      .filter((x): x is Record<string, unknown> => Boolean(x))
      .map((vpc) => ({
        vpcNo: String((vpc as Record<string, unknown>).vpcNo ?? ""),
        vpcName: String((vpc as Record<string, unknown>).vpcName ?? ""),
      }))
      .filter((vpc) => vpc.vpcNo && vpc.vpcName);
  });
}

export function listNcpSubnets(regionCode: string, vpcNo: string): Promise<NcpSubnet[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo || "");

  return apiFetch(`/ncp/api/network/subnet/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`).then((data) => {
    const raw = pick<Record<string, any>>(data, "getSubnetListResponse");
    const items = pick<unknown[]>(raw, "subnetList");
    return items
      .filter((x): x is Record<string, unknown> => Boolean(x))
      .map((subnet) => ({
        subnetNo: String((subnet as Record<string, unknown>).subnetNo ?? ""),
        subnetName: String((subnet as Record<string, unknown>).subnetName ?? ""),
      }))
      .filter((subnet) => subnet.subnetNo && subnet.subnetName);
  });
}

export function listNcpAcl(regionCode: string, vpcNo: string): Promise<NcpAccessControlGroup[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo || "");

  return apiFetch(`/ncp/api/server/acg/simple-list?regionCode=${safeRegion}&vpcNo=${safeVpc}`).then((data) => {
    const raw = pick<Record<string, any>>(data, "getAccessControlGroupListResponse");
    const items = pick<unknown[]>(raw, "accessControlGroupList");
    return items
      .filter((x): x is Record<string, unknown> => Boolean(x))
      .map((acg) => ({
        accessControlGroupNo: String((acg as Record<string, unknown>).accessControlGroupNo ?? ""),
        accessControlGroupName: String((acg as Record<string, unknown>).accessControlGroupName ?? ""),
      }))
      .filter((acg) => acg.accessControlGroupNo && acg.accessControlGroupName);
  });
}

export function listNcpServerInstances(regionCode: string, vpcNo: string): Promise<NcpServerRaw[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo || "");
  const query = `regionCode=${safeRegion}&vpcNo=${safeVpc}`;

  return apiFetch<NcpServerListResponse>(`/ncp/api/server/vm/list?${query}`).then((res) =>
    pick<NcpServerRaw[]>(res.getServerInstanceListResponse, "serverInstanceList")
  );
}

export function createNcpServer(payload: CreateNcpServerPayload) {
  return apiFetch(`/ncp/api/server/vm/create`, {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((body) => ensureCreateSuccess(body, "createServer"));
}

export async function validateConnectAccount(payload: ConnectAccountPayload) {
  try {
    const response = await apiFetch<{
      ok: boolean;
      message?: string;
      error?: string;
      error_code?: string;
      request_id?: string;
    }>(`/api/account/check`, {
      method: "POST",
      body: JSON.stringify(
        payload.provider === "kt"
          ? {
              provider: "KT Cloud",
              ktc_id: payload.accessKeyId,
              ktc_password: payload.secretAccessKey,
              ktc_zone: payload.ktcZone || "gd1",
            }
          : {
              provider: "NCP",
              access_key: payload.accessKeyId,
              secret_key: payload.secretAccessKey,
              ncp_type: payload.ncpType || "gov",
            },
      ),
    });

    return {
      ok: response?.ok ?? false,
      message: response?.message,
      error: response?.error,
      errorCode: response?.error_code,
      requestId: response?.request_id,
      provider: payload.provider === "kt" ? "KT Cloud" : "NCP",
    };
  } catch (error) {
    if (error instanceof ApiError) {
      const body = typeof error.body === "object" && error.body !== null ? error.body : {};
      if (typeof error.body === "string") {
        return {
          ok: false,
          error: `${error.message} (요청 본문이 HTML/비JSON 응답입니다)`,
          requestId: undefined,
          errorCode: "INVALID_RESPONSE",
          status: error.status,
        };
      }
      const asPayload = body as {
        error?: string;
        message?: string;
        error_code?: string;
        request_id?: string;
        status?: number;
      };
      const message = asPayload.error ?? asPayload.message ?? error.message;
      return {
        ok: false,
        error: message,
        errorCode: asPayload.error_code,
        requestId: asPayload.request_id,
        provider: payload.provider === "kt" ? "KT Cloud" : "NCP",
        status: asPayload.status ?? error.status,
      };
    }
    return { ok: false, error: "자격 증명 검증 요청 중 오류가 발생했습니다." };
  }
}
