import { clearAuth, getAccountHeaderValue, getToken, isExpired } from "../lib/storage";

export class ApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function normalizeApiBase(raw?: string): string {
  if (!raw || !raw.trim()) return "";

  const trimmed = raw.trim().replace(/\/+$/, "");
  const withoutAppBase = trimmed.endsWith("/api") ? trimmed.slice(0, -"/api".length) : trimmed;
  return withoutAppBase || "";
}

function toBooleanLike(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if ("true|1|y|yes|on|ok|success".includes(`|${normalized}|`)) return true;
    if ("false|0|n|no|off|err|error|fail|failed|null|undefined|none".includes(`|${normalized}|`)) return false;
  }
  return undefined;
}

function fallbackApiBase(): string {
  return "";
}

function joinPath(base: string, path: string): string {
  const normalizedBase = base.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_BASE_URL as string | undefined) || fallbackApiBase();

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!path.startsWith("/")) {
    throw new Error("API 호출 경로는 절대 경로로 전달되어야 합니다.");
  }

  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  headers.set("X-Client-App", "renewal-v2");
  const accountHeaderValue = getAccountHeaderValue();
  if (accountHeaderValue) {
    headers.set("X-Account-Id", accountHeaderValue);
  }

  const token = getToken();
  if (token) headers.set("X-Auth-Token", token); // (KT Cloud OpenAPI 스타일이면 보통 X-Auth-Token / X-Subject-Token 사용)

  // 만료면 즉시 정리(UX는 Guard가 처리)
  if (token && isExpired()) clearAuth();

  const endpoint = joinPath(API_BASE, path);
  console.info("[apiFetch]", { endpoint });

  let res: Response;
  try {
    res = await fetch(endpoint, { ...init, headers, credentials: "include" });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        "API 서버 연결 실패: 백엔드가 실행 중인지 / API BASE URL이 올바른지 확인하세요.",
        0,
        {
          endpoint,
          message: String(error),
        }
      );
    }
    throw error;
  }

  const text = await res.text();
  const body = text ? safeJson(text) : undefined;
  const businessError = extractBusinessApiError(body, res.status);
  if (businessError) {
    throw new ApiError(businessError.message, businessError.status, body);
  }

  if (looksLikeHtml(text)) {
    if (res.status === 200) {
      throw new ApiError("인증 세션이 없거나 만료되어 API가 HTML을 반환했습니다.", res.status, body);
    }
  }

  if (!res.ok) {
    // Session is cookie-based on backend. If unauthorized on v2 auth/account endpoints,
    // clear local auth cache so Guard sends user back to login.
    // NO_ACCOUNT (계정 미선택) 401은 clearAuth 제외 — 로그인은 유효하므로 세션 유지
    const body401 = body as Record<string, unknown> | undefined;
    const isNoAccount = body401?.code === "NO_ACCOUNT";
    if (
      res.status === 401 &&
      !isNoAccount &&
      (
        path.startsWith("/api/auth/") ||
        path.startsWith("/api/ncp/") ||
        path.startsWith("/api/ktc/") ||
        (path.startsWith("/api/account/") &&
          path !== "/api/account/check" &&
          !path.startsWith("/api/account/select/"))
      )
    ) {
      clearAuth();
    }
    const bodyMessage = getErrorMessageFromBody(body);
    throw new ApiError(bodyMessage || `API error: ${res.status}`, res.status, body);
  }

  return (body as T) ?? (undefined as T);
}

function extractBusinessApiError(
  body: unknown,
  status: number,
): { message: string; status: number } | null {
  if (!body || typeof body !== "object") return null;

  const data = body as Record<string, unknown>;

  const topSuccess = toBooleanLike(data.success);
  const nestedData = typeof data.data === "object" && data.data !== null ? (data.data as Record<string, unknown>) : null;
  const nestedSuccess = nestedData ? toBooleanLike(nestedData.success) : undefined;
  if (topSuccess === true || nestedSuccess === true) {
    return null;
  }

  const responseError = data.responseError;
  const responseInner =
    responseError && typeof responseError === "object" ? (responseError as Record<string, unknown>) : null;

  const returnCode = pickApiCode(data.returnCode) ?? pickApiCode(responseInner?.returnCode);
  const returnMessage = pickApiMessage(data.returnMessage) ??
    pickApiMessage(responseInner?.returnMessage) ??
    pickApiMessage(data.return_error) ??
    pickApiMessage(responseInner?.return_error) ??
    pickApiMessage(data.error) ??
    pickApiMessage(responseInner?.error) ??
    pickApiMessage(data.message) ??
    pickApiMessage(responseInner?.message) ??
    pickApiMessage(data.error_code) ??
    pickApiMessage(responseInner?.error_code) ??
    (typeof textEquals(data?.["response"] as unknown, "error") ? "" : undefined);

  if (returnCode == null) return null;

  const normalized = String(returnCode).trim();
  if (normalized === "0" || normalized.toUpperCase() === "OK") return null;

  return {
    message: returnMessage || "요청 처리 중 오류가 발생했습니다.",
    status,
  };
}

function pickApiCode(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return String(value).trim();
}

function pickApiMessage(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    const next = String(value).trim();
    return next.length > 0 ? next : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const nested = pickApiMessage(item);
      if (nested) return nested;
    }
  }
  return null;
}

function textEquals(value: unknown, expected: string): boolean {
  return typeof value === "string" && value.toLowerCase() === expected.toLowerCase();
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function looksLikeHtml(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("<") || /<\s*script\b/i.test(trimmed);
}

function getErrorMessageFromBody(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const data = body as Record<string, unknown>;

  const direct =
    pickApiMessage(data.message) ??
    pickApiMessage(data.error) ??
    pickApiMessage(data.detail) ??
    pickApiMessage(data.returnMessage);
  if (direct) return direct;

  const nestedError = data.error;
  if (nestedError && typeof nestedError === "object") {
    const nested = nestedError as Record<string, unknown>;
    const nestedMessage =
      pickApiMessage(nested.message) ??
      pickApiMessage(nested.error) ??
      pickApiMessage(nested.detail);
    if (nestedMessage) return nestedMessage;
  }

  return null;
}
