const ERROR_TEXT_KEYS = [
  "message",
  "errorMessage",
  "returnMessage",
  "detail",
  "description",
  "msg",
];

const ERROR_CODE_KEYS = [
  "code",
  "error_code",
  "errorCode",
  "return_code",
  "returnCode",
  "status_code",
  "statusCode",
];

export function textOrEmpty(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed === "[object Object]") return "";
    return trimmed;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

export function safeTextRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function asTextOrUndefined(value: unknown): string | undefined {
  const normalized = textOrEmpty(value);
  if (normalized) return normalized;
  if (value instanceof Error) return value.message;
  return undefined;
}

function extractValueByKeys(
  value: unknown,
  keys: string[],
  visited = new Set<object>(),
  depth = 0,
): string | undefined {
  if (!value || depth > 6) return undefined;

  if (asTextOrUndefined(value)) return asTextOrUndefined(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const next = extractValueByKeys(item, keys, visited, depth + 1);
      if (next) return next;
    }
    return undefined;
  }

  if (!isPlainObject(value)) return undefined;

  const record = value as Record<string, unknown>;
  if (visited.has(value as object)) return undefined;
  visited.add(value as object);

  for (const key of keys) {
    const candidate = record[key];
    const direct = asTextOrUndefined(candidate);
    if (direct) return direct;
    if (isPlainObject(candidate) || Array.isArray(candidate)) {
      const nested = extractValueByKeys(candidate, keys, visited, depth + 1);
      if (nested) return nested;
    }
  }

  for (const entry of Object.values(record)) {
    const nested = extractValueByKeys(entry, keys, visited, depth + 1);
    if (nested) return nested;
  }

  return undefined;
}

export type ErrorMessageAndCode = {
  message?: string;
  code?: string;
};

export function extractErrorMessageAndCode(body: unknown): ErrorMessageAndCode {
  if (typeof body === "string") {
    return {
      message: textOrEmpty(body) || undefined,
    };
  }

  if (!isPlainObject(body)) return {};
  const message =
    extractValueByKeys(body, ERROR_TEXT_KEYS) ||
    textOrEmpty(body.returnMessage) ||
    textOrEmpty(body.message) ||
    textOrEmpty((body as { error?: unknown }).error);

  const bodyRecord = body as Record<string, unknown>;
  const nestedResponseError =
    bodyRecord.responseError && typeof bodyRecord.responseError === "object"
      ? (bodyRecord.responseError as Record<string, unknown>)
      : null;

  const code =
    extractValueByKeys(body, ERROR_CODE_KEYS) ||
    textOrEmpty(bodyRecord.error_code) ||
    (bodyRecord.return_code !== undefined ? String(bodyRecord.return_code).trim() : "") ||
    (bodyRecord.returnCode !== undefined ? String(bodyRecord.returnCode).trim() : "") ||
    textOrEmpty(nestedResponseError?.responseError) ||
    textOrEmpty(bodyRecord.error_code);

  const nestedError = isPlainObject(bodyRecord.error) ? (bodyRecord.error as Record<string, unknown>) : null;

  const nestedMessage = nestedError ? extractValueByKeys(nestedError, ERROR_TEXT_KEYS) : undefined;
  const nestedCode = nestedResponseError ? extractValueByKeys(nestedResponseError, ERROR_CODE_KEYS) : undefined;

  const finalMessage = message || nestedMessage || undefined;
  const finalCode = textOrEmpty(code) || nestedCode || textOrEmpty(nestedResponseError?.returnCode) || textOrEmpty(nestedResponseError?.return_code) || undefined;

  return {
    message: finalMessage || undefined,
    code: finalCode || undefined,
  };
}
