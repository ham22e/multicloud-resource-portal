import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../shared/components/ui/Button";
import Input from "../shared/components/ui/Input";
import ConfirmDialog from "../shared/components/ui/ConfirmDialog";
import StatusPill from "../shared/components/ui/StatusPill";
import { ApiError } from "../shared/api/client";
import { extractErrorMessageAndCode } from "../shared/lib/error";
import ConnectAccountModal from "../features/accounts/components/ConnectAccountModal";

import {
  getAccounts,
  selectAccount,
  updateAccount,
  deleteAccount,
  type CloudAccount,
  type ConnectAccountPayload
} from "../features/accounts/api";
import {
  getActiveAccountId,
  removeLegacySampleAccounts,
  setActiveAccountId,
  setActiveAccountSummary,
} from "../features/accounts/accountStorage";
import type { AccountUiProvider, KtcZoneCode, NcpZoneCode } from "../features/accounts/types";

import "./DashboardPage.css";

type AccountStatus = "active" | "pending";
type StatusFilter = "all" | "active" | "pending";
type ProviderFilter = "all" | AccountUiProvider;
type DialogTone = "error" | "info" | "success";

function formatAccountStatusLabel(status: AccountStatus) {
  return status === "active" ? "Active" : "Pending";
}

function resolveAccountRegionFromNcpType(ncpType?: NcpZoneCode) {
  if (!ncpType) return "KR";
  if (ncpType === "gov") return "KR";
  if (ncpType === "pub") return "KRS";
  return ncpType;
}

function resolveAccountRegionByProvider(
  provider: AccountUiProvider,
  ncpType?: NcpZoneCode,
  ktcZone?: KtcZoneCode
) {
  if (provider === "KT Cloud") {
    return ktcZone || "gd1";
  }
  return resolveAccountRegionFromNcpType(ncpType);
}

type EditFormState = {
  alias: string;
};

type AccountRow = {
  id: string;
  provider: AccountUiProvider;
  alias: string;
  displayLabel: string;
  accountId: string;
  region: string;
  ncpType?: NcpZoneCode;
  ktcZone?: KtcZoneCode;
  status: AccountStatus;
  created_at: string;
};

function isMeaningfulErrorCode(code: string, message: string): boolean {
  const normalizedCode = code.trim();
  const normalizedMessage = message.trim();
  if (!normalizedCode) return false;
  if (normalizedCode === normalizedMessage) return false;
  if (normalizedCode.length > 40) return false;
  return /^[A-Za-z0-9_-]+$/.test(normalizedCode);
}

function resolveManageErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (typeof error.body === "object" && error.body !== null) {
      const extracted = extractErrorMessageAndCode(error.body);
      const baseMessage = extracted.message || "요청 처리에 실패했습니다.";
      const code = extracted.code;
      return code && isMeaningfulErrorCode(code, baseMessage) ? `${baseMessage} (${code})` : baseMessage;
    }
    return error.message || "요청 처리에 실패했습니다.";
  }
  if (error instanceof Error) return error.message;
  return "알 수 없는 오류가 발생했습니다.";
}

function providerVariant(provider: AccountUiProvider) {
  return provider === "KT Cloud" ? "kt" : "ncp";
}

