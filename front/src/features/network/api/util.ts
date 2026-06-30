import { extractErrorMessageAndCode } from "../../../shared/lib/error";
import { requireAccountHeaderValue } from "../../../shared/lib/storage";
import type { ExcelSheetRow } from "../types";
import {
  NCP_UTIL_PATHS,
  apiFetchWithFallback,
  extractFilenameFromContentDisposition,
  fetchWithFallback,
  safeJson,
} from "./_shared";
import type { ResponseError } from "./_shared";

type ExcelListResponse = {
  files?: string[];
  error?: string;
};

type SheetResponse = {
  data?: ExcelSheetRow[];
  headers?: Array<{
    key?: string;
    label?: string;
    column?: string;
    order?: number | string;
  }>;
  columns?: Array<{
    key?: string;
    label?: string;
    order?: number | string;
    header?: string;
    name?: string;
  }> | Record<string, string>;
  meta?: {
    columns?: Array<{
      key?: string;
      label?: string;
      order?: number | string;
      header?: string;
      name?: string;
    }> | Record<string, string>;
  };
  sheets?: string[];
  error?: string;
};

export type SheetColumnMeta = {
  key: string;
  label?: string;
  order?: number;
};

export type NcpSheetDataResult = {
  rows: ExcelSheetRow[];
  columns: SheetColumnMeta[];
};

function normalizeSheetColumns(payload?: SheetResponse): SheetColumnMeta[] {
  const source = payload?.columns ?? payload?.meta?.columns ?? payload?.headers;
  const normalizeOrder = (value: unknown): number | undefined => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return undefined;
  };

  if (Array.isArray(source)) {
    return source
      .map((column) => {
        const record = column as Record<string, unknown>;
        const key = String(record.key || "").trim();
        const labelRaw = record.label ?? record.header ?? record.name;
        const label = typeof labelRaw === "string" && labelRaw.trim() ? labelRaw : undefined;
        const order = normalizeOrder(record.order);
        return { key, label, order };
      })
      .map((column, index) => ({
        ...column,
        order: typeof column.order === "number" ? column.order : index + 1,
      }))
      .filter((column) => column.key.length > 0);
  }

  if (source && typeof source === "object") {
    return Object.entries(source as Record<string, unknown>)
      .map(([key, label], index) => ({
        key: String(key || "").trim(),
        label: typeof label === "string" && label.trim() ? label : undefined,
        order: index + 1,
      }))
      .filter((column) => column.key.length > 0);
  }

  return [];
}

