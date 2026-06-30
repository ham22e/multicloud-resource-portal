import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CreateNcpAclPayload,
  CreateNcpAcgPayload,
  AddNcpAcgRulePayload,
  CreateNcpNatGatewayPayload,
  CreateNcpServerPayload,
  CreateNcpSubnetPayload,
  CreateNcpVpcPayload,
  ExcelSheetRow,
  NcpImportMode,
  NcpVpc,
} from "../types";
import {
  getNcpAcgExcelFileList,
  getNcpExcelFileList,
  getNcpExcelSheetNames,
  getNcpAcgSheetData,
  getNcpAcgExcelSheetNames,
  getNcpSheetData,
  getNcpSampleFiles,
  downloadNcpSampleFile,
  getApiErrorInfo,
  isDuplicateErrorMessage,
  normalizeApiError,
  uploadAcgExcelFile,
  uploadExcelFile,
} from "../api";
import type { SheetColumnMeta } from "../api";
import { formatRowsForMode } from "./utils";
import {
  MODE_TO_SHEET,
  REQUIRED_COLUMN_GROUPS,
  REQUIRED_COLUMN_GROUPS_BY_CDB_ENGINE,
  type CdbEngine,
} from "../../../shared/constants/resourceConfig";
import DataTable from "../../../shared/components/table/DataTable";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import type { Column } from "../../../shared/components/table/DataTable";
import "./ResourceImportModal.css";

type Props = {
  open: boolean;
  activeAccountId: string | null;
  mode: NcpImportMode;
  cdbEngine?: CdbEngine;
  regionCode: string;
  vpcNo: string;
  vpcList: NcpVpc[];
  importContext?: {
    acgName?: string;
  };
  nestedContextLabel?: string;
  onClose: () => void;
  onCreate: (
    mode: NcpImportMode,
    payload: Record<string, unknown>,
  ) => Promise<unknown>;
};

const INTERNAL_PREVIEW_KEYS = new Set([
  "__rowIndex",
  "__rowNumber",
  "__createStatus",
  "__createFailureMessage",
]);

type ImportPayload =
  | CreateNcpAclPayload
  | CreateNcpAcgPayload
  | CreateNcpServerPayload
  | CreateNcpNatGatewayPayload
  | CreateNcpSubnetPayload
  | CreateNcpVpcPayload
  | {
      regionCode: string;
      vpcName: string;
      acgName: string;
      rules: Array<{
        protocolTypeCode: string;
        sourceData: string;
        portRange: string;
        acgRuleDescription: string;
      }>;
    }
  | Record<string, unknown>;

type ImportRowStatus = "idle" | "success" | "failed" | "duplicate";

type ImportRowState = {
  status: ImportRowStatus;
  reason?: string;
};

function getStatusText(status: ImportRowStatus) {
  if (status === "success") return "성공";
  if (status === "failed") return "실패";
  if (status === "duplicate") return "중복";
  return "대기";
}

