import type { KtcZoneCode, NcpZoneCode } from "./types";
type LocalAccountProvider = "NCP" | "KT Cloud";
export type AccountStatus = "active" | "pending";

export type LocalAccountRecord = {
  id: string;
  provider: LocalAccountProvider;
  alias: string;
  accountId: string;
  region: string;
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
  status?: AccountStatus;
  createdAt: string;
};

export type ConnectAccountPayload = {
  provider: "naver" | "kt";
  alias: string;
  accessKeyId: string;
  secretAccessKey: string;
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
};

const STORAGE_KEY = "mc_relaunch_accounts_v1";
const ACTIVE_ACCOUNT_ID_KEY = "mc_relaunch_active_account_id_v1";
const ACTIVE_ACCOUNT_CONTEXT_KEY = "mc_relaunch_active_account_context_v1";
// 활성 계정이 바뀔 때 같은 탭의 구독자(useActiveAccount)에게 알리는 이벤트.
// storage 이벤트는 같은 탭에서는 발생하지 않으므로 별도 커스텀 이벤트가 필요하다.
export const ACTIVE_ACCOUNT_EVENT = "mc:active-account-changed";
const LEGACY_SAMPLE_ACCOUNT_IDS = new Set(["default-ncp"]);
const LEGACY_SAMPLE_ACCOUNT_ALIASES = new Set(["KR-Finance-DB"]);

function normalizeAccountStatus(raw: unknown): AccountStatus {
  if (raw === "active" || raw === "pending") {
    return raw;
  }
  if (raw === "Active") return "active";
  return "pending";
}

function parseStorage(raw: string): LocalAccountRecord[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LocalAccountRecord => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Partial<LocalAccountRecord>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.provider === "string" &&
        typeof candidate.alias === "string" &&
        typeof candidate.accountId === "string" &&
        typeof candidate.region === "string" &&
        (candidate.ncpType === undefined || typeof candidate.ncpType === "string") &&
        (candidate.ktcZone === undefined || typeof candidate.ktcZone === "string") &&
        (candidate.status === undefined || candidate.status === "active" || candidate.status === "pending") &&
        typeof candidate.createdAt === "string"
      );
    });
  } catch (_error) {
    return [];
  }
}

function rotateStorage(records: LocalAccountRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function loadAccounts(): LocalAccountRecord[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  return parseStorage(raw);
}

export function notifyActiveAccountChanged() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(ACTIVE_ACCOUNT_EVENT));
}

export function setActiveAccountId(accountId: string | null) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }

  if (!accountId) {
    sessionStorage.removeItem(ACTIVE_ACCOUNT_ID_KEY);
    sessionStorage.removeItem(ACTIVE_ACCOUNT_CONTEXT_KEY);
    notifyActiveAccountChanged();
    return;
  }
  sessionStorage.setItem(ACTIVE_ACCOUNT_ID_KEY, accountId);
  notifyActiveAccountChanged();
}

export function getActiveAccountId(): string | null {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  return sessionStorage.getItem(ACTIVE_ACCOUNT_ID_KEY);
}

export function requireActiveAccountId(message = "활성 계정을 먼저 선택해 주세요."): string {
  const accountId = getActiveAccountId();
  if (!accountId) {
    throw new Error(message);
  }
  return accountId;
}

export function getActiveAccountFromStorage(): LocalAccountRecord | null {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  const accountId = getActiveAccountId();
  if (!accountId) return null;

  const records = loadAccounts();
  const exactMatch = records.find((record) => record.id === accountId);
  if (exactMatch) return exactMatch;

  const rawContext = sessionStorage.getItem(ACTIVE_ACCOUNT_CONTEXT_KEY);
  if (!rawContext) return null;

  try {
    const context = JSON.parse(rawContext) as {
      id?: unknown;
      alias?: unknown;
      region?: unknown;
      accountId?: unknown;
      provider?: unknown;
    };
    if (
      typeof context.id === "string" &&
      typeof context.alias === "string" &&
      typeof context.region === "string" &&
      typeof context.accountId === "string" &&
      (context.provider === "NCP" || context.provider === "KT Cloud")
    ) {
      return {
        id: context.id,
        alias: context.alias,
        region: context.region,
        accountId: context.accountId,
        provider: context.provider,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
    }
  } catch (_error) {
    // ignore invalid cache
  }

  return null;
}

export function setActiveAccount(record: LocalAccountRecord | null) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  if (!record) {
    setActiveAccountId(null);
    return;
  }

  setActiveAccountSummary({
    id: record.id,
    alias: record.alias,
    region: record.region,
    accountId: record.accountId,
    provider: record.provider,
  });
}

