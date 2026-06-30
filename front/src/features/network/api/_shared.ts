import { ApiError, apiFetch } from "../../../shared/api/client";
import { extractErrorMessageAndCode, textOrEmpty } from "../../../shared/lib/error";
import { getAccountHeaderValue } from "../../../shared/lib/storage";

export type ResponseError = {
  error?: unknown;
  error_code?: unknown;
  message?: unknown;
  return_code?: string | number;
  returnCode?: string | number;
  returnMessage?: unknown;
  responseError?: {
    return_code?: string | number;
    returnCode?: string | number;
    returnMessage?: unknown;
    error_code?: string | number;
    message?: unknown;
    error?: unknown;
  };
};

export type NcpListEnvelope<T> = {
  [key: string]: {
    [key: string]: T[];
  };
};

export const NCP_UTIL_PATHS = {
  fileList: ["/ncp/get_excel_list", "/get_excel_list", "/ncp/api/util/get_excel_list"],
  acgFileList: ["/ncp/get_acg_excel_list", "/get_acg_excel_list", "/ncp/api/util/get_acg_excel_list"],
  sheetList: ["/ncp/get_excel_sheets", "/get_excel_sheets", "/ncp/api/util/get_excel_sheets"],
  acgSheetList: ["/ncp/get_acg_excel_sheets", "/get_acg_excel_sheets", "/ncp/api/util/get_acg_excel_sheets"],
  sheetData: ["/ncp/get_sheet_data", "/get_sheet_data", "/ncp/api/util/get_sheet_data"],
  acgSheetData: ["/ncp/get_acg_sheet_data", "/get_acg_sheet_data", "/ncp/api/util/get_acg_sheet_data"],
  upload: ["/ncp/upload_excel", "/upload_excel", "/ncp/api/util/upload_excel"],
  acgUpload: ["/ncp/upload_acg_excel", "/upload_acg_excel", "/ncp/api/util/upload_acg_excel"],
  loadBalancerExport: ["/ncp/api/loadbalancer/lb/export", "/api/loadbalancer/lb/export", "/ncp/loadbalancer/lb/export"],
  serverExportWithKey: ["/ncp/api/server/vm/exportWithKey", "/api/ncp/api/server/vm/exportWithKey", "/ncp/server/vm/exportWithKey"],
  serverKeyList: ["/ncp/api/server/key/list"],
  serverKeyDownload: ["/ncp/api/server/key/download"],
  sampleList: ["/ncp/list-sample-files", "/list-sample-files", "/ncp/api/util/list-sample-files"],
  sampleDownload: ["/ncp/download/sample", "/download/sample", "/ncp/api/util/download/sample"],
};

export function withSecurityHeaders(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("X-Client-App", "renewal-v2");
  const accountHeaderValue = getAccountHeaderValue();
  if (accountHeaderValue) {
    headers.set("X-Account-Id", accountHeaderValue);
  }
  return { ...init, headers };
}

