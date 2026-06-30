import { ApiError } from "../../shared/api/client";
import type { Column } from "../../shared/components/table/DataTable";
import { extractErrorMessageAndCode } from "../../shared/lib/error";
import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import {
  CDB_ENGINE_LABELS,
  type AnyResourceRow,
  type PopupPair,
  type SearchScope,
} from "./accountResourcesTypes";

import { RESOURCE_MODE_CONFIG } from "../../shared/constants/resourceConfig";

export function getResourceModeLabel(mode: ResourceMode, cdbEngine: CdbEngine = "mysql") {
  if (mode === "cdb") return CDB_ENGINE_LABELS[cdbEngine];
  return RESOURCE_MODE_CONFIG[mode].label;
}

export function createModeLabel(mode: ResourceMode, cdbEngine: CdbEngine = "mysql") {
  return getResourceModeLabel(mode, cdbEngine);
}

export function sanitizeSearchScope(value: unknown): SearchScope {
  if (typeof value === "string" && value.trim().length > 0) return value;
  return "all";
}

export function statusText(status?: unknown): string {
  if (status === null || status === undefined) return "-";
  if (typeof status === "string" || typeof status === "number" || typeof status === "boolean") {
    return String(status);
  }
  if (Array.isArray(status)) {
    const first: string | undefined = status
      .map((item: unknown): string => statusText(item))
      .find((item) => item !== "-");
    return first ?? "-";
  }
  if (typeof status === "object") {
    const statusRecord = status as Record<string, unknown>;
    const candidates: unknown[] = [
      statusRecord.codeName,
      statusRecord.codeNameKo,
      statusRecord.code,
      statusRecord.name,
      statusRecord.status,
      statusRecord.state,
      statusRecord.statusName,
      statusRecord.codeNameEn,
      statusRecord.kr,
      statusRecord.en,
      statusRecord.value,
      statusRecord.message,
    ];
    for (const candidate of candidates) {
      const text: string = statusText(candidate);
      if (text !== "-") return text;
    }

    const nestedCandidates: unknown[] = [statusRecord.data, statusRecord.result, statusRecord.detail, statusRecord.meta, statusRecord.info];
    for (const candidate of nestedCandidates) {
      if (candidate === undefined || candidate === null) continue;
      const text: string = statusText(candidate);
      if (text !== "-") return text;
    }
  }
  return String(status);
}

export type StatusBucket = "running" | "pending" | "error" | "stopped" | "other";

/**
 * Bucket a free-form status string (Korean or English, from many vendor codes)
 * into the rollup's operational states. Delegates to getStatusKind — the same
 * classifier the resource-table status cells use (see statusColumn) — so the
 * rollup counts and colors always agree with the rows below them. getStatusKind's
 * "unknown" maps to "other" (untracked / no per-item status, e.g. "-").
 */
export function classifyStatus(text: string): StatusBucket {
  const kind = getStatusKind(text);
  return kind === "unknown" ? "other" : kind;
}

export type StatusRollupCounts = {
  total: number;
  running: number;
  pending: number;
  error: number;
  stopped: number;
  other: number; // rows with an unrecognized / untracked status
  tracked: number; // running + pending + error + stopped (non-"other")
};

/** Aggregate a row set's status field into rollup counts. */
export function aggregateStatusCounts(
  rows: ReadonlyArray<Record<string, unknown>>,
): StatusRollupCounts {
  const counts: StatusRollupCounts = { total: rows.length, running: 0, pending: 0, error: 0, stopped: 0, other: 0, tracked: 0 };
  for (const row of rows) {
    const raw = row.status ?? row.statusLabel ?? row.statusName ?? row.state;
    const bucket = classifyStatus(statusText(raw));
    if (bucket === "other") {
      counts.other += 1;
      continue;
    }
    counts[bucket] += 1;
    counts.tracked += 1;
  }
  return counts;
}