export function setActiveAccountSummary(
  summary: Pick<LocalAccountRecord, "id" | "alias" | "region" | "accountId" | "provider">
) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }

  setActiveAccountId(summary.id);
  const context = {
    id: summary.id,
    alias: summary.alias,
    region: summary.region,
    accountId: summary.accountId,
    provider: summary.provider,
  };
  sessionStorage.setItem(ACTIVE_ACCOUNT_CONTEXT_KEY, JSON.stringify(context));
}

export function getActiveAccountContext():
  | { id: string; alias: string; region: string; accountId: string; provider: LocalAccountProvider }
  | null {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  const raw = sessionStorage.getItem(ACTIVE_ACCOUNT_CONTEXT_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as {
      id?: unknown;
      alias?: unknown;
      region?: unknown;
      accountId?: unknown;
      provider?: unknown;
    };
    if (
      typeof parsed.id === "string" &&
      typeof parsed.alias === "string" &&
      typeof parsed.region === "string" &&
      typeof parsed.accountId === "string" &&
      (parsed.provider === "NCP" || parsed.provider === "KT Cloud")
    ) {
      return {
        id: parsed.id,
        alias: parsed.alias,
        region: parsed.region,
        accountId: parsed.accountId,
        provider: parsed.provider,
      };
    }
  } catch (_error) {
    // ignore invalid cache
  }

  return null;
}

export function initializeDefaultAccountsIfEmpty() {
  const existing = loadAccounts();
  const next = existing.filter((record) => !isLegacySampleAccountRecord(record));

  if (next.length !== existing.length) {
    rotateStorage(next);
  }
}

export function getDefaultAccounts(): LocalAccountRecord[] {
  return [];
}

function isLegacySampleAccountRecord(record: LocalAccountRecord): boolean {
  return (
    LEGACY_SAMPLE_ACCOUNT_IDS.has(record.id) ||
    LEGACY_SAMPLE_ACCOUNT_ALIASES.has(record.alias)
  );
}

export function removeLegacySampleAccounts() {
  const records = loadAccounts();
  const next = records.filter((record) => !isLegacySampleAccountRecord(record));
  if (next.length === records.length) return;
  rotateStorage(next);

  const activeId = getActiveAccountId();
  if (activeId && !next.some((record) => record.id === activeId)) {
    setActiveAccountId(null);
  }
}

export function updateAccount(
  accountId: string,
  patch: Partial<
    Pick<LocalAccountRecord, "provider" | "alias" | "accountId" | "region" | "ncpType" | "ktcZone" | "status">
  >,
) {
  const records = loadAccounts();
  const next = records.map((record) =>
    record.id === accountId
      ? {
          ...record,
          provider: patch.provider ?? record.provider,
          alias: patch.alias !== undefined ? patch.alias : record.alias,
          accountId: patch.accountId !== undefined ? patch.accountId : record.accountId,
          region: patch.region !== undefined ? patch.region : record.region,
          ncpType: patch.ncpType ?? record.ncpType,
          ktcZone: patch.ktcZone ?? record.ktcZone,
          status: patch.status ?? record.status,
        }
      : record,
  );

  const updated = next.find((record) => record.id === accountId);
  if (!updated) return null;

  rotateStorage(next);
  return updated;
}

export function deleteAccount(accountId: string) {
  const records = loadAccounts();
  const next = records.filter((record) => record.id !== accountId);
  if (next.length === records.length) return false;

  rotateStorage(next);
  return true;
}

export function normalizeStoredAccountStatus(raw: unknown): AccountStatus {
  return normalizeAccountStatus(raw);
}