function getImportColumnLabel(rawKey: string) {
  const spaced = rawKey
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function getImportColumnWidth(rawKey: string) {
  const key = rawKey.toLowerCase();

  if (key.includes("name")) return "180px";
  if (key.includes("ip")) return "150px";
  if (key.includes("cidr") || key.includes("range") || key.includes("subnet")) return "130px";
  if (key.includes("no") || key.includes("id")) return "120px";
  if (key.includes("date") || key.includes("time") || key.includes("created")) return "170px";
  if (key.includes("type") || key.includes("code")) return "120px";
  if (key.includes("zone")) return "120px";
  if (key.includes("region")) return "120px";
  if (key.includes("desc") || key.includes("description") || key.includes("note") || key.includes("message")) return "250px";

  return "150px";
}

const REQUIRED_COLUMN_LABEL_OVERRIDES: Record<string, string> = {
  regionCode: "리전",
  vpcNo: "VPC",
  vpcName: "VPC",
  subnetNo: "Subnet",
  zoneCode: "Zone",
  subnetName: "Subnet 이름",
  subnet: "IP 주소 범위",
  subnetTypeCode: "타입",
  usageTypeCode: "용도",
  cloudMysqlServiceName: "DB 서비스 이름",
  cloudMysqlUserName: "USER_ID",
  cloudMysqlUserPassword: "USER 암호",
  cloudPostgresqlServiceName: "DB 서비스 이름",
  cloudPostgresqlUserName: "USER_ID",
  cloudPostgresqlUserPassword: "USER 암호",
  cloudCacheServiceName: "Cache 서비스 이름",
  cloudCacheDbmsCode: "Cache DBMS",
  cloudCacheUserName: "USER ID",
  cloudCacheUserPassword: "USER PW",
  engineVersionCode: "DB 엔진 버전",
  cpu: "CPU",
  memory: "Memory",
  nodepool_cpu: "CPU",
  nodepool_memory: "Memory",
};

function normalizeSheetName(value: string) {
  return value.trim().replace(/[\s_-]/g, "").toLowerCase();
}

function getCdbEngineTokens(cdbEngine?: CdbEngine): string[] {
  if (cdbEngine === "mysql") return ["mysql"];
  if (cdbEngine === "postgres") return ["postgresql", "postgres"];
  if (cdbEngine === "redis") return ["cache", "redis"];
  if (cdbEngine === "backup") return ["backup"];
  return [];
}

function pickPreferredFileByMode(
  availableFiles: string[],
  mode: NcpImportMode,
  cdbEngine?: CdbEngine,
): string {
  if (!availableFiles.length) return "";
  if (mode !== "cdb" || !cdbEngine) return availableFiles[0] ?? "";

  const normalizedFiles = availableFiles.map((file) => ({
    original: file,
    normalized: normalizeSheetName(file),
  }));
  const engineTokens = getCdbEngineTokens(cdbEngine);
  const matched = normalizedFiles.find((file) => engineTokens.some((token) => file.normalized.includes(token)));
  return matched?.original ?? availableFiles[0] ?? "";
}

function sortExcelFilenames(list: string[]) {
  return [...list];
}

function pickSheetNameByCandidates(availableSheets: string[], candidates: readonly string[]) {
  if (!availableSheets.length) return "";

  const normalized = availableSheets.map(normalizeSheetName);

  for (const candidate of candidates) {
    const target = normalizeSheetName(candidate);
    const exactIndex = normalized.findIndex((item) => item === target);
    if (exactIndex >= 0) return availableSheets[exactIndex];
  }

  for (const candidate of candidates) {
    const target = normalizeSheetName(candidate);
    if (target === "cdb") continue;
    const containsIndex = normalized.findIndex(
      (item) => item.includes(target) || (target && target.includes(item)),
    );
    if (containsIndex >= 0) return availableSheets[containsIndex];
  }

  return "";
}

function filterSheetsByCandidates(availableSheets: string[], candidates: readonly string[]) {
  if (!availableSheets.length) return [];

  return availableSheets.filter((sheetName) => {
    const normalizedSheetName = normalizeSheetName(sheetName);

    return candidates.some((candidate) => {
      const normalizedCandidate = normalizeSheetName(candidate);
      if (normalizedCandidate === "cdb") {
        return normalizedSheetName === normalizedCandidate;
      }
      return (
        normalizedSheetName === normalizedCandidate ||
        normalizedSheetName.includes(normalizedCandidate) ||
        normalizedCandidate.includes(normalizedSheetName)
      );
    });
  });
}

function isSheetMatch(candidate: string, sheetName: string) {
  if (!candidate || !sheetName) return false;
  return normalizeSheetName(candidate) === normalizeSheetName(sheetName);
}

type ImportNoticeTone = "neutral" | "warning" | "error";

type ImportNoticeState = {
  tone: ImportNoticeTone;
  message: string;
  emptyText?: string;
};

function resolveImportNoticeState(message: string): ImportNoticeState | null {
  const normalized = message.trim();
  if (!normalized) return null;

  const lowered = normalized.toLowerCase();
  const isInvalidSheet =
    normalized.includes("시트가 없습니다") ||
    normalized.includes("시트를 찾을 수 없습니다") ||
    normalized.includes("설정되지 않은 시트 유형") ||
    normalized.includes("지원되지 않는 시트 유형") ||
    lowered.includes("sheet '") ||
    lowered.includes("sheet \"");
  const isInvalidSchema =
    normalized.includes("필수 컬럼이 누락되었습니다") ||
    (normalized.includes("컬럼") && normalized.includes("누락"));
  const isEmptyData = normalized.includes("엑셀 데이터가 없습니다");

  if (isInvalidSheet) {
    return {
      tone: "warning",
      message: "현재 선택한 파일은 이 리소스 생성에 맞는 시트를 포함하지 않습니다. 올바른 저장 파일이나 샘플 템플릿을 확인해 주세요.",
      emptyText: "현재 파일은 이 리소스 생성에 사용할 수 없습니다. 경고 메시지를 확인해 주세요.",
    };
  }

  if (isInvalidSchema) {
    return {
      tone: "warning",
      message: "선택한 파일의 시트 형식이 현재 리소스와 맞지 않습니다. 샘플 템플릿과 컬럼명을 확인해 주세요.",
      emptyText: "현재 파일의 시트 형식이 맞지 않습니다. 경고 메시지를 확인해 주세요.",
    };
  }

  if (isEmptyData) {
    return {
      tone: "neutral",
      message: normalized,
      emptyText: normalized,
    };
  }

  return {
    tone: "error",
    message: normalized,
    emptyText: "엑셀 데이터를 불러오지 못했습니다. 안내 메시지를 확인해 주세요.",
  };
}

type ImportPreviewRow = ExcelSheetRow & {
  __rowIndex: number;
  __rowNumber: number;
  __createStatus: ImportRowStatus;
  __createFailureMessage?: string;
};

type IndexedPayloadRow = {
  rowIndex: number;
  rowNumber: number;
  payload: ImportPayload;
  sourceRow: ExcelSheetRow;
};

type IndexedAcgRulePayloadGroup = {
  payload: AddNcpAcgRulePayload;
  sourceRows: IndexedPayloadRow[];
};

function asText(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  return String(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function toLowerTrim(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

function parseStatusFromRuleResult(value: unknown): ImportRowStatus {
  const normalized = toLowerTrim(value);
  if (!normalized) return "failed";
  if (normalized.includes("중복") || normalized.includes("duplicate") || normalized.includes("exists") || normalized.includes("exist")) return "duplicate";
  if (
    normalized === "added" ||
    normalized.includes("add") ||
    normalized === "success" ||
    normalized.includes("성공")
  ) {
    return "success";
  }
  if (normalized.includes("fail") || normalized.includes("error") || normalized.includes("실패")) return "failed";
  return "failed";
}

function toPositiveInt(value: unknown): number {
  const num = Number(asText(value));
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

function looksLikeAcgRuleResultMap(value: unknown): value is Record<string, unknown> {
  const record = asRecord(value);
  if (!record) return false;
  const entries = Object.values(record);
  if (!entries.length) return false;
  return entries.some((item) => {
    const entry = asRecord(item);
    if (!entry) return false;
    return (
      Object.prototype.hasOwnProperty.call(entry, "added_count") ||
      Object.prototype.hasOwnProperty.call(entry, "duplicate_count") ||
      Object.prototype.hasOwnProperty.call(entry, "failed_count") ||
      Object.prototype.hasOwnProperty.call(entry, "rule_results")
    );
  });
}

function extractAcgRuleResultsContainer(result: unknown): Record<string, unknown> | null {
  const root = asRecord(result);
  if (!root) return null;

  const candidates: unknown[] = [
    root.results,
    asRecord(root.data)?.results,
    asRecord(root.result)?.results,
    asRecord(root.payload)?.results,
    root,
    root.data,
    root.result,
    root.payload,
  ];

  for (const candidate of candidates) {
    if (looksLikeAcgRuleResultMap(candidate)) {
      return candidate as Record<string, unknown>;
    }
  }

  return null;
}

function extractAcgRuleResultsContainerFromError(error: unknown): Record<string, unknown> | null {
  const direct = extractAcgRuleResultsContainer(error);
  if (direct) return direct;

  const errorRecord = asRecord(error);
  if (!errorRecord) return null;

  const body = (errorRecord as { body?: unknown }).body;
  if (body !== undefined) {
    const fromBody = extractAcgRuleResultsContainer(body);
    if (fromBody) return fromBody;
  }

  const causeRecord = asRecord(errorRecord.cause);
  if (causeRecord) {
    const causeBody = (causeRecord as { body?: unknown }).body;
    if (causeBody !== undefined) {
      const fromCauseBody = extractAcgRuleResultsContainer(causeBody);
      if (fromCauseBody) return fromCauseBody;
    }
  }

  return null;
}

function normalizeRuleValue(value: unknown) {
  return asText(value).trim().toLowerCase();
}

function buildRuleKeyFromUnknown(rule: Record<string, unknown>) {
  return [
    normalizeRuleValue(rule.protocolTypeCode),
    normalizeRuleValue(rule.sourceData),
    normalizeRuleValue(rule.portRange),
    normalizeRuleValue(rule.acgRuleDescription),
  ].join("|");
}

function resolveAcgRuleResult(
  results: Record<string, unknown>,
  group: IndexedAcgRulePayloadGroup,
): Record<number, ImportRowState> {
  const next: Record<number, ImportRowState> = {};
  const entries = Object.entries(results).filter(([, item]) => asRecord(item) !== null);
  const normalize = (value: string) => value.replace(/\s+/g, "").toLowerCase();
  const targetAcg = normalize(group.payload.acgName);
  const targetRegion = normalize(group.payload.regionCode);

  const selected =
    entries.find(([key]) => normalize(key) === targetAcg)?.[1] ??
    entries.find(([, item]) => {
      const record = asRecord(item);
      if (!record) return false;
      const resultAcg = toLowerTrim(record.acgName);
      const resultVpc = toLowerTrim(record.vpcName);
      const resultRegion = toLowerTrim(record.regionCode);
      const regionMatch = !resultRegion || normalize(resultRegion) === targetRegion;
      return toLowerTrim(resultAcg) === toLowerTrim(group.payload.acgName) && (!resultVpc || toLowerTrim(resultVpc) === toLowerTrim(group.payload.vpcName)) && regionMatch;
    })?.[1];

  const matched = asRecord(selected);
  if (!matched) {
    for (const sourceRow of group.sourceRows) {
      next[sourceRow.rowIndex] = { status: "failed", reason: "요청 결과를 해석할 수 없습니다." };
    }
    return next;
  }

  const ruleResults = Array.isArray(matched.rule_results) ? matched.rule_results : [];
  const matchedData = asRecord(matched.data);
  const matchedResponseError = asRecord(matched.responseError);
  const fallbackMessage = asText(
    matched.error || matched.message || matchedData?.message || matchedResponseError?.message,
  );
  const addedCount = toPositiveInt(matched.added_count);
  const duplicateCount = toPositiveInt(matched.duplicate_count);
  const failedCount = toPositiveInt(matched.failed_count);

  if (ruleResults.length > 0) {
    const keyedRuleResultQueue = new Map<string, Array<Record<string, unknown>>>();
    const unknownRuleResultQueue: Array<Record<string, unknown>> = [];

    for (const ruleResult of ruleResults) {
      const record = asRecord(ruleResult);
      if (!record) continue;
      const rule = asRecord(record.rule);
      if (!rule) {
        unknownRuleResultQueue.push(record);
        continue;
      }
      const key = buildRuleKeyFromUnknown(rule);
      const queue = keyedRuleResultQueue.get(key) ?? [];
      queue.push(record);
      keyedRuleResultQueue.set(key, queue);
    }

    const unresolvedRows: IndexedPayloadRow[] = [];
    let consumedAdded = 0;
    let consumedDuplicate = 0;
    let consumedFailed = 0;

    for (const sourceRow of group.sourceRows) {
      const payload = sourceRow.payload as AddNcpAcgRulePayload;
      const requestRule = Array.isArray(payload.rules) ? payload.rules[0] : undefined;
      const key = requestRule ? buildRuleKeyFromUnknown(requestRule as unknown as Record<string, unknown>) : "";
      const queue = key ? keyedRuleResultQueue.get(key) : undefined;
      const picked = queue && queue.length > 0 ? queue.shift() : undefined;

      if (queue && queue.length === 0 && key) {
        keyedRuleResultQueue.delete(key);
      }

      if (picked) {
        const status = parseStatusFromRuleResult(picked.status ?? picked.result ?? picked.state);
        const pickedReason = asText(picked.error || picked.message || fallbackMessage);
        next[sourceRow.rowIndex] = {
          status,
          reason: status === "success" ? "" : pickedReason,
        };
        if (status === "success") consumedAdded += 1;
        if (status === "duplicate") consumedDuplicate += 1;
        if (status === "failed") consumedFailed += 1;
        continue;
      }

      if (unknownRuleResultQueue.length > 0) {
        const fallbackRecord = unknownRuleResultQueue.shift();
        if (fallbackRecord) {
          const status = parseStatusFromRuleResult(
            fallbackRecord.status ?? fallbackRecord.result ?? fallbackRecord.state,
          );
          const fallbackReason = asText(fallbackRecord.error || fallbackRecord.message || fallbackMessage);
          next[sourceRow.rowIndex] = {
            status,
            reason: status === "success" ? "" : fallbackReason,
          };
          if (status === "success") consumedAdded += 1;
          if (status === "duplicate") consumedDuplicate += 1;
          if (status === "failed") consumedFailed += 1;
          continue;
        }
      }

      unresolvedRows.push(sourceRow);
    }

    if (unresolvedRows.length === 0) {
      return next;
    }

    let remainingAdded = Math.max(0, addedCount - consumedAdded);
    let remainingDuplicate = Math.max(0, duplicateCount - consumedDuplicate);
    let remainingFailed = Math.max(0, failedCount - consumedFailed);

    let cursor = 0;
    for (const sourceRow of unresolvedRows) {
      let status: ImportRowStatus = "failed";
      if (cursor < remainingAdded) {
        status = "success";
      } else if (cursor < remainingAdded + remainingDuplicate) {
        status = "duplicate";
      } else if (cursor < remainingAdded + remainingDuplicate + remainingFailed) {
        status = "failed";
      }

      next[sourceRow.rowIndex] = {
        status,
        reason: status === "success" ? "" : fallbackMessage || "요청 결과를 해석할 수 없습니다.",
      };
      cursor += 1;
    }
    return next;
  }

  let cursor = 0;
  for (const sourceRow of group.sourceRows) {
    let status: ImportRowStatus = "failed";
    if (cursor < addedCount) {
      status = "success";
    } else if (cursor < addedCount + duplicateCount) {
      status = "duplicate";
    } else if (cursor < addedCount + duplicateCount + failedCount) {
      status = "failed";
    }

    next[sourceRow.rowIndex] = {
      status,
      reason: status === "success" ? "" : fallbackMessage,
    };
    cursor += 1;
  }

  return next;
}

function getRequiredColumnGroups(mode: NcpImportMode, cdbEngine?: CdbEngine) {
  if (mode !== "cdb" || !cdbEngine) {
    return REQUIRED_COLUMN_GROUPS[mode] ?? [];
  }

  return REQUIRED_COLUMN_GROUPS_BY_CDB_ENGINE[cdbEngine] ?? REQUIRED_COLUMN_GROUPS[mode] ?? [];
}

export default function ResourceImportModal({
  open,
  activeAccountId,
  mode,
  cdbEngine,
  regionCode,
  vpcNo,
  vpcList,
  importContext,
  nestedContextLabel,
  onClose,
  onCreate,
}: Props) {
  const [files, setFiles] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [sheetName, setSheetName] = useState("");
  const [availableSheets, setAvailableSheets] = useState<string[]>([]);
  const [rows, setRows] = useState<ExcelSheetRow[]>([]);
  const [sheetMetaColumns, setSheetMetaColumns] = useState<SheetColumnMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pickedFileName, setPickedFileName] = useState("");
  const [sampleFiles, setSampleFiles] = useState<string[]>([]);
  const [sampleFileName, setSampleFileName] = useState("");
  const [sampleDownloading, setSampleDownloading] = useState(false);
  const [progress, setProgress] = useState("");
  const [importError, setImportError] = useState("");
  const [inlineNotice, setInlineNotice] = useState("");
  const [rowStates, setRowStates] = useState<Record<number, ImportRowState>>({});
  const [activeFailureRowIndex, setActiveFailureRowIndex] = useState<number | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editDrafts, setEditDrafts] = useState<Record<number, Record<string, string>>>({});
  const [rowValidationErrors, setRowValidationErrors] = useState<Record<number, string[]>>({});
  const [editModeBaseRows, setEditModeBaseRows] = useState<ExcelSheetRow[]>([]);
  const [editModeBaseRowStates, setEditModeBaseRowStates] = useState<Record<number, ImportRowState>>({});
  const [editModeBaseRowValidationErrors, setEditModeBaseRowValidationErrors] = useState<Record<number, string[]>>({});
  const [processedCount, setProcessedCount] = useState(0);
  const [useASpec, setUseASpec] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isAcgRuleImport = mode === "acg-rule";
  const sheetCandidates = useMemo(() => {
    const base = MODE_TO_SHEET[mode] ?? ["ACG"];
    if (mode !== "cdb" || !cdbEngine) return base;

    if (cdbEngine === "mysql") {
      return ["CDB(MySQL)", "MySQL", "CDB"];
    }
    if (cdbEngine === "postgres") {
      return ["CDB(PostgreSQL)", "PostgreSQL", "CDB"];
    }
    if (cdbEngine === "redis") {
      return ["CDB(Cache)", "Cache", "Redis", "CDB"];
    }
    if (cdbEngine === "backup") {
      return ["CDB(Backup)", "Backup", "CDB"];
    }

    return base;
  }, [mode, cdbEngine]);
  const preferredSheet = useMemo(() => sheetCandidates[0] ?? "", [sheetCandidates]);
  const sheetOptions = useMemo(() => {
    return filterSheetsByCandidates(availableSheets, sheetCandidates);
  }, [availableSheets, sheetCandidates]);
  const isNested = Boolean(nestedContextLabel);
  const rootClassName = `network-import-modal${isNested ? " network-import-modal--nested" : ""}`;
  const sheetClassName = `network-import-modal__sheet${isNested ? " network-import-modal__sheet--nested" : ""}`;
  const title = mode === "acg-rule" ? "ACG 규칙 일괄 등록" : `${mode.replace(/-/g, " ").toUpperCase()} Create Resource`;
  const nestedSubtitle = isNested
    ? mode === "acg-rule"
      ? nestedContextLabel || "ACG 규칙 일괄 추가"
      : nestedContextLabel || "추가 설정"
    : "";

  const selectedVpcName = useMemo(() => {
    if (!vpcNo) return "";
    return vpcList.find((vpc) => vpc.vpcNo === vpcNo)?.vpcName ?? "";
  }, [vpcNo, vpcList]);

  const editedRows = useMemo<ExcelSheetRow[]>(() => {
    if (!isEditMode || !Object.keys(editDrafts).length) return rows;
    return rows.map((sourceRow, rowIndex) => {
      const draft = editDrafts[rowIndex];
      if (!draft) return sourceRow;

      const next = { ...(sourceRow as Record<string, unknown>) };
      for (const [key, value] of Object.entries(draft)) {
        next[key] = value;
      }
      return next as ExcelSheetRow;
    });
  }, [isEditMode, rows, editDrafts]);

  const indexedPayloadRows = useMemo<IndexedPayloadRow[]>(() => {
    return editedRows
      .map((sourceRow, rowIndex): IndexedPayloadRow | null => {
        const payloads = formatRowsForMode(mode, [sourceRow], regionCode, selectedVpcName, importContext, cdbEngine);
        if (!payloads.length) return null;
        const payload =
          mode === "server" || mode === "nks"
            ? {
                ...(payloads[0] as Record<string, unknown>),
                useASpec,
              }
            : payloads[0];

        return {
          rowIndex,
          rowNumber: rowIndex + 1,
          payload,
          sourceRow,
        };
      })
      .filter((item): item is IndexedPayloadRow => Boolean(item));
  }, [editedRows, mode, regionCode, selectedVpcName, importContext, useASpec, cdbEngine]);

  const payloadRows = useMemo<ImportPayload[]>(() => indexedPayloadRows.map((item) => item.payload), [indexedPayloadRows]);

  const groupedAcgRulePayloadRows = useMemo<IndexedAcgRulePayloadGroup[]>(() => {
    if (!isAcgRuleImport) return [];

    const groupedByAcg = new Map<string, IndexedAcgRulePayloadGroup>();
    for (const item of indexedPayloadRows) {
      const rulePayload = item.payload as AddNcpAcgRulePayload;
      const key = `${rulePayload.vpcName}||${rulePayload.acgName}`;
      const next = groupedByAcg.get(key);
      if (!next) {
        groupedByAcg.set(key, {
          payload: {
            ...rulePayload,
            rules: [...rulePayload.rules],
          },
          sourceRows: [item],
        });
        continue;
      }
      next.payload.rules.push(...rulePayload.rules);
      next.sourceRows.push(item);
    }

    return Array.from(groupedByAcg.values());
  }, [indexedPayloadRows, isAcgRuleImport]);

  const onSubmitUnits = useMemo<{
    payload: ImportPayload;
    rowIndexes: number[];
  }[]>(() => {
    return indexedPayloadRows.map((item) => ({
      payload: item.payload,
      rowIndexes: [item.rowIndex],
    }));
  }, [indexedPayloadRows]);

  const sheetColumns = useMemo<string[]>(() => {
    const orderedFromMeta = [...sheetMetaColumns]
      .sort((a, b) => {
        const orderA = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return a.key.localeCompare(b.key, ["ko-KR", "en-US"], {
          numeric: true,
          sensitivity: "base",
        });
      })
      .map((column) => column.key)
      .filter((key) => key && !INTERNAL_PREVIEW_KEYS.has(key));

    if (orderedFromMeta.length > 0) return orderedFromMeta;
    if (!rows.length) return [];
    const firstRowKeys = Object.keys(rows[0] ?? {}).filter((key) => !INTERNAL_PREVIEW_KEYS.has(key));
    const orderedKeys = [...firstRowKeys];
    const seen = new Set(firstRowKeys);

    for (const row of rows.slice(1)) {
      for (const key of Object.keys(row)) {
        if (INTERNAL_PREVIEW_KEYS.has(key) || seen.has(key)) continue;
        seen.add(key);
        orderedKeys.push(key);
      }
    }

    return orderedKeys;
  }, [rows, sheetMetaColumns]);

  const sheetColumnLabelMap = useMemo<Record<string, string>>(() => {
    const next: Record<string, string> = {};
    for (const column of sheetMetaColumns) {
      if (!column.key || !column.label) continue;
      next[column.key] = column.label;
    }
    return next;
  }, [sheetMetaColumns]);

  const missingRequiredColumns = useMemo<string[]>(() => {
    if (!rows.length) return [];
    const groups = getRequiredColumnGroups(mode, cdbEngine);
    if (!groups.length) return [];

    const normalized = new Set(sheetColumns.map((key) => key.toLowerCase()));
    const missing: string[] = [];

    for (const group of groups) {
      const exists = group.some((candidate) => normalized.has(candidate.toLowerCase()));
      if (!exists && group.length > 0) {
        const labelFromMeta = group.map((candidate) => sheetColumnLabelMap[candidate]).find((label) => Boolean(label));
        const labelFromOverride = group
          .map((candidate) => REQUIRED_COLUMN_LABEL_OVERRIDES[candidate])
          .find((label) => Boolean(label));
        missing.push(labelFromMeta || labelFromOverride || getImportColumnLabel(group[0]));
      }
    }

    return missing;
  }, [mode, cdbEngine, rows.length, sheetColumns, sheetColumnLabelMap]);

  const schemaErrorText = useMemo(() => {
    if (!missingRequiredColumns.length) return "";
    return `필수 컬럼 누락: ${missingRequiredColumns.join(", ")}`;
  }, [missingRequiredColumns]);

  const tableRows = useMemo<ImportPreviewRow[]>(() => {
    if (!editedRows.length) return [];
    return editedRows.map((sourceRow, rowIndex) => {
      const state = rowStates[rowIndex];
      return {
        ...(sourceRow as Record<string, unknown>),
        __rowIndex: rowIndex,
        __rowNumber: rowIndex + 1,
        __createStatus: state?.status ?? "idle",
        __createFailureMessage: state?.reason,
      };
    }) as ImportPreviewRow[];
  }, [editedRows, rowStates]);

  function normalizeCellKey(raw: string) {
    return raw.toLowerCase().replace(/[\s_-]/g, "");
  }

  function rowDraftFromRow(row: ImportPreviewRow) {
    const draft: Record<string, string> = {};
    for (const key of Object.keys(row)) {
      if (INTERNAL_PREVIEW_KEYS.has(key)) continue;
      draft[key] = asText((row as Record<string, unknown>)[key]);
    }
    return draft;
  }

  function pickByAlias(row: ImportPreviewRow, aliases: ReadonlyArray<string>) {
    const keys = Object.keys(row);
    const normalized = new Map<string, string>(keys.map((key) => [normalizeCellKey(key), key]));
    const normalizedAlias = aliases.map((alias) => normalizeCellKey(alias));
    const found = normalizedAlias.find((alias) => normalized.has(alias));
    if (!found) return "";
    const key = normalized.get(found);
    if (!key) return "";
    return asText((row as Record<string, unknown>)[key]);
  }

  function validateRowDraft(row: ImportPreviewRow, draft: Record<string, string>): string[] {
    const next: string[] = [];
    const merged = rowDraftFromRow(row);
    for (const [key, value] of Object.entries(draft)) {
      merged[key] = value;
    }

    const requiredGroups = getRequiredColumnGroups(mode, cdbEngine);
    for (const group of requiredGroups) {
      const firstAlias = group[0] ?? "";
      const value = pickByAlias(merged as ImportPreviewRow, group);
      if (!value.trim()) {
        next.push(`${firstAlias} 값이 필요합니다.`);
      }
    }

    const entries = Object.entries(merged).filter(([key]) => !INTERNAL_PREVIEW_KEYS.has(key));
    for (const [key, value] of entries) {
      if (value.length > 255) {
        next.push(`${key}: 최대 255자까지 입력 가능합니다.`);
      }
    }

    for (const [key, value] of entries) {
      const isNumericLike = /(cpu|memory|size|count|vcpucount|disk|port|storage|qty)$/i.test(key);
      if (!isNumericLike) continue;
      if (!value) continue;
      if (!/^\d+(\.\d+)?$/.test(value)) {
        next.push(`${key}: 숫자 형식이 아닙니다.`);
      }
    }

    return next;
  }

  function getEditableFieldKeys() {
    if (sheetColumns.length > 0) return sheetColumns;

    const grouped = getRequiredColumnGroups(mode, cdbEngine);
    const next = new Set<string>();
    for (const group of grouped) {
      for (const key of group) {
        next.add(key);
      }
    }
    return Array.from(next);
  }

  function createEmptyDraftRow() {
    const next: Record<string, string> = {};
    for (const key of getEditableFieldKeys()) {
      next[key] = "";
    }
    return next;
  }

  function buildEditDraftsFromRows(nextRows: ExcelSheetRow[]) {
    const nextDrafts: Record<number, Record<string, string>> = {};
    nextRows.forEach((row, rowIndex) => {
      nextDrafts[rowIndex] = rowDraftFromRow(row as ImportPreviewRow);
    });
    return nextDrafts;
  }

  function shiftMap<T>(source: Record<number, T>, from: number, direction: "delete" | "add") {
    const next: Record<number, T> = {};
    for (const [key, value] of Object.entries(source)) {
      const index = Number(key);
      if (Number.isNaN(index)) continue;

      if (direction === "delete" && index > from) {
        next[index - 1] = value;
        continue;
      }

      if (direction === "add" && index >= from) {
        next[index + 1] = value;
        continue;
      }

      next[index] = value;
    }
    return next;
  }

  function onAddEditRow() {
    if (!isEditMode || loading || uploading) return;

    const nextRows = [...rows, createEmptyDraftRow() as unknown as ExcelSheetRow];
    setRows(nextRows);
    setEditDrafts(buildEditDraftsFromRows(nextRows));
    setRowStates((prev) => {
      const next = shiftMap(prev, nextRows.length - 1, "add");
      next[nextRows.length - 1] = { status: "idle" };
      return next;
    });
    setRowValidationErrors((prev) => shiftMap(prev, nextRows.length - 1, "add"));
    setImportError("");
    setInlineNotice("");
  }

  function onDeleteEditRow(targetIndex: number) {
    if (!isEditMode || loading || uploading || rows.length === 0) return;

    const nextRows = rows.filter((_row, rowIndex) => rowIndex !== targetIndex);
    const nextDrafts = buildEditDraftsFromRows(nextRows);

    const nextRowStates = shiftMap(rowStates, targetIndex, "delete") as Record<number, ImportRowState>;
    delete nextRowStates[targetIndex];

    const nextRowValidation = shiftMap(rowValidationErrors, targetIndex, "delete") as Record<number, string[]>;
    delete nextRowValidation[targetIndex];

    setRows(nextRows);
    setEditDrafts(nextDrafts);
    setRowStates(nextRowStates);
    setRowValidationErrors(nextRowValidation);
    setActiveFailureRowIndex((prev) => (prev === targetIndex ? null : prev));
    setImportError("");
    setInlineNotice("");
  }

  const headerColumns: Column<ImportPreviewRow>[] = useMemo(() => {
    const sample = tableRows[0] ?? {};
    const displayColumnKeys = sheetColumns.length > 0 ? sheetColumns : Object.keys(sample);

    const columns: Column<ImportPreviewRow>[] = displayColumnKeys
      .filter((key) => !INTERNAL_PREVIEW_KEYS.has(key))
      .map((key): Column<ImportPreviewRow> => ({
        key: key as keyof ImportPreviewRow,
        header: sheetColumnLabelMap[key] || getImportColumnLabel(key),
        width: getImportColumnWidth(key),
        align: "center",
        ellipsis: true,
        sortable: false,
        render: (row: ImportPreviewRow) => {
          if (isEditMode) {
            const draft = editDrafts[row.__rowIndex] ?? rowDraftFromRow(row);
            return (
              <input
                className="network-import-modal__inline-input"
                value={draft[key] ?? ""}
                placeholder={`${key} 입력`}
                onChange={(event) => {
                  const { value } = event.target;
                  setEditDrafts((prev) => {
                    const prevRow = prev[row.__rowIndex] ?? {};
                    return {
                      ...prev,
                      [row.__rowIndex]: {
                        ...prevRow,
                        [key]: value,
                      },
                    };
                  });
                }}
                onClick={(event) => event.stopPropagation()}
              />
            );
          }
          return asText((row as Record<string, unknown>)[key]);
        },
        tooltip: () => "",
      }));
    columns.unshift({
      key: "__createStatus",
      header: "상태",
      width: 90,
      align: "center",
      ellipsis: false,
      sortable: false,
      render: (row: ImportPreviewRow) => (
        <span className={`network-import-modal__status-pill network-import-modal__status-${row.__createStatus}`}>
          {getStatusText(row.__createStatus)}
        </span>
      ),
      tooltip: () => "",
    });

    if (isEditMode) {
      columns.push({
        key: "__rowAction" as keyof ImportPreviewRow,
        header: "",
        width: 86,
        align: "center",
        ellipsis: false,
        sortable: false,
        render: (row: ImportPreviewRow) => (
          <button
            type="button"
            className="network-import-modal__inline-delete-btn"
            onClick={(event) => {
              event.stopPropagation();
              onDeleteEditRow(row.__rowIndex);
            }}
          >
            삭제
          </button>
        ),
        tooltip: () => "",
      });
    }

    return columns;
  }, [tableRows, isEditMode, editDrafts, sheetColumnLabelMap]);
  const hasValidationErrors = Object.keys(rowValidationErrors).length > 0;
  const canSubmitCreate = payloadRows.length > 0 && !loading && !uploading && !schemaErrorText && !hasValidationErrors && !isEditMode;
  const totalToProcess = indexedPayloadRows.length;
  const progressPercent = totalToProcess === 0 ? 0 : Math.round((processedCount / totalToProcess) * 100);
  const lastSheetDataRequestKey = useRef("");
  const inFlightSheetRequestRef = useRef(0);
  const importNotice = useMemo(() => resolveImportNoticeState(importError), [importError]);
  const schemaNotice = useMemo(() => resolveImportNoticeState(schemaErrorText), [schemaErrorText]);

  const resetImportedSheetState = useCallback(() => {
    inFlightSheetRequestRef.current += 1;
    lastSheetDataRequestKey.current = "";
    setSheetName("");
    setAvailableSheets([]);
    setRows([]);
    setSheetMetaColumns([]);
    setLoading(false);
    setProgress("");
    setImportError("");
    setInlineNotice("");
    setProcessedCount(0);
    setRowStates({});
    setActiveFailureRowIndex(null);
    setIsEditMode(false);
    setEditDrafts({});
    setRowValidationErrors({});
    setEditModeBaseRows([]);
    setEditModeBaseRowStates({});
    setEditModeBaseRowValidationErrors({});
  }, []);

  const validationSummary = `${payloadRows.length}건(유효) / ${rows.length}건(전체)`;
  const tableColumns = useMemo<Column<ImportPreviewRow>[]>(() => {
    if (headerColumns.length > 0) return headerColumns;
    return [
      {
        key: "__rowIndex",
        header: "데이터 없음",
        align: "left",
        render: () => "행이 없습니다.",
      },
    ];
  }, [headerColumns]);

  const payloadIndex = useMemo(() => {
    const next = new Map<number, ImportPayload>();
    for (const item of indexedPayloadRows) {
      next.set(item.rowIndex, item.payload);
    }
    return next;
  }, [indexedPayloadRows]);

  const refreshFileList = useCallback(async () => {
    try {
      const list = isAcgRuleImport
        ? await getNcpAcgExcelFileList()
        : await getNcpExcelFileList();
      const nextFiles = Array.isArray(list) ? sortExcelFilenames(list) : [];
      setFiles(nextFiles);
      return nextFiles;
    } catch (nextError) {
      setImportError("엑셀 파일 목록 조회 중 오류가 발생했습니다.");
      console.error(nextError);
      return [];
    }
  }, [isAcgRuleImport]);

  useEffect(() => {
    if (!open || !fileName) return;

    let cancelled = false;
    void (async () => {
      setLoading(true);
      setProgress("시트 목록 조회중");
      try {
        const nextSheets = isAcgRuleImport
          ? await getNcpAcgExcelSheetNames(fileName)
          : await getNcpExcelSheetNames(fileName);
        if (cancelled) return;

        const sanitized = Array.isArray(nextSheets) ? nextSheets : [];
        setAvailableSheets(sanitized);

        const matchedSheets = filterSheetsByCandidates(sanitized, sheetCandidates);
        const matched = pickSheetNameByCandidates(matchedSheets, sheetCandidates);
        const fallback = matched || "";

        if (sanitized.length > 0 && matchedSheets.length === 0) {
          setImportError("선택한 엑셀 파일에 현재 서비스에 맞는 시트가 없습니다.");
        } else {
          setImportError("");
        }

        setSheetName((current) => {
          const currentNormalized = current ? normalizeSheetName(current) : "";
          const matchedCurrent = matchedSheets.find((name) => normalizeSheetName(name) === currentNormalized);

          if (current && matchedCurrent) {
            return matchedCurrent;
          }

          return fallback;
        });
      } catch (nextError) {
        if (cancelled) return;
        setImportError(nextError instanceof Error ? nextError.message : "시트 목록 조회에 실패했습니다.");
        console.error(nextError);
        setAvailableSheets([]);
      } finally {
        if (cancelled) return;
        setLoading(false);
        setProgress("");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fileName, isAcgRuleImport, open, sheetCandidates, preferredSheet]);

  const refreshSampleFiles = useCallback(async () => {
    try {
      const list = await getNcpSampleFiles();
      const nextFiles = Array.isArray(list) ? list : [];
      setSampleFiles(nextFiles);
      setSampleFileName((prev) => {
        if (prev && nextFiles.includes(prev)) {
          return prev;
        }
        return nextFiles.length > 0 ? pickPreferredFileByMode(nextFiles, mode, cdbEngine) : "";
      });
    } catch (nextError) {
      console.error(nextError);
      setSampleFiles([]);
      setSampleFileName("");
    }
  }, [cdbEngine, mode]);

  useEffect(() => {
    if (!open) return;
    void refreshFileList();
    void refreshSampleFiles();
  }, [open, refreshFileList, refreshSampleFiles]);

  useEffect(() => {
    if (!open) return;

    resetImportedSheetState();
    setFileName("");
    setPickedFileName("");
    setSampleFiles([]);
    setSampleFileName("");
    void refreshFileList();
    void refreshSampleFiles();
  }, [activeAccountId, open, refreshFileList, refreshSampleFiles, resetImportedSheetState]);

  // 모달이 닫히면(open=false) 상태를 1회 리셋한다.
  // ⚠️ 의존성은 반드시 [open]만 둔다. 이 안에서 setAvailableSheets([]) 등으로 바꾸는
  // 상태에서 파생되는 값(sheetOptions 등)을 의존성에 넣으면,
  // set → 파생값 새 참조 → effect 재실행 → set ... 무한 루프(Maximum update depth)가 된다.
  useEffect(() => {
    if (open) return;
    setFileName("");
    setSheetName("");
    setAvailableSheets([]);
    setRows([]);
    setSheetMetaColumns([]);
    setLoading(false);
    setUploading(false);
    setPickedFileName("");
    setSampleFiles([]);
    setSampleFileName("");
    setImportError("");
    setInlineNotice("");
    setProgress("");
    setProcessedCount(0);
    setRowStates({});
    setActiveFailureRowIndex(null);
    setIsEditMode(false);
    setEditDrafts({});
    setRowValidationErrors({});
    setEditModeBaseRows([]);
    setEditModeBaseRowStates({});
    setEditModeBaseRowValidationErrors({});
    setUseASpec(false);
    inFlightSheetRequestRef.current += 1;
    lastSheetDataRequestKey.current = "";
  }, [open]);

  // 모달이 열린 상태에서 파일/시트 선택을 동기화한다.
  useEffect(() => {
    if (!open) return;

    if (!fileName) {
      if (sheetName) {
        setSheetName("");
      }
      setRows([]);
      setSheetMetaColumns([]);
      setEditModeBaseRows([]);
      setEditModeBaseRowStates({});
      setEditModeBaseRowValidationErrors({});
      return;
    }

    const isSheetNameValid = isAcgRuleImport
      ? sheetName
        ? sheetOptions.some((item) => isSheetMatch(item, sheetName))
        : false
      : sheetOptions.some((item) => isSheetMatch(item, sheetName));

    if (!isSheetNameValid) {
      const nextSheet = pickSheetNameByCandidates(sheetOptions, sheetCandidates);
      if (nextSheet) {
        setSheetName(nextSheet);
      } else if (sheetName) {
        setSheetName("");
      }
    }
  }, [fileName, isAcgRuleImport, open, sheetCandidates, sheetName, sheetOptions]);

  useEffect(() => {
    if (!open || files.length === 0) return;

    if (!files.includes(fileName)) {
      resetImportedSheetState();
      setFileName(pickPreferredFileByMode(files, mode, cdbEngine));
    }
  }, [cdbEngine, fileName, files, mode, open, resetImportedSheetState]);

  useEffect(() => {
    if (!open || !sheetName || !fileName) return;
    const requestKey = `${fileName}|${sheetName}|${isAcgRuleImport ? "acg" : "ncp"}`;
    if (lastSheetDataRequestKey.current === requestKey) return;

    lastSheetDataRequestKey.current = requestKey;
    const requestId = ++inFlightSheetRequestRef.current;

    void (async () => {
      setLoading(true);
      setProgress("엑셀 데이터 조회중");
      setImportError("");
      setInlineNotice("");
      try {
        const nextRows = isAcgRuleImport
          ? await getNcpAcgSheetData(fileName, sheetName)
          : await getNcpSheetData(fileName, sheetName);
        if (requestId !== inFlightSheetRequestRef.current) return;
        setRows(Array.isArray(nextRows.rows) ? nextRows.rows : []);
        setSheetMetaColumns(Array.isArray(nextRows.columns) ? nextRows.columns : []);
        setIsEditMode(false);
        setEditDrafts({});
        setRowValidationErrors({});
        setEditModeBaseRows([]);
        setEditModeBaseRowStates({});
        setEditModeBaseRowValidationErrors({});
        if (!nextRows.rows || nextRows.rows.length === 0) {
          setImportError("엑셀 데이터가 없습니다. 시트명 또는 파일을 확인해 주세요.");
        }
      } catch (nextError) {
        if (requestId !== inFlightSheetRequestRef.current) return;
        setRows([]);
        setSheetMetaColumns([]);
        setIsEditMode(false);
        setEditDrafts({});
        setRowValidationErrors({});
        setEditModeBaseRows([]);
        setEditModeBaseRowStates({});
        setEditModeBaseRowValidationErrors({});
        setImportError(nextError instanceof Error ? nextError.message : "엑셀 행 조회에 실패했습니다.");
        console.error(nextError);
      } finally {
        if (requestId !== inFlightSheetRequestRef.current) return;
        setLoading(false);
        setProgress("");
      }
    })();
  }, [fileName, sheetName, open, isAcgRuleImport]);

  async function onUploadFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setPickedFileName(file.name);
    setImportError("");
    setInlineNotice("");
    try {
      if (isAcgRuleImport) {
        await uploadAcgExcelFile(file);
      } else {
        await uploadExcelFile(file);
      }
      const nextFiles = await refreshFileList();
      resetImportedSheetState();
      const uploaded = (Array.isArray(nextFiles) ? nextFiles : []).includes(file.name);
      if (!uploaded) {
        setImportError(`업로드 후 파일 목록에 '${file.name}'이(가) 없습니다. 목록 응답: ${JSON.stringify(nextFiles)}`);
        console.warn("업로드 후 목록에 파일이 없음", { fileName: file.name, nextFiles });
      }
      setFileName(file.name);
    } catch (nextError) {
      setImportError(nextError instanceof Error ? nextError.message : "엑셀 업로드 실패");
      console.error(nextError);
    } finally {
      setUploading(false);
    }
  }

  function onUploadInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setInlineNotice("ACG 업로드는 .xlsx 확장자만 지원합니다.");
      event.target.value = "";
      return;
    }

    onUploadFile(file);
    event.target.value = "";
  }

  async function onSubmit(importAction: "create" | "connect-server" = "create") {
    if (!canSubmitCreate) return;
    setLoading(true);
    setProgress("리소스 생성중");
    setImportError("");
    setInlineNotice("");
    setActiveFailureRowIndex(null);
    setProcessedCount(0);
    setRowStates((prev) => {
      const nextState: Record<number, ImportRowState> = {};
      for (const item of indexedPayloadRows) {
        nextState[item.rowIndex] = prev[item.rowIndex] ?? { status: "idle" };
        nextState[item.rowIndex].status = "idle";
      }
      return nextState;
    });

    const resultState: Record<number, ImportRowState> = {};
    for (const item of indexedPayloadRows) {
      resultState[item.rowIndex] = { status: "idle" };
    }
    let processed = 0;

    const processingUnits:
      | {
          payload: ImportPayload;
          rowIndexes: number[];
        }[]
      | {
          payload: AddNcpAcgRulePayload[];
          rowIndexes: number[];
        }[] = isAcgRuleImport
      ? [{
          payload: groupedAcgRulePayloadRows.map((group) => group.payload),
          rowIndexes: groupedAcgRulePayloadRows.flatMap((group) => group.sourceRows.map((item) => item.rowIndex)),
        }]
      : onSubmitUnits;

    for (let index = 0; index < processingUnits.length; index += 1) {
      const item = processingUnits[index];
      const rowIndexes = item.rowIndexes;
      try {
        const requestPayload =
          importAction === "connect-server"
            ? ({
                ...(item.payload as Record<string, unknown>),
                __importAction: "connect-server",
              } as ImportPayload)
            : (item.payload as ImportPayload);

        const result = await onCreate(mode, requestPayload);
        if (!isAcgRuleImport) {
          for (const rowIndex of rowIndexes) {
            resultState[rowIndex] = { status: "success" };
          }
          continue;
        }

        const resultsContainer = extractAcgRuleResultsContainer(result);

        if (!resultsContainer) {
          for (const rowIndex of rowIndexes) {
            resultState[rowIndex] = {
              status: "failed",
              reason: "ACG 규칙 일괄 결과를 해석할 수 없습니다.",
            };
          }
          continue;
        }

        const groupedResults = groupedAcgRulePayloadRows.reduce<Record<number, ImportRowState>>((next, group) => {
          const nextStates = resolveAcgRuleResult(resultsContainer, group);
          for (const [rowIndex, state] of Object.entries(nextStates)) {
            next[Number(rowIndex)] = state;
          }
          return next;
        }, {});

        for (const rowIndex of rowIndexes) {
          resultState[rowIndex] =
            groupedResults[rowIndex] ?? {
              status: "failed",
              reason: "요청 결과를 해석할 수 없습니다.",
            };
        }
      } catch (nextError) {
        if (isAcgRuleImport) {
          const resultsFromError = extractAcgRuleResultsContainerFromError(nextError);
          if (resultsFromError) {
            const groupedResults = groupedAcgRulePayloadRows.reduce<Record<number, ImportRowState>>((next, group) => {
              const nextStates = resolveAcgRuleResult(resultsFromError, group);
              for (const [rowIndex, state] of Object.entries(nextStates)) {
                next[Number(rowIndex)] = state;
              }
              return next;
            }, {});

            for (const rowIndex of rowIndexes) {
              resultState[rowIndex] =
                groupedResults[rowIndex] ?? {
                  status: "failed",
                  reason: "요청 결과를 해석할 수 없습니다.",
                };
            }
            continue;
          }
        }

        const apiErrorInfo = getApiErrorInfo(nextError);
        const reason = apiErrorInfo?.message || normalizeApiError(nextError) || "알 수 없는 오류가 발생했습니다.";
        const failureState = {
          status: apiErrorInfo?.isDuplicate || isDuplicateErrorMessage(reason) ? "duplicate" : "failed",
          reason,
        } as ImportRowState;
        for (const rowIndex of rowIndexes) {
          resultState[rowIndex] = failureState;
        }
        console.error(nextError);
      } finally {
        processed += rowIndexes.length;
        setProcessedCount(processed);
        setProgress(`리소스 생성중 (${processed}/${indexedPayloadRows.length})`);
      }

      setRowStates((prev) => {
        const nextRowStates = { ...prev };
        for (const rowIndex of rowIndexes) {
          nextRowStates[rowIndex] = resultState[rowIndex];
        }
        return nextRowStates;
      });
      if (isAcgRuleImport && index + 1 < processingUnits.length) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    const finalSuccessCount = Object.values(resultState).filter((item) => item.status === "success").length;
    const finalFailCount = Object.values(resultState).filter((item) => item.status === "failed").length;
    const finalDuplicateCount = Object.values(resultState).filter((item) => item.status === "duplicate").length;

    if (finalFailCount === 0 && finalDuplicateCount === 0) {
      setProgress(`완료: ${finalSuccessCount}건 생성`);
      setRowStates(resultState);
      setLoading(false);
      return;
    }

    const parts = [] as string[];
    if (finalSuccessCount > 0) parts.push(`성공 ${finalSuccessCount}건`);
    if (finalDuplicateCount > 0) parts.push(`중복 ${finalDuplicateCount}건`);
    if (finalFailCount > 0) parts.push(`실패 ${finalFailCount}건`);

    setProgress(`완료: ${parts.join(" / ")}`);
    setInlineNotice(`${parts.join(" / ")} - 상세는 행별로 확인하세요.`);
    setRowStates(resultState);
    setLoading(false);
  }

  function onPreviewRowClick(row: ImportPreviewRow) {
    if (row.__createStatus !== "failed" && row.__createStatus !== "duplicate") {
      setActiveFailureRowIndex(null);
      return;
    }
    setActiveFailureRowIndex((prev) => (prev === row.__rowIndex ? null : row.__rowIndex));
  }

  async function onRetryRow(row: ImportPreviewRow) {
    const payload = payloadIndex.get(row.__rowIndex);
    if (!payload || loading) return;

    setLoading(true);
    setImportError("");
    setInlineNotice("");
    setActiveFailureRowIndex(null);
    setRowStates((prev) => ({
      ...prev,
      [row.__rowIndex]: { status: "idle" },
    }));
    setProgress(`행 ${row.__rowNumber} 재시도 중`);

    try {
      const retryResult = await onCreate(mode, payload);

      if (mode === "acg-rule") {
        const resultsContainer = extractAcgRuleResultsContainer(retryResult);
        if (resultsContainer) {
          const sourcePayload = payload as AddNcpAcgRulePayload;
          const rowState = resolveAcgRuleResult(resultsContainer, {
            payload: sourcePayload,
            sourceRows: [
              {
                rowIndex: row.__rowIndex,
                rowNumber: row.__rowNumber,
                payload: sourcePayload,
                sourceRow: row as unknown as ExcelSheetRow,
              },
            ],
          })[row.__rowIndex];

          if (rowState) {
            setRowStates((prev) => ({
              ...prev,
              [row.__rowIndex]: rowState,
            }));
            setProgress(`완료: 행 ${row.__rowNumber} ${getStatusText(rowState.status)}`);
            return;
          }
        }
        setRowStates((prev) => ({
          ...prev,
          [row.__rowIndex]: {
            status: "failed",
            reason: "ACG 규칙 일괄 결과를 해석할 수 없습니다.",
          },
        }));
        setProgress(`완료: 행 ${row.__rowNumber} 생성 실패`);
        setInlineNotice(`행 ${row.__rowNumber} 생성 실패`);
        return;
      }

      setRowStates((prev) => ({
        ...prev,
        [row.__rowIndex]: { status: "success" },
      }));
      setProgress(`완료: 행 ${row.__rowNumber} 생성 성공`);
    } catch (nextError) {
      if (mode === "acg-rule") {
        const resultsFromError = extractAcgRuleResultsContainerFromError(nextError);
        if (resultsFromError) {
          const sourcePayload = payload as AddNcpAcgRulePayload;
          const rowState = resolveAcgRuleResult(resultsFromError, {
            payload: sourcePayload,
            sourceRows: [
              {
                rowIndex: row.__rowIndex,
                rowNumber: row.__rowNumber,
                payload: sourcePayload,
                sourceRow: row as unknown as ExcelSheetRow,
              },
            ],
          })[row.__rowIndex];

          if (rowState) {
            setRowStates((prev) => ({
              ...prev,
              [row.__rowIndex]: rowState,
            }));
            setProgress(`완료: 행 ${row.__rowNumber} ${getStatusText(rowState.status)}`);
            setLoading(false);
            return;
          }
        }
      }

      const apiErrorInfo = getApiErrorInfo(nextError);
      const reason = apiErrorInfo?.message || normalizeApiError(nextError) || "알 수 없는 오류가 발생했습니다.";
      setRowStates((prev) => ({
        ...prev,
        [row.__rowIndex]: {
          status: apiErrorInfo?.isDuplicate || isDuplicateErrorMessage(reason) ? "duplicate" : "failed",
          reason,
        },
      }));
      setProgress(`완료: 행 ${row.__rowNumber} 생성 실패`);
      setInlineNotice(`행 ${row.__rowNumber} 생성 실패`);
      console.error(nextError);
    } finally {
      setLoading(false);
    }
  }

  function onStartBulkEdit() {
    setEditModeBaseRows([...rows]);
    setEditModeBaseRowStates({ ...rowStates });
    setEditModeBaseRowValidationErrors({ ...rowValidationErrors });
    const nextDrafts = buildEditDraftsFromRows(rows);
    setEditDrafts(nextDrafts);
    setRowValidationErrors({});
    setImportError("");
    setInlineNotice("");
    setIsEditMode(true);
  }

  function onCancelBulkEdit() {
    setRows(editModeBaseRows);
    setRowStates({ ...editModeBaseRowStates });
    setRowValidationErrors({ ...editModeBaseRowValidationErrors });
    setIsEditMode(false);
    setEditDrafts({});
    setActiveFailureRowIndex(null);
    setInlineNotice("");
    setEditModeBaseRows([]);
    setEditModeBaseRowStates({});
    setEditModeBaseRowValidationErrors({});
  }

  function onSaveBulkEdit() {
    const nextErrors: Record<number, string[]> = {};
    const nextRows = rows.map((sourceRow, rowIndex) => {
      const draft = editDrafts[rowIndex] ?? {};
      const mergedRow = {
        ...(sourceRow as Record<string, unknown>),
        ...draft,
      } as ImportPreviewRow;

      const invalid = validateRowDraft(mergedRow, {});
      if (invalid.length > 0) {
        nextErrors[rowIndex] = invalid;
      }
      return mergedRow as ExcelSheetRow;
    });

    if (Object.keys(nextErrors).length > 0) {
      setRowValidationErrors(nextErrors);
      setInlineNotice("");
      return;
    }

    setRows(nextRows);
    setEditModeBaseRows([]);
    setEditModeBaseRowStates({});
    setEditModeBaseRowValidationErrors({});
    setEditDrafts({});
    setRowValidationErrors({});
    setIsEditMode(false);
    setInlineNotice("");
  }

  function onCloseModal() {
    onClose();
  }

  async function onDownloadSampleTemplate() {
    if (!sampleFileName || sampleDownloading) return;
    setSampleDownloading(true);
    setImportError("");
    setInlineNotice("");

    try {
      const { blob, filename } = await downloadNcpSampleFile(sampleFileName);
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (nextError) {
      setImportError(nextError instanceof Error ? nextError.message : "샘플 템플릿 다운로드 실패");
      console.error(nextError);
    } finally {
      setSampleDownloading(false);
    }
  }

  if (!open) return null;

  return (
    <div className={rootClassName}>
      <div className="network-import-modal__backdrop" onClick={onCloseModal} />
      <div className={sheetClassName}>
        <header className="network-import-modal__header">
          <div className="network-import-modal__title-wrap">
            <h3 className="network-import-modal__title">{title}</h3>
            {isNested ? <p className="network-import-modal__subtitle">{nestedSubtitle}</p> : null}
          </div>
          <button className="network-import-modal__close" type="button" onClick={onCloseModal} aria-label="close">
            ✕
          </button>
        </header>

        <div className="network-import-modal__content">
          <div className="network-import-modal__controls">
            <div className="network-import-modal__control-grid">
              <div className="network-import-modal__field">
                <span className="network-import-modal__label">엑셀 파일 업로드</span>
                <div className="network-import-modal__file-row">
                  <label
                    className={`network-import-modal__file-trigger${uploading ? " is-disabled" : ""}`}
                    aria-disabled={uploading}
                    onClick={(event) => {
                      if (uploading) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <span>{uploading ? "업로드 중..." : "파일 선택"}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx"
                      onChange={onUploadInputChange}
                      disabled={uploading}
                    />
                  </label>
                  <span className="network-import-modal__file-name">
                    {pickedFileName || fileName || "선택된 파일 없음"}
                  </span>
                </div>
              </div>

              <div className="network-import-modal__field">
                <span className="network-import-modal__label">샘플 템플릿</span>
                <div className="network-import-modal__file-row">
                  <CustomSelect
                    size="md"
                    className="network-import-modal__select"
                    ariaLabel="샘플 템플릿 선택"
                    value={sampleFileName}
                    onChange={setSampleFileName}
                    disabled={sampleFiles.length === 0}
                    options={
                      sampleFiles.length === 0
                        ? [{ value: "", label: "샘플 파일 없음", disabled: true }]
                        : sampleFiles.map((item) => ({ value: item, label: item }))
                    }
                  />
                  <button
                    type="button"
                    className="network-import-modal__ghost-btn"
                    onClick={() => void onDownloadSampleTemplate()}
                    disabled={!sampleFileName || sampleDownloading || sampleFiles.length === 0}
                    title={sampleFileName || "샘플 파일 선택"}
                  >
                    {sampleDownloading ? "다운로드 중..." : "다운로드"}
                  </button>
                </div>
              </div>
            </div>

            <div className="network-import-modal__control-grid network-import-modal__control-grid--two">
              <div className="network-import-modal__field">
                <span className="network-import-modal__label">저장 파일</span>
                <CustomSelect
                  size="md"
                  className="network-import-modal__select"
                  ariaLabel="저장 파일 선택"
                  value={fileName}
                  onChange={(value) => {
                    resetImportedSheetState();
                    setFileName(value);
                  }}
                  options={[{ value: "", label: "선택" }, ...files.map((item) => ({ value: item, label: item }))]}
                />
              </div>

              <div className="network-import-modal__field">
                <span className="network-import-modal__label">시트</span>
                <CustomSelect
                  size="md"
                  className="network-import-modal__select"
                  ariaLabel="시트 선택"
                  value={sheetName}
                  onChange={setSheetName}
                  disabled={!sheetOptions.length}
                  options={
                    sheetOptions.length === 0
                      ? [{ value: "", label: "선택", disabled: true }]
                      : [{ value: "", label: "선택" }, ...sheetOptions.map((item) => ({ value: item, label: item }))]
                  }
                />
              </div>
            </div>

              {mode === "server" || mode === "nks" ? (
                <div className="network-import-modal__field network-import-modal__field--spec-option">
                  <span className="network-import-modal__label">서버 스펙 옵션</span>
                  <label className="network-import-modal__check-row">
                    <input
                    type="checkbox"
                    checked={useASpec}
                    onChange={(event) => setUseASpec(event.target.checked)}
                  />
                  <span>AMD 스펙 사용</span>
                </label>
              </div>
            ) : null}
          </div>

          <div className="network-import-modal__actions">
            <p className="network-import-modal__hint">
              {rows.length > 0 ? `${validationSummary} • ` : ""}
              파일 선택 후 데이터가 표로 표시됩니다. 시트 헤더가 다를 경우{" "}
              샘플 템플릿은 위의 버튼에서 바로 내려받아 컬럼명을 맞춰 주세요.
            </p>
          </div>

          {inlineNotice ? (
            <p className="network-import-modal__hint network-import-modal__hint--strong">
              {inlineNotice}
            </p>
          ) : null}

          {schemaErrorText ? (
            <div className="network-import-modal__message-box network-import-modal__message-box--warning">
              <p className="network-import-modal__hint network-import-modal__hint--strong">파일 형식 확인 필요</p>
              <p className="network-import-modal__hint">{schemaNotice?.message ?? schemaErrorText}</p>
            </div>
          ) : null}
          {Object.keys(rowValidationErrors).length > 0 ? (
            <div className="network-import-modal__error-list-wrap">
              <p className="network-import-modal__hint network-import-modal__hint--strong">
                입력값 유효성 검사 실패
              </p>
              <ul className="network-import-modal__error-list">
                {Object.entries(rowValidationErrors).flatMap(([rowIndex, messages]) => {
                  const rowNo = Number(rowIndex) + 1;
                  return messages.map((message) => <li key={`${rowIndex}-${message}`}>{`행 ${rowNo}: ${message}`}</li>);
                })}
              </ul>
            </div>
          ) : null}

          {(uploading || loading) && (
            <div className="network-import-modal__progress-wrap">
              <p className="network-import-modal__hint">
                {progress}
                {loading ? ` (현재 생성: ${processedCount}, 진행: ${processedCount}/${totalToProcess})` : ""}
              </p>
              {loading ? (
                <div className="network-import-modal__progress" role="progressbar" aria-valuemin={0} aria-valuemax={totalToProcess} aria-valuenow={processedCount}>
                  <div className="network-import-modal__progress-bar">
                    <div className="network-import-modal__progress-value" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              ) : null}
            </div>
          )}
          {importNotice ? (
            importNotice.tone === "warning" ? (
              <div className="network-import-modal__message-box network-import-modal__message-box--warning">
                <p className="network-import-modal__hint network-import-modal__hint--strong">파일 확인 필요</p>
                <p className="network-import-modal__hint">{importNotice.message}</p>
              </div>
            ) : importNotice.tone === "error" ? (
              <div className="network-import-modal__message-box network-import-modal__message-box--error">
                <p className="network-import-modal__hint network-import-modal__hint--strong">불러오기 실패</p>
                <p className="network-import-modal__hint">{importNotice.message}</p>
              </div>
            ) : (
              <p className="network-import-modal__hint">{importNotice.message}</p>
            )
          ) : null}

          <div className="network-import-modal__preview">
            <div className="network-import-modal__preview-head">
              <div className="network-import-modal__preview-head-left">
	            {!isEditMode ? (
	              <>
	                <button
	                  type="button"
	                  className="network-import-modal__primary-btn network-import-modal__primary-btn--compact"
                  onClick={() => void onSubmit("create")}
                  disabled={!canSubmitCreate}
                >
	                  {loading ? "생성중..." : `Create Resource (${payloadRows.length})`}
	                </button>
                  {mode === "storage" ? (
                    <button
                      type="button"
                      className="network-import-modal__ghost-btn"
                      onClick={() => void onSubmit("connect-server")}
                      disabled={!canSubmitCreate}
                    >
                      {loading ? "연결중..." : `Connect Server (${payloadRows.length})`}
                    </button>
                  ) : null}
	              </>
	            ) : null}
	            </div>
              <div className="network-import-modal__preview-actions">
                {!isEditMode ? (
                  <button
                    type="button"
                    className="network-import-modal__ghost-btn"
                    onClick={onStartBulkEdit}
                    disabled={rows.length === 0 || loading || uploading}
                  >
                    edit
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="network-import-modal__ghost-btn"
                      onClick={onAddEditRow}
                      disabled={loading || uploading}
                    >
                      행 추가
                    </button>
                    <button
                      type="button"
                      className="network-import-modal__ghost-btn"
                      onClick={onCancelBulkEdit}
                      disabled={loading || uploading}
                    >
                      편집 취소
                    </button>
                    <button
                      type="button"
                      className="network-import-modal__primary-btn"
                      onClick={onSaveBulkEdit}
                      disabled={loading || uploading}
                    >
                      저장
                    </button>
                  </>
                )}
              </div>
            </div>

            {!schemaErrorText ? (
              <>
                <div className="network-import-modal__table-wrap network-import-modal__table-wrap--selection-mode">
                <DataTable<ImportPreviewRow>
                  rows={tableRows}
                  rowKey={(r: ImportPreviewRow, idx: number) => `${r.__rowIndex}-${idx}`}
                  columns={tableColumns}
                  tableLayout="fixed"
                  density="compact"
                  emptyText={loading ? "데이터 조회중..." : importNotice?.emptyText ?? "엑셀 데이터가 비어있습니다."}
                  hideCellTooltips={false}
                  onRowClick={onPreviewRowClick}
                    rowClassName={(row) =>
                      `network-import-modal__row-${row.__createStatus}${
                        rowValidationErrors[row.__rowIndex]?.length ? " network-import-modal__row-validation-error" : ""
                      }`
                    }
                    expandedRow={(row) =>
                      (row.__createStatus === "failed" || row.__createStatus === "duplicate") &&
                      row.__rowIndex === activeFailureRowIndex ? (
                        <div
                          className={`network-import-modal__failure-popover ${
                            row.__createStatus === "duplicate" ? "network-import-modal__failure-popover--duplicate" : ""
                          }`}
                          role="tooltip"
                          aria-live="polite"
                        >
                          <div className="network-import-modal__failure-popover-title">
                            {row.__createStatus === "duplicate" ? "중복 상세" : "실패 상세"} (행 {row.__rowNumber})
                            <button
                              type="button"
                              className="network-import-modal__failure-popover-close"
                              onClick={(event) => {
                                event.stopPropagation();
                                setActiveFailureRowIndex(null);
                              }}
                              aria-label="실패 상세 닫기"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="network-import-modal__failure-popover-body">
                            {row.__createFailureMessage || "실패 사유가 없습니다."}
                          </div>
                          <div className="network-import-modal__failure-popover-actions">
                            <button
                              type="button"
                              className="network-import-modal__retry-btn"
                              onClick={(event) => {
                                event.stopPropagation();
                                void onRetryRow(row);
                              }}
                              disabled={loading || row.__createStatus === "duplicate"}
                            >
                              {row.__createStatus === "duplicate" ? "중복값" : "실패 행 재시도"}
                            </button>
                          </div>
                        </div>
                      ) : null
                    }
                  />
                </div>
                <p className="network-import-modal__hint network-import-modal__row-count">{tableRows.length} row(s)</p>
              </>
            ) : null}
          </div>

          <div className="network-import-modal__footer">
            <button type="button" className="network-import-modal__close-btn" onClick={onCloseModal}>
              닫기
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