export async function getNcpExcelFileList(): Promise<string[]> {
  requireAccountHeaderValue("엑셀 파일을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<ExcelListResponse>(NCP_UTIL_PATHS.fileList);
  if (!Array.isArray(payload?.files)) return [];
  return payload.files;
}

export async function getNcpAcgExcelFileList(): Promise<string[]> {
  requireAccountHeaderValue("ACG 엑셀 파일을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<ExcelListResponse>(NCP_UTIL_PATHS.acgFileList);
  if (!Array.isArray(payload?.files)) return [];
  return payload.files;
}

export async function getNcpExcelSheetNames(filename: string): Promise<string[]> {
  requireAccountHeaderValue("시트 목록을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<SheetResponse>(NCP_UTIL_PATHS.sheetList, {
    method: "POST",
    body: JSON.stringify({ filename }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return payload?.sheets ?? [];
}

export async function getNcpAcgExcelSheetNames(filename: string): Promise<string[]> {
  requireAccountHeaderValue("ACG 시트 목록을 확인하려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<SheetResponse>(NCP_UTIL_PATHS.acgSheetList, {
    method: "POST",
    body: JSON.stringify({ filename }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return payload?.sheets ?? [];
}

export async function getNcpSheetData(filename: string, sheetName: string): Promise<NcpSheetDataResult> {
  requireAccountHeaderValue("엑셀 데이터를 불러오려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<SheetResponse>(NCP_UTIL_PATHS.sheetData, {
    method: "POST",
    body: JSON.stringify({ filename, sheet_name: sheetName }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return {
    rows: payload?.data ?? [],
    columns: normalizeSheetColumns(payload),
  };
}

export async function getNcpAcgSheetData(filename: string, sheetName: string): Promise<NcpSheetDataResult> {
  requireAccountHeaderValue("ACG 엑셀 데이터를 불러오려면 다시 로그인해 주세요.");
  const payload = await apiFetchWithFallback<SheetResponse>(NCP_UTIL_PATHS.acgSheetData, {
    method: "POST",
    body: JSON.stringify({ filename, sheet_name: sheetName }),
  });

  if (payload?.error) {
    throw new Error(payload.error);
  }

  return {
    rows: payload?.data ?? [],
    columns: normalizeSheetColumns(payload),
  };
}

export async function uploadExcelFile(file: File) {
  requireAccountHeaderValue("엑셀 파일을 업로드하려면 다시 로그인해 주세요.");
  const formData = new FormData();
  formData.append("files", file);

  const response = await fetchWithFallback(NCP_UTIL_PATHS.upload, {
    method: "POST",
    body: formData,
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || "엑셀 업로드에 실패했습니다."
        : "엑셀 업로드에 실패했습니다.";
    throw new Error(message);
  }

  const text = await response.text();
  const data = safeJson(text);
  if (data && typeof data === "object" && typeof (data as Record<string, unknown>).error === "string") {
    const message = String((data as Record<string, unknown>).error || "엑셀 업로드에 실패했습니다.");
    throw new Error(message);
  }

  return data as { message?: string; error?: string };
}

export async function uploadAcgExcelFile(file: File) {
  requireAccountHeaderValue("ACG 엑셀 파일을 업로드하려면 다시 로그인해 주세요.");
  const formData = new FormData();
  formData.append("files", file);

  const response = await fetchWithFallback(NCP_UTIL_PATHS.acgUpload, {
    method: "POST",
    body: formData,
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || "엑셀 업로드에 실패했습니다."
        : "엑셀 업로드에 실패했습니다.";
    throw new Error(message);
  }

  const text = await response.text();
  const data = safeJson(text);
  if (data && typeof data === "object" && typeof (data as Record<string, unknown>).error === "string") {
    const message = String((data as Record<string, unknown>).error || "엑셀 업로드에 실패했습니다.");
    throw new Error(message);
  }

  return data as { message?: string; error?: string };
}

export async function getNcpSampleFiles(): Promise<string[]> {
  const payload = await apiFetchWithFallback<ExcelListResponse>(NCP_UTIL_PATHS.sampleList);
  if (!Array.isArray(payload?.files)) return [];
  return payload.files;
}

export function getNcpSampleDownloadUrl(filename: string): string {
  return `${NCP_UTIL_PATHS.sampleDownload[0]}/${encodeURIComponent(filename)}`;
}

export async function downloadNcpSampleFile(filename: string): Promise<{ blob: Blob; filename: string }> {
  const encoded = encodeURIComponent(filename);
  const response = await fetchWithFallback(
    NCP_UTIL_PATHS.sampleDownload.map((path) => `${path}/${encoded}`),
    {
      method: "GET",
      headers: {
        Accept: "application/octet-stream,*/*",
      },
    },
  );

  if (!response.ok) {
    const text = await response.text();
    const data = safeJson(text);
    const message =
      data && typeof data === "object"
        ? extractErrorMessageAndCode(data as ResponseError).message || `샘플 템플릿 다운로드 실패 (${response.status})`
        : `샘플 템플릿 다운로드 실패 (${response.status})`;
    throw new Error(message);
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("text/html") || contentType.includes("text/plain")) {
    const text = await response.text();
    const message = text || "응답이 HTML/텍스트입니다. 샘플 템플릿 엔드포인트를 확인하세요.";
    throw new Error(message);
  }

  const blob = await response.blob();
  const contentDisposition = response.headers.get("content-disposition");
  return {
    blob,
    filename: extractFilenameFromContentDisposition(contentDisposition) || filename,
  };
}