export default function DashboardPage() {
  const nav = useNavigate();
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [openConnectModal, setOpenConnectModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountRow | null>(null);
  const [pendingDeleteAccount, setPendingDeleteAccount] = useState<AccountRow | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({ alias: "" });
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
    tone: DialogTone;
  } | null>(null);
  const [connectDialog, setConnectDialog] = useState<{
    title: string;
    message: string;
    tone: DialogTone;
  } | null>(null);
  const [isSyncingStatus, setIsSyncingStatus] = useState(false);

  const fetchAccounts = async () => {
    setIsLoading(true);
    try {
      removeLegacySampleAccounts();
      const data: CloudAccount[] = await getAccounts();
      const rows: AccountRow[] = data.map((acc) => ({
        id: acc.id,
        provider: acc.provider === "KT Cloud" ? "KT Cloud" : "NCP",
        alias: acc.alias,
        displayLabel: acc.alias,
        accountId: acc.id,
        region: resolveAccountRegionByProvider(
          acc.provider === "KT Cloud" ? "KT Cloud" : "NCP",
          acc.ncpType,
          acc.ktcZone,
        ),
        ncpType: acc.ncpType,
        ktcZone: acc.ktcZone,
        status: acc.isVerified ? "active" : "pending",
        created_at: acc.createdAt,
      }));
      setAccounts(rows);
    } catch (error) {
      console.error("Failed to load accounts:", error);
      setNotice({
        tone: "error",
        title: "로딩 실패",
        message: "계정 목록을 불러오지 못했습니다.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const providerCounts = useMemo(() => {
    const counts = { NCP: 0, "KT Cloud": 0 } as Record<AccountUiProvider, number>;
    accounts.forEach((acc) => {
      counts[acc.provider] = (counts[acc.provider] ?? 0) + 1;
    });
    return counts;
  }, [accounts]);

  const statusCounts = useMemo(() => {
    let active = 0;
    let pending = 0;
    accounts.forEach((acc) => {
      if (acc.status === "active") active += 1;
      else pending += 1;
    });
    return { all: accounts.length, active, pending };
  }, [accounts]);

  const rows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return accounts.filter((row) => {
      const text = `${row.alias} ${row.provider} ${row.region}`.toLowerCase();
      const providerMatched = providerFilter === "all" || row.provider === providerFilter;
      const statusMatched = statusFilter === "all" || row.status === statusFilter;
      return (!keyword || text.includes(keyword)) && providerMatched && statusMatched;
    });
  }, [accounts, search, providerFilter, statusFilter]);

  async function onManage(row: AccountRow) {
    if (row.status === "pending") {
      setNotice({
        tone: "error",
        title: "연결 불가",
        message: `"${row.alias}" 계정은 상태가 ${row.status}입니다. 먼저 상태를 확인해 주세요.`,
      });
      return;
    }

    try {
      await selectAccount(row.id, row.provider);
      setActiveAccountSummary({
        id: row.id,
        alias: row.alias,
        region: row.region,
        accountId: row.accountId,
        provider: row.provider,
      });
      const targetPath = row.provider === "KT Cloud" ? "/resources/kt" : "/resources";
      nav(targetPath, {
        state: {
          accountAlias: row.alias,
          accountRegion: row.region,
        },
      });
    } catch (error) {
      setNotice({
        tone: "error",
        title: "연결 실패",
        message: resolveManageErrorMessage(error),
      });
    }
  }

  const refreshAllStatuses = async () => {
    if (isSyncingStatus) return;

    setIsSyncingStatus(true);
    try {
      await fetchAccounts();
    } catch (error) {
      console.error("Failed to sync account statuses:", error);
    } finally {
      setIsSyncingStatus(false);
    }
  };

  const handleConnectSubmit = async (payload: ConnectAccountPayload) => {
    await fetchAccounts();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("mc:accounts-changed"));
    }
    setConnectDialog({
      tone: "success",
      title: "계정 연결 성공",
      message: `"${payload.alias}" 계정이 성공적으로 연결되었습니다.`,
    });
  };

  function onOpenConnectModal() {
    setOpenConnectModal(true);
  }

  function onCloseConnectModal() {
    setOpenConnectModal(false);
  }

  function onEdit(row: AccountRow) {
    setEditingAccount(row);
    setEditForm({ alias: row.alias });
  }

  function closeEdit() {
    setEditingAccount(null);
  }

  function onEditFormChange(field: keyof EditFormState, value: string) {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmitEdit() {
    if (!editingAccount) return;

    const alias = editForm.alias.trim();
    if (!alias) {
      setNotice({ tone: "error", title: "필수값 누락", message: "계정명을 입력해 주세요." });
      return;
    }

    try {
      await updateAccount(editingAccount.id, {
        alias,
        provider: editingAccount.provider,
      });
      await fetchAccounts();

      if (getActiveAccountId() === editingAccount.id) {
        setActiveAccountSummary({
          id: editingAccount.id,
          alias,
          region: editingAccount.region,
          accountId: editingAccount.accountId,
          provider: editingAccount.provider,
        });
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("mc:accounts-changed"));
      }

      closeEdit();
      setNotice({ tone: "success", title: "수정 완료", message: "계정 정보를 수정했습니다." });
    } catch (error) {
      setNotice({ tone: "error", title: "수정 실패", message: resolveManageErrorMessage(error) });
    }
  }

  function requestDeleteAccount(row: AccountRow) {
    setPendingDeleteAccount(row);
  }

  async function onDelete(row: AccountRow) {
    try {
      await deleteAccount(row.id, row.provider);

      if (getActiveAccountId() === row.id) {
        setActiveAccountId(null);
      }

      if (editingAccount?.id === row.id) {
        closeEdit();
      }

      setPendingDeleteAccount(null);

      // 목록을 즉시 반영한 뒤, 최신 상태 동기화로 재조회 반영
      setAccounts((prev) => prev.filter((account) => account.id !== row.id));
      await fetchAccounts();

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("mc:accounts-changed"));
      }

      setNotice({ tone: "success", title: "삭제 완료", message: `"${row.alias}" 계정을 삭제했습니다.` });
    } catch (error) {
      setNotice({ tone: "error", title: "삭제 실패", message: resolveManageErrorMessage(error) });
    }
  }

  function closeDeleteConfirm() {
    setPendingDeleteAccount(null);
  }

  function closeNotice() {
    setNotice(null);
  }

  const statusOptions: ReadonlyArray<{ key: StatusFilter; label: string; count: number }> = [
    { key: "all", label: "전체", count: statusCounts.all },
    { key: "active", label: "Active", count: statusCounts.active },
    { key: "pending", label: "Pending", count: statusCounts.pending },
  ];

  return (
    <div className="dashboard-page">
      <header className="dashboard-page__hero">
        <p className="dashboard-page__eyebrow">시작</p>
        <h1 className="dashboard-page__title">계정 선택</h1>
        <p className="dashboard-page__desc">관리할 클라우드 계정을 선택하세요. 검증되지 않은 계정은 먼저 상태 확인이 필요합니다.</p>
      </header>

      <section className="dashboard-page__toolbar">
        <div className="dashboard-page__toolbar-actions">
          <Button size="sm" onClick={onOpenConnectModal}>＋ 계정 연결</Button>
          <Button
            size="sm"
            variant="secondary"
            loading={isSyncingStatus}
            disabled={isSyncingStatus}
            onClick={() => void refreshAllStatuses()}
          >
            상태 동기화
          </Button>
        </div>
        <Input
          className="dashboard-page__search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="계정명 / 지역 / 공급자"
        />
      </section>

      <section className="dashboard-page__filters">
        <div className="dashboard-page__segctl" role="group" aria-label="상태 필터">
          {statusOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={statusFilter === opt.key ? "is-active" : ""}
              onClick={() => setStatusFilter(opt.key)}
            >
              {opt.label}<span className="dashboard-page__seg-count">{opt.count}</span>
            </button>
          ))}
        </div>
        <div className="dashboard-page__provider-filter" role="group" aria-label="공급자 필터">
          <button
            type="button"
            className={`dashboard-page__pchip${providerFilter === "all" ? " is-active" : ""}`}
            onClick={() => setProviderFilter("all")}
          >
            전체 공급자
          </button>
          <button
            type="button"
            className={`dashboard-page__pchip dashboard-page__pchip--ncp${providerFilter === "NCP" ? " is-active" : ""}`}
            onClick={() => setProviderFilter("NCP")}
          >
            NCP <span className="dashboard-page__seg-count">{providerCounts.NCP ?? 0}</span>
          </button>
          <button
            type="button"
            className={`dashboard-page__pchip dashboard-page__pchip--kt${providerFilter === "KT Cloud" ? " is-active" : ""}`}
            onClick={() => setProviderFilter("KT Cloud")}
          >
            KT Cloud <span className="dashboard-page__seg-count">{providerCounts["KT Cloud"] ?? 0}</span>
          </button>
        </div>
      </section>

      {rows.length === 0 ? (
        <div className="dashboard-page__empty">
          {isLoading ? "계정 목록을 불러오는 중입니다…" : "조회된 계정이 없습니다."}
        </div>
      ) : (
        <section className="dashboard-page__grid">
          {rows.map((row) => {
            const variant = providerVariant(row.provider);
            const isPending = row.status === "pending";
            return (
              <article
                className={`acct-card acct-card--${variant}${isPending ? " is-pending" : ""}`}
                key={row.id}
              >
                <div className="acct-card__top">
                  <span className={`provider-badge provider-badge--${variant}`}>{row.provider}</span>
                  <StatusPill
                    kind={row.status === "active" ? "running" : "pending"}
                    label={formatAccountStatusLabel(row.status)}
                  />
                </div>
                <h3 className="acct-card__name">{row.alias}</h3>
                {isPending ? (
                  <p className="acct-card__reason">검증 대기 중 — 먼저 상태를 확인해 주세요.</p>
                ) : (
                  <p className="acct-card__meta">{row.region} · 연결일 {row.created_at}</p>
                )}
                <div className="acct-card__foot">
                  <Button size="sm" variant="ghost" type="button" onClick={() => onEdit(row)}>
                    수정
                  </Button>
                  <Button
                    size="sm"
                    variant={isPending ? "secondary" : "primary"}
                    type="button"
                    disabled={isPending}
                    onClick={() => void onManage(row)}
                  >
                    {isPending ? "관리" : "관리 →"}
                  </Button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <ConnectAccountModal
        open={openConnectModal}
        onClose={onCloseConnectModal}
        onSubmit={handleConnectSubmit}
        onNotice={setConnectDialog}
      />

      {editingAccount && (
        <div className="dashboard-page__notice-backdrop" onClick={closeEdit}>
          <div className="dashboard-page__notice dashboard-page__notice--neutral" onClick={(e) => e.stopPropagation()}>
            <h4 className="dashboard-page__notice-title">계정 수정</h4>
            <div className="dashboard-page__edit-grid">
              <label className="dashboard-page__field">
                <span>계정명</span>
                <input value={editForm.alias} onChange={(e) => onEditFormChange("alias", e.target.value)} />
              </label>
              <label className="dashboard-page__field">
                <span>Provider</span>
                <input value={editingAccount.provider} disabled />
              </label>
            </div>
            <div className="dashboard-page__notice-actions">
              <Button size="sm" variant="danger" onClick={() => requestDeleteAccount(editingAccount)}>삭제</Button>
              <Button size="sm" variant="ghost" onClick={closeEdit}>취소</Button>
              <Button size="sm" variant="secondary" onClick={onSubmitEdit}>저장</Button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <ConfirmDialog
          open
          title={notice.title}
          message={notice.message}
          showCancel={false}
          confirmLabel="확인"
          confirmVariant={notice.tone === "error" ? "danger" : "secondary"}
          onCancel={closeNotice}
          onConfirm={closeNotice}
        />
      )}

      {pendingDeleteAccount && (
        <ConfirmDialog
          open
          title="계정 삭제"
          message={`"${pendingDeleteAccount.alias}" 계정을 삭제하시겠습니까?`}
          confirmLabel="삭제"
          cancelLabel="취소"
          confirmVariant="danger"
          onCancel={closeDeleteConfirm}
          onConfirm={() => onDelete(pendingDeleteAccount)}
        />
      )}

      {connectDialog && (
        <ConfirmDialog
          open
          title={connectDialog.title}
          message={connectDialog.message}
          showCancel={false}
          confirmLabel="확인"
          confirmVariant={connectDialog.tone === "error" ? "danger" : "secondary"}
          onCancel={() => setConnectDialog(null)}
          onConfirm={() => setConnectDialog(null)}
        />
      )}
    </div>
  );
}