export function resolvePermissionErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "";
  const normalizedErrorMessage = (() => {
    if (!error.body) return "";
    const { code, message } = extractErrorMessageAndCode(error.body);

    const status400Plus = (message || code || "").toLowerCase();
    if (status400Plus.includes("403") || status400Plus.includes("forbidden") || status400Plus.includes("인증") || status400Plus.includes("authorization") || status400Plus.includes("권한")) {
      return "권한이 없습니다. 해당 계정으로는 이 리소스를 조회할 수 없습니다.";
    }

    if (code === "ACCOUNT_MISMATCH" || code === "FORBIDDEN_ACCOUNT") {
      return `요청한 계정과 API 세션이 일치하지 않습니다. 계정 재선택 후 다시 시도해 주세요.`;
    }
    if (
      code === "AUTH_REQUIRED" ||
      code === "AUTHENTICATION_REQUIRED" ||
      code === "MISSING_SESSION_ACCOUNT_ID" ||
      code === "MISSING_ACCOUNT_ID" ||
      code === "INVALID_ACCOUNT_ID"
    ) {
      return `${message || "인증/세션 정보가 유효하지 않습니다. 다시 로그인해 주세요."}`;
    }

    if (code && code !== "OK") {
      const candidate = (message || "").toLowerCase();
      if (candidate.includes("authentication failed") || candidate.includes("subaccount")) {
        return "권한이 없습니다. 해당 계정으로는 이 리소스를 조회할 수 없습니다.";
      }
    }

    return "";
  })();

  if (normalizedErrorMessage) {
    return normalizedErrorMessage;
  }

  if (error.status === 403) {
    return "권한이 없습니다. 해당 계정으로는 이 리소스를 조회할 수 없습니다.";
  }
  if (error.status === 401) {
    return "인증이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.";
  }
  if (error.status === 404) {
    return "요청한 API를 찾을 수 없습니다. 권한 또는 경로 설정을 확인해 주세요.";
  }
  return "";
}

export function normalizeObjectStorageErrorMessage(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes("bucketalreadyexists") || normalized.includes("already exists")) {
    return "이미 사용 중인 버킷명입니다. 다른 이름으로 다시 시도해 주세요.";
  }

  if (normalized.includes("bucket name is not available") || normalized.includes("not available")) {
    return "해당 버킷명은 이미 사용 중입니다. 다른 이름을 입력해 주세요.";
  }

  if (normalized.includes("invalid") && normalized.includes("bucket")) {
    return "버킷명이 올바르지 않습니다. 소문자/숫자/하이픈 3~63자로 입력해 주세요.";
  }

  return "Object Storage 생성에 실패했습니다.";
}

export function formatBooleanText(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (typeof value === "boolean") return value ? "Y" : "N";
  if (typeof value === "number") return value > 0 ? "Y" : "N";
  const text = String(value).trim().toLowerCase();
  if (!text) return "-";
  if (text === "true" || text === "1" || text === "y" || text === "yes" || text === "on") return "Y";
  if (text === "false" || text === "0" || text === "n" || text === "no" || text === "off") return "N";
  if (text === "y" || text === "n" || text === "true" || text === "false") return text.toUpperCase();
  if (text === "예" || text === "아니오") return text === "예" ? "Y" : "N";
  return text;
}

export function toText(value: unknown, fallback = "-") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value);
}

export function toGbText(value: unknown, fallback = "-") {
  if (value === undefined || value === null || value === "") return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return toText(value, fallback);

  const bytesPerGb = 1024 * 1024 * 1024;
  const gb = num >= bytesPerGb ? num / bytesPerGb : num;
  const rounded = gb >= 100 ? Math.round(gb) : Math.round(gb * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function asStorageValue(value: unknown, fallback = "-") {
  if (value === undefined || value === null || value === "") return fallback;
  const str = toText(value, "").trim();
  if (!str) return fallback;
  if (Number.isFinite(Number(str))) {
    return toGbText(str);
  }
  return str;
}

export function isText(value: unknown): value is string | number | boolean | bigint | null {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" || typeof value === "bigint" || value === null;
}

export function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isText).map((entry) => toText(entry, ""));
}

export function collectSearchValues(value: unknown): string[] {
  if (value === null || value === undefined || value === "") return [];
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return [String(value).toLowerCase()];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectSearchValues(entry));
  }
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap((entry) => collectSearchValues(entry));
  }
  return [];
}