export async function apiFetchWithFallback<T>(paths: string[], init?: RequestInit): Promise<T> {
  let lastError: unknown;

  for (const path of paths) {
    try {
      return await apiFetch<T>(path, init);
    } catch (error) {
      if (error instanceof ApiError && error.status !== 404) {
        throw error;
      }
      lastError = error;
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw lastError as Error;
}

export async function fetchWithFallback(paths: string[], init?: RequestInit): Promise<Response> {
  let lastError: unknown;

  for (const path of paths) {
    try {
      const response = await fetch(path, { credentials: "include", ...withSecurityHeaders(init) });
      if (!response.ok && response.status !== 404) {
        return response;
      }
      if (response.status !== 404) {
        return response;
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  return new Response(JSON.stringify({ error: "요청한 엑셀 API를 찾지 못했습니다." }), {
    status: 404,
    headers: { "Content-Type": "application/json" },
  });
}

export function normalizeRegionCode(regionCode: string): string {
  const value = (regionCode || "KR").trim();
  const short = value.match(/^([A-Za-z]{2})-\d+$/);
  return short ? short[1].toUpperCase() : value.toUpperCase();
}

export function normalizeMutationRegionCode(regionCode: string): string {
  return normalizeRegionCode(regionCode);
}

export function normalizeRegionPayload<T>(payload: T): T {
  if (Array.isArray(payload)) {
    return payload.map((item) => normalizeRegionPayload(item)) as T;
  }

  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const record = { ...(payload as Record<string, unknown>) };
  if (typeof record.regionCode === "string") {
    record.regionCode = normalizeMutationRegionCode(record.regionCode);
  }
  return record as T;
}

export function pick<T>(value: unknown, key: string): T {
  if (!value || typeof value !== "object") return [] as unknown as T;
  return (value as Record<string, unknown>)[key] as T;
}

function isLikelyDisplayText(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  if (!raw) return false;
  if (/^\d+$/.test(raw)) return false;
  if (/^\d+[A-Za-z]+$/.test(raw) && raw.length >= 2) return true;
  return true;
}

export function normalizeServerNumeric(value: unknown): string {
  if (value === undefined || value === null) return "-";
  if (typeof value === "number") return String(Math.floor(value));
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  return "-";
}

function formatStorageSizeInGb(value: number): string {
  const bytesPerGb = 1024 * 1024 * 1024;
  const gb = value / bytesPerGb;
  const rounded = gb >= 100 ? Math.round(gb) : Math.round(gb * 10) / 10;
  const normalized = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${normalized} GB`;
}

export function asStorageLabel(value: unknown): string {
  if (value === undefined || value === null || value === "") return "-";
  if (typeof value === "number" && Number.isFinite(value)) {
    return formatStorageSizeInGb(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "-";
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) {
      return formatStorageSizeInGb(numeric);
    }
    return trimmed;
  }
  return String(value);
}

export function normalizeStorageBooleanText(value: unknown): string {
  const normalized = isBooleanLike(value);
  if (normalized === undefined) return String(value ?? "-");
  return normalized ? "Y" : "N";
}

export function normalizeServerOsLabel(raw: string): string {
  const value = String(raw).trim();
  if (!value) return value;

  if (value.includes(".") && value.includes("SVR") && (value.includes("WND") || value.includes("LNX") || value.includes("LIN"))) {
    const upper = value.toUpperCase();
    const parts = upper.split(".");
    const arch = parts.some((part) => part.includes("64")) ? "64-bit" : parts.some((part) => part.includes("32")) ? "32-bit" : "";
    const isWindows = parts.some((part) => part.includes("WND") || part.includes("WIN"));
    const isLinux = parts.some((part) => part.includes("LNX") || part.includes("LIN"));
    const hasKorean = parts.some((part) => part.includes("KO") || part.includes("KR"));
    const serverVersionMatch = upper.match(/SVR\s*?(\d{2,4})/i);
    const serverVersion = serverVersionMatch ? serverVersionMatch[1] : "";

    const labelBase = isWindows ? "Windows Server" : isLinux ? "Linux" : "OS";
    const normalized = [labelBase];

    if (serverVersion) normalized.push(serverVersion);
    if (isWindows && upper.includes("STD")) normalized.push("Standard");
    else if (isWindows && upper.includes("ENT")) normalized.push("Enterprise");
    if (hasKorean && isWindows) normalized.push("(Korean)");
    if (arch) normalized.push(arch);

    return normalized.join(" ").replace(/\s{2,}/g, " ").trim();
  }

  return value;
}

function pickServerText(source: Record<string, unknown>, keys: string[], options?: { allowNumeric?: boolean }): string {
  for (const key of keys) {
    const value = source[key];
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      const candidate = String(value);
      if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
      return String(value);
    }
    if (typeof value === "object" && value !== null) {
      const objectValue = value as Record<string, unknown>;
      const nestedValue = objectValue.name || objectValue.value || objectValue.codeName || objectValue.code;
      if (typeof nestedValue === "string" || typeof nestedValue === "number" || typeof nestedValue === "boolean") {
        const candidate = String(nestedValue);
        if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
        return String(nestedValue);
      }
    }
  }
  return "";
}

function findByHint(
  source: Record<string, unknown>,
  hints: string[],
  options?: { allowNumeric?: boolean },
): string {
  const lowered = hints.map((hint) => hint.toLowerCase());
  for (const [key, value] of Object.entries(source)) {
    const keyLower = key.toLowerCase();
    if (!lowered.some((hint) => keyLower.includes(hint))) continue;
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      const candidate = String(value);
      if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
      return String(value);
    }
    if (typeof value === "object") {
      const objectValue = value as Record<string, unknown>;
      const nestedValue = objectValue.name || objectValue.value || objectValue.codeName || objectValue.code;
      if (typeof nestedValue === "string" || typeof nestedValue === "number" || typeof nestedValue === "boolean") {
        const candidate = String(nestedValue);
        if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
        return String(nestedValue);
      }
      const nestedName = objectValue.serverName || objectValue.serverType || objectValue.imageName || objectValue.osName || objectValue.osType;
      if (typeof nestedName === "string" || typeof nestedName === "number" || typeof nestedName === "boolean") {
        const candidate = String(nestedName);
        if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
        return String(nestedName);
      }
    }
    if (Array.isArray(value)) {
      const first = value[0];
      if (first && typeof first === "object") {
        const firstRecord = first as Record<string, unknown>;
        const nestedValue = firstRecord.name || firstRecord.value || firstRecord.codeName || firstRecord.code || firstRecord.osName || firstRecord.osType || firstRecord.imageName;
        if (typeof nestedValue === "string" || typeof nestedValue === "number" || typeof nestedValue === "boolean") {
          const candidate = String(nestedValue);
          if (options?.allowNumeric === false && !isLikelyDisplayText(candidate)) continue;
          return String(nestedValue);
        }
      }
    }
  }
  return "";
}

export function pickServerTextWithFallback(
  source: Record<string, unknown>,
  keys: string[],
  hints: string[],
  options?: { allowNumeric?: boolean },
): string {
  const byExact = pickServerText(source, keys, options);
  if (byExact) return byExact;
  return findByHint(source, hints, options);
}

export function isBooleanLike(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if ("true|1|y|yes".includes(`|${normalized}|`)) return true;
    if ("false|0|n|no|none".includes(`|${normalized}|`)) return false;
  }
  return undefined;
}

export function toTextOrUndefined(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const next = String(value).trim();
  return next.length > 0 ? next : undefined;
}

export function toText(value: unknown, fallback = ""): string {
  const text = toTextOrUndefined(value);
  if (text === undefined) return fallback;
  return text;
}

export function toRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  return value as Record<string, unknown>;
}

export function normalizeBoolLike(value: unknown): string {
  if (typeof value === "boolean") return value ? "Y" : "N";
  if (typeof value === "string") {
    const next = value.trim().toLowerCase();
    if (next === "true" || next === "y" || next === "o") return "Y";
    if (next === "false" || next === "n" || next === "x") return "N";
  }

  return value ? String(value) : "-";
}

function toNumberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const num = Number(value);
    if (Number.isFinite(num)) return num;
  }
  return null;
}

function findAcgRuleBatchResultSummary(body: unknown): { hasFailure: boolean; hasAny: boolean } | null {
  if (!body || typeof body !== "object") return null;

  const bodyRecord = toRecord(body);
  const bodyData = bodyRecord && typeof bodyRecord.data === "object" && bodyRecord.data !== null
    ? (bodyRecord.data as Record<string, unknown>)
    : null;

  const candidates = [bodyRecord as Record<string, unknown>, ...(bodyData ? [bodyData] : [])];

  for (const candidate of candidates) {
    const results = toRecord(candidate.results);
    if (!results || typeof results !== "object") {
      continue;
    }

    let hasAny = false;
    let hasFailure = false;
    const entries = Object.values(results);
    for (const entry of entries) {
      const record = toRecord(entry);
      if (!record) continue;
      hasAny = true;

      const failedCount = toNumberOrNull(record.failed_count) ?? 0;
      if (failedCount > 0) {
        hasFailure = true;
      }

      const ruleResults = Array.isArray(record.rule_results) ? record.rule_results : [];
      if (
        ruleResults.some((ruleResult) => {
          const ruleRecord = toRecord(ruleResult);
          const status = ruleRecord ? toTextOrUndefined(ruleRecord.status) : toTextOrUndefined(ruleResult);
          if (!status) return false;
          const normalizedStatus = status.toLowerCase();
          return (
            normalizedStatus === "failed" ||
            normalizedStatus === "failed_to_add" ||
            normalizedStatus === "error" ||
            normalizedStatus.includes("fail") ||
            normalizedStatus.includes("error") ||
            normalizedStatus.includes("실패")
          );
        })
      ) {
        hasFailure = true;
      }
    }

    if (hasAny) {
      return { hasFailure, hasAny };
    }
  }

  return null;
}

function isSuccessBusinessCode(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toUpperCase();
  return normalized === "0" || normalized === "OK" || normalized === "SUCCESS";
}

function isSuccessBusinessMessage(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "success" || normalized.includes("성공");
}

export function unwrapApiPayload<T>(body: unknown): T {
  const root = toRecord(body);
  if (!root) return body as T;

  const hasSuccessFlag = Object.prototype.hasOwnProperty.call(root, "success");
  if (!hasSuccessFlag) return body as T;

  const success = isBooleanLike(root.success);
  if (success === false) {
    const errorBlock = toRecord(root.error);
    const code =
      toTextOrUndefined(errorBlock?.code) ??
      toTextOrUndefined(root.error_code) ??
      toTextOrUndefined(root.returnCode) ??
      toTextOrUndefined(root.return_code);
    const message =
      toTextOrUndefined(errorBlock?.message) ??
      toTextOrUndefined(root.message) ??
      toTextOrUndefined(root.returnMessage) ??
      "요청 처리 중 오류가 발생했습니다.";
    throw new ApiError(`${message}${code ? ` (${code})` : ""}`, 200, body);
  }

  if (Object.prototype.hasOwnProperty.call(root, "data")) {
    return ((root.data as T) ?? ({} as T));
  }

  return body as T;
}

export function ensureCreateSuccess<T>(body: T, context = "create") {
  const normalizedBody = unwrapApiPayload<unknown>(body);
  const root = toRecord(normalizedBody);
  if (!root) return body as T;

  if (context === "createNks" && toTextOrUndefined(root.uuid)) {
    return normalizedBody as T;
  }

  const acgRuleBatch = findAcgRuleBatchResultSummary(root);
  if (acgRuleBatch?.hasAny) {
    if (acgRuleBatch.hasFailure) {
      const rawCode = extractErrorMessageAndCode(root).code;
      const code = rawCode ? ` (${rawCode})` : "";
      throw new ApiError(`[${context}] 규칙 추가 처리 중 일부 실패가 있습니다.${code}`, 200, normalizedBody);
    }
    return normalizedBody as T;
  }

  const rootSuccess = isBooleanLike(root.success);
  const data = toRecord(root.data);
  const dataSuccess = isBooleanLike(data?.success);
  const hasExplicitFailure = rootSuccess === false || dataSuccess === false;

  if (hasExplicitFailure) {
    const extractedFailure = extractErrorMessageAndCode(root);
    const codeFromFailure = extractedFailure.code;
    const messageFromFailure =
      extractedFailure.message ??
      toTextOrUndefined(root.message) ??
      toTextOrUndefined(data?.message) ??
      "요청 처리 중 오류가 발생했습니다.";
    throw new ApiError(
      `[${context}] ${messageFromFailure}${codeFromFailure ? ` (${codeFromFailure})` : ""}`,
      200,
      normalizedBody,
    );
  }

  if (rootSuccess === true || dataSuccess === true) {
    return normalizedBody as T;
  }

  const extracted = extractErrorMessageAndCode(root);
  const rootResponseError = toRecord(root.responseError);
  const dataResponseError = toRecord(data?.responseError);

  const code =
    toTextOrUndefined(rootResponseError?.returnCode) ??
    toTextOrUndefined(rootResponseError?.return_code) ??
    toTextOrUndefined(rootResponseError?.error_code) ??
    toTextOrUndefined(root.returnCode) ??
    toTextOrUndefined(root.return_code) ??
    toTextOrUndefined(root.error_code) ??
    toTextOrUndefined(dataResponseError?.returnCode) ??
    toTextOrUndefined(dataResponseError?.return_code) ??
    toTextOrUndefined(dataResponseError?.error_code);

  const rawMessage =
    extracted.message ??
    toTextOrUndefined(root.error) ??
    toTextOrUndefined(root.message) ??
    toTextOrUndefined(root.returnMessage) ??
    toTextOrUndefined(data?.error) ??
    toTextOrUndefined(data?.message) ??
    toTextOrUndefined(data?.returnMessage) ??
    toTextOrUndefined(rootResponseError?.returnMessage) ??
    toTextOrUndefined(dataResponseError?.returnMessage) ??
    toTextOrUndefined(rootResponseError?.message) ??
    toTextOrUndefined(dataResponseError?.message);

  const hasFailureSignal =
    (code !== undefined && !isSuccessBusinessCode(code)) ||
    (code === undefined && extracted.message !== undefined && !isSuccessBusinessMessage(extracted.message)) ||
    (code === undefined && rawMessage !== undefined && !isSuccessBusinessMessage(rawMessage));

  if (!hasFailureSignal) {
    return normalizedBody as T;
  }

  const message = rawMessage
    ? `${rawMessage}${code ? ` (${code})` : ""}`
    : `요청 처리 중 오류가 발생했습니다.${code ? ` (${code})` : ""}`;

  throw new ApiError(`[${context}] ${message}`, 200, normalizedBody);
}

export function toStr(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  return String(value).trim();
}

export function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function extractFilenameFromContentDisposition(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null;
  const quoted = /filename=\"([^\"]+)\"/i.exec(contentDisposition);
  if (quoted) return quoted[1] || null;
  const encoded = /filename\*=(?:UTF-8''|UTF-8')?([^;]+)/i.exec(contentDisposition);
  if (encoded) return decodeURIComponent(encoded[1] || "");
  return null;
}

export type ApiErrorInfo = {
  message: string;
  code?: string;
  isDuplicate: boolean;
};

export const DUPLICATE_ERROR_PATTERN =
  /duplicate|duplicated|already\s+exists|already\s+exist|already\s+used|already\s+registered|exists|exist|중복|중복된|중복되어|이미\s*존재|이미\s*있|이미\s*등록|중복값|duplicate\s*value/i;

export function isDuplicateErrorMessage(message: string): boolean {
  return DUPLICATE_ERROR_PATTERN.test(message);
}

function isDuplicateReturnCode(value: string | undefined): boolean {
  if (!value) return false;
  return new Set(["1001007", "1001008", "1001015"]).has(value);
}

export function isNoOpNatRouteWarning(message: string): boolean {
  const normalized = message.toLowerCase();
  if (normalized.includes("이미") && normalized.includes("설정")) return true;
  if (normalized.includes("already") && normalized.includes("route")) return true;
  if (normalized.includes("already") && normalized.includes("exists")) return true;
  if (normalized.includes("already configured")) return true;
  return isDuplicateErrorMessage(message);
}

export function normalizeApiError(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;

  if (typeof error.body === "string") return error.body;
  if (typeof error.body === "object" && error.body !== null) {
    const body = error.body as ResponseError;
    const extracted = extractErrorMessageAndCode(body);
    if (extracted.message) {
      return extracted.code ? `${extracted.message} (${extracted.code})` : extracted.message;
    }
    if (extracted.code) return extracted.code;
    return undefined;
  }

  return undefined;
}

export function getApiErrorInfo(error: unknown): ApiErrorInfo | null {
  if (!(error instanceof ApiError)) return null;

  if (typeof error.body === "string") {
    const message = error.body;
    return {
      message,
      isDuplicate: isDuplicateErrorMessage(message),
    };
  }

  if (typeof error.body === "object" && error.body !== null) {
    const body = error.body as ResponseError;
    const extracted = extractErrorMessageAndCode(body);
    const dataMessage = textOrEmpty((body as { data?: { message?: unknown } }).data?.message);
    const message = dataMessage || extracted.message || "요청 처리 중 오류가 발생했습니다.";
    const codeText = extracted.code;
    return {
      message: `${message}${codeText ? ` (${codeText})` : ""}`,
      code: codeText,
      isDuplicate:
        isDuplicateReturnCode(codeText) ||
        isNoOpNatRouteWarning(message) ||
        isDuplicateErrorMessage(message),
    };
  }

  return {
    message: error.message,
    isDuplicate: isDuplicateErrorMessage(error.message),
  };
}