export function rowMatchesSearch(row: AnyResourceRow, scope: SearchScope, mode: ResourceMode, query: string) {
  if (scope === "all") {
    return collectSearchValues(row).some((token) => token.includes(query));
  }

  const exactTokens = getSearchTargets(row, scope, mode).flatMap((item) => collectSearchValues(item));
  if (exactTokens.length > 0) {
    return exactTokens.some((token) => token.includes(query));
  }

  const genericTokens = collectSearchValues((row as Record<string, unknown>)[scope]);
  if (genericTokens.length > 0) {
    return genericTokens.some((token) => token.includes(query));
  }

  const tokens = getSearchTargets(row, "all", mode).flatMap((item) => collectSearchValues(item));
  return tokens.some((token) => token.includes(query));
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

export function asRecordArray(value: unknown): Array<{ paramName?: unknown; paramValue?: unknown }> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { paramName?: unknown; paramValue?: unknown } => item !== null && typeof item === "object",
  );
}

export function normalizeRegionCode(value?: string) {
  if (!value) return "KR";
  if (value === "공공") return "KR";
  if (value === "민간") return "KRS";
  if (value === "KR" || value === "KRS") return value;
  const match = value.match(/^([A-Za-z]{2})-\d+$/);
  return match ? match[1].toUpperCase() : value.toUpperCase();
}

export function getResourceCategoryLabel(mode: ResourceMode) {
  if (mode === "vpc" || mode === "subnet" || mode === "nacl" || mode === "natgw") return "NETWORK";
  if (mode === "server" || mode === "acg" || mode === "public-ip") return "COMPUTE";
  if (mode === "storage" || mode === "nas" || mode === "object-storage") return "STORAGE";
  if (mode === "load-balancer" || mode === "target-group") return "LOAD BALANCER";
  if (mode === "cdb") return "CDB";
  if (mode === "nks") return "NKS";
  if (mode === "cloud-insight" || mode === "cm" || mode === "subaccount") return "MANAGEMENT";
  return "NETWORK";
}

export function readAsText(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined;
}

export function isLikelyConnectedFlag(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  const text = readAsText(value)?.toLowerCase();
  if (!text) return undefined;
  if (text === "true" || text === "y" || text === "yes" || text === "1" || text === "connected" || text.includes("연결")) {
    return true;
  }
  if (text === "false" || text === "n" || text === "no" || text === "0" || text === "not connected" || text.includes("미연결")) {
    return false;
  }
  return undefined;
}

export function hasRouteConnectionInRecord(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const record = raw as Record<string, unknown>;
  const natGatewayNo = readAsText(record.natGatewayInstanceNo) ?? readAsText(record.natGatewayNo);
  const natGatewayName = readAsText(record.natGatewayName) ?? readAsText(record.name) ?? readAsText(record.instanceName);

  const directKeys = [
    "routeConnected",
    "isRouteConnected",
    "routeAttached",
    "isRouteAttached",
    "routeAttach",
    "routeTableConnected",
    "isRouteTableConnected",
    "routeTableAttached",
    "isRouteTableAttached",
  ];
  for (const key of directKeys) {
    const parsed = isLikelyConnectedFlag(record[key]);
    if (typeof parsed === "boolean") return parsed;
  }

  const hasRouteTableValue = (value: unknown, includesDisconnected = false): boolean => {
    const text = readAsText(value);
    if (!text || text === "-" || text.toLowerCase() === "null" || text.toLowerCase() === "none" || text === "미연결") {
      return false;
    }
    if (!includesDisconnected && text.toLowerCase().includes("미연결")) return false;
    return true;
  };

  const getTargetTypeCode = (value: unknown): string | undefined => {
    if (!value || typeof value !== "object") return undefined;
    const targetType = value as Record<string, unknown>;
    const code = readAsText(targetType.code) || readAsText(targetType.codeName) || readAsText(targetType.codeNameKo);
    return code ? code.toLowerCase() : undefined;
  };

  const targetNo = readAsText(record.targetNo);
  const targetName = readAsText(record.targetName) ?? readAsText(record.target);
  if (
    (targetTypeForRecord(record) === "natgw" && hasRouteTableValue(targetNo, false)) ||
    (natGatewayNo && targetNo === natGatewayNo) ||
    (natGatewayName && targetName && targetName === natGatewayName)
  ) {
    return true;
  }

  for (const [key, value] of Object.entries(record)) {
    const textKey = key.toLowerCase();
    const parsed = isLikelyConnectedFlag(value);
    if (typeof parsed === "boolean") return parsed;

    if (typeof value === "string" || typeof value === "number") {
      if (textKey.includes("route") && hasRouteTableValue(value)) return true;
      continue;
    }

    if (Array.isArray(value) && textKey.includes("route")) {
      for (const item of value) {
        if (!item || typeof item !== "object") continue;
        const itemRecord = item as Record<string, unknown>;
        const itemTargetType = getTargetTypeCode(itemRecord.targetType) || readAsText(itemRecord.targetTypeCode);
        const itemTargetNo = readAsText(itemRecord.targetNo);
        const itemTargetName = readAsText(itemRecord.targetName) ?? readAsText(itemRecord.natGatewayName);
        const destination = readAsText(itemRecord.destinationCidrBlock) || readAsText(itemRecord.destination);
        if (
          itemTargetType === "natgw" ||
          itemTargetType === "nat gateway" ||
          (natGatewayNo && itemTargetNo === natGatewayNo) ||
          (natGatewayName && itemTargetName && itemTargetName === natGatewayName) ||
          (destination && destination === "0.0.0.0/0")
        ) {
          return true;
        }
      }
      continue;
    }

    if (textKey.includes("route") && typeof value === "object" && value !== null) {
      const nested = value as Record<string, unknown>;
      const nestedTargetType = getTargetTypeCode(nested.targetType);
      if (nestedTargetType === "natgw" || nestedTargetType === "nat gateway") return true;
    }
  }

  const routeValue =
    readAsText(record.routeTableNo) ??
    readAsText(record.routeTableId) ??
    readAsText(record.routeTableNoList) ??
    readAsText(record.routeTableIdList) ??
    readAsText(record.routeTableName) ??
    readAsText(record.routeTable);
  if (routeValue && hasRouteTableValue(routeValue)) return true;

  const routeList =
    record.routeList ??
    record.routeTableList ??
    record.routes ??
    record.routeTableInfoList ??
    record.routeInfo;
  if (Array.isArray(routeList) && routeList.length > 0) return true;
  return false;
}

function targetTypeForRecord(record: Record<string, unknown>): string | undefined {
  const targetType = readAsText(record.targetType) || readAsText(record.targetTypeCode);
  if (targetType) return targetType.toLowerCase();

  const targetTypeObj = record.targetType as unknown;
  const nestedCode = getTargetTypeCodeForObj(targetTypeObj);
  return nestedCode;
}

function getTargetTypeCodeForObj(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const obj = value as Record<string, unknown>;
  const direct = readAsText(obj.code) || readAsText(obj.codeName) || readAsText(obj.codeNameKo);
  return direct ? direct.toLowerCase() : undefined;
}

export function firstServerValue(servers: unknown[] | undefined, key: string) {
  if (!servers || !servers.length) return "-";
  const target = servers[0];
  if (!target || typeof target !== "object") return "-";
  return toText((target as Record<string, unknown>)[key]);
}

export function formatDateTime(value: unknown): string {
  if (!value) return "-";
  const raw = String(value).trim();
  if (!raw) return "-";

  const normalized = raw.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return raw;

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function tooltipColumn<K extends keyof AnyResourceRow>(
  key: K,
  header: string,
  sortable = true,
  align?: "left" | "center" | "right",
): Column<AnyResourceRow> {
  return {
    key,
    header,
    sortable,
    align,
    ellipsis: true,
    tooltip: (row) => toText(row[key]),
  };
}

export type StatusKind = "running" | "stopped" | "pending" | "error" | "unknown";

export function normalizeStatusText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9가-힣]/g, "")
    .trim();
}

export function getStatusKind(value: unknown): StatusKind {
  const text = normalizeStatusText(value);

  if (!text) return "unknown";

  if (
    text.includes("detached") ||
    text.includes("detachedstatus") ||
    text.includes("분리") ||
    text.includes("미연결") ||
    text.includes("연결안됨") ||
    text.includes("unattached") ||
    text.includes("해제")
  ) {
    return "stopped";
  }

  if (
    text.includes("attached") ||
    text.includes("연결됨") ||
    text.includes("mount") ||
    text.includes("attachedstatus")
  ) {
    return "running";
  }

  if (
    text.includes("notrun") ||
    text.includes("notrunning") ||
    text.includes("운영중아님") ||
    text.includes("정지") ||
    text.includes("중지") ||
    text.includes("중단") ||
    text.includes("중지됨") ||
    text.includes("비활성") ||
    text.includes("휴지") ||
    text.includes("stop") ||
    text.includes("stopped") ||
    text.includes("pause") ||
    text.includes("down") ||
    text.includes("halt") ||
    text.includes("suspend") ||
    text.includes("terminated") ||
    text.includes("off") ||
    text.includes("disabled") ||
    text.includes("inactive") ||
    text.includes("offline")
  ) {
    return "stopped";
  }

  if (
    text.includes("creating") ||
    text.includes("pending") ||
    text.includes("provision") ||
    text.includes("init") ||
    text.includes("config") ||
    text.includes("scheduling") ||
    text.includes("provisioning")
  ) {
    return "pending";
  }

  if (
    text.includes("fail") ||
    text.includes("error") ||
    text.includes("alert") ||
    text.includes("delete") ||
    text.includes("failed") ||
    text.includes("fault")
  ) {
    return "error";
  }

  if (
    text === "run" ||
    text.includes("run상태") ||
    text.includes("runningstatus") ||
    text.includes("run_") ||
    text.includes("running") ||
    text.includes("runn") ||
    text.includes("활성") ||
    text.includes("가동") ||
    text.includes("active") ||
    text.includes("normal") ||
    text.includes("online") ||
    text.includes("inservice") ||
    text.includes("available") ||
    text === "up" ||
    text.includes("운영중") ||
    text.includes("정상")
  ) {
    return "running";
  }

  return "unknown";
}

export function statusColumn<K extends keyof AnyResourceRow>(key: K, header = "상태"): Column<AnyResourceRow> {
  return {
    ...tooltipColumn(key, header, true),
    ellipsis: false,
    render: (row) => {
      const value = toText(row[key]);
      const kind = getStatusKind(value);
      return (
        <span className={`resource-status resource-status--${kind}`}>
          <span className="resource-status__dot" aria-hidden />
          <span>{value}</span>
        </span>
      );
    },
  };
}

export function getSearchTargets(row: AnyResourceRow, scope: SearchScope, mode: ResourceMode) {
  if (scope === "name") return [row.name];
  if (scope === "ip") return [row.publicIp, (row as Record<string, unknown>).ip, row.privateIp, row.instanceNo];
  if (scope === "region") {
    const regionLike = mode === "vpc" ? row.region : row.zone;
    return [regionLike, row.vpcName, row.cidr, row.subnet, row.zone];
  }
  if (scope === "status") {
    return [row.status, row.statusLabel];
  }
  if (mode === "load-balancer") {
    return [row.vpcName, row.type, row.network, row.throughput, row.listenerNos, row.ip, row.memo];
  }
  if (mode === "target-group") {
    return [row.vpcName, row.targetType, row.protocol, row.port, row.healthProtocol, row.healthPort, row.method, row.targets];
  }
  if (mode === "cloud-insight") {
    return [row.resourceType, row.serverName, row.cpuMax, row.memoryMax, row.diskMax, row.cpuMaxTimeKst, row.memoryMaxTimeKst];
  }
  if (mode === "acg-rule") {
    return [row.protocol, row.source, row.port, row.description, row.direction];
  }
  return [];
}

export function ResourceInfoPopup({
  title,
  pairs,
  x,
  y,
  onClose,
}: {
  title: string;
  pairs: PopupPair[];
  x: number;
  y: number;
  onClose: () => void;
}) {
  return (
    <>
      <div className="account-resource-page__lb-popup-backdrop" onClick={onClose} />
      <section className="account-resource-page__lb-popup" role="dialog" aria-modal="true" style={{ left: `${x}px`, top: `${y}px` }}>
        <header className="account-resource-page__lb-popup__header">
          <p className="account-resource-page__lb-popup__title">{title}</p>
          <button type="button" className="account-resource-page__lb-popup-close" onClick={onClose} aria-label="팝업 닫기">
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </header>
        <div className="account-resource-page__lb-popup__body">
          <div className="account-resource-page__lb-popup__pair-list">
            {pairs.length > 0 ? (
              pairs.map((pair, index) => (
                <div
                  key={`${pair.label}-${index}`}
                  className={`account-resource-page__lb-popup__pair${pair.nowrap ? " account-resource-page__lb-popup__pair--nowrap" : ""}`}
                >
                  <span className="account-resource-page__lb-popup__label">{pair.label}</span>
                  <span className={`account-resource-page__lb-popup__value ${pair.nowrap ? "account-resource-page__lb-popup__value--nowrap" : ""}`}>
                    {pair.value}
                  </span>
                </div>
              ))
            ) : (
              <div className="account-resource-page__lb-popup__pair account-resource-page__lb-popup__empty">-</div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
