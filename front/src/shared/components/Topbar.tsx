import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  setActiveAccountSummary,
} from "../../features/accounts/accountStorage";
import { setActiveAccountId } from "../../features/accounts/accountStorage";
import { useActiveAccount } from "../../features/accounts/useActiveAccount";
import { clearAccountsCache, getAccounts, selectAccount } from "../../features/accounts/api";
import { logout as requestLogout } from "../../features/auth/api";
import Button from "./ui/Button";
import ConfirmDialog from "./ui/ConfirmDialog";
import CustomSelect from "./ui/CustomSelect";
import "./Topbar.css";
import { clearAuth, getAuthRole, getAuthUsername, markLogoutInProgress, setAuthUsername } from "../../shared/lib/storage";
import ProfileModal from "../../features/auth/components/ProfileModal";
import type { AccountUiProvider, KtcZoneCode, NcpZoneCode } from "../../features/accounts/types";

type TopbarProps = {
  onMenuClick?: () => void;
  onNavigate?: () => void;
  mobileNavOpen?: boolean;
};

const NAV_ITEMS: ReadonlyArray<{ to: string; label: string }> = [
  { to: "/accounts", label: "계정 선택" },
  { to: "/resources", label: "리소스 관리" },
];

function toAccountSwitchValue(account: { id: string; provider: AccountUiProvider; alias: string }) {
  return `${account.id}::${account.provider}::${account.alias}`;
}

function resolveAccountRegionFromProvider(
  provider: AccountUiProvider,
  ncpType?: NcpZoneCode,
  ktcZone?: KtcZoneCode,
) {
  if (provider === "KT Cloud") {
    return ktcZone || "gd1";
  }
  if (!ncpType) return "KR";
  if (ncpType === "gov") return "KR";
  if (ncpType === "pub") return "KRS";
  return ncpType;
}

function normalizeAccountUiProvider(provider: unknown): AccountUiProvider {
  const raw = String(provider || "").trim();
  if (raw === "KT Cloud" || raw === "KTC") {
    return "KT Cloud";
  }
  return "NCP";
}

function formatAccountStatusLabel(status: "active" | "pending") {
  return status === "active" ? "Active" : "Pending";
}

export default function Topbar({ onMenuClick, onNavigate, mobileNavOpen = false }: TopbarProps) {
  const location = useLocation();
  const navigate = useNavigate();

  type TopbarAccount = {
    id: string;
    alias: string;
    provider: AccountUiProvider;
    region: string;
    status: "active" | "pending";
  };

  const activeAccount = useActiveAccount();
  const [accounts, setAccounts] = useState<TopbarAccount[]>([]);
  const [isAccountsLoading, setIsAccountsLoading] = useState(false);
  const [accountSwitchValue, setAccountSwitchValue] = useState("");
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [accountSwitchError, setAccountSwitchError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayName, setDisplayName] = useState(getAuthUsername() ?? "");

  const canSwitchAccount = location.pathname.includes("/resources");
  const isAccountSelectionPage = location.pathname === "/accounts" || location.pathname.startsWith("/accounts/");
  const loginUsername = displayName.trim() || getAuthUsername()?.trim() || "사용자";
  const activeAccountLabel = isAccountSelectionPage
    ? "계정 미선택"
    : (activeAccount?.alias?.trim() || "계정 미선택");

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      setIsAccountsLoading(true);
      try {
        const remote = await getAccounts();
        const next: TopbarAccount[] = remote.map((item) => {
          const provider: TopbarAccount["provider"] = normalizeAccountUiProvider(item.provider);
          const status: TopbarAccount["status"] = item.isVerified ? "active" : "pending";
          return {
            id: String(item.id),
            alias: item.alias,
            provider,
            region: resolveAccountRegionFromProvider(provider, item.ncpType, item.ktcZone),
            status,
          };
        });
        if (!cancelled) {
          setAccounts(next);
        }
      } catch {
        setAccounts([]);
      } finally {
        if (!cancelled) {
          setIsAccountsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const accountSwitchOptions = useMemo(() => {
    const base = [{
      value: "",
      label: isAccountsLoading ? "계정 목록 로딩중..." : "계정 이동",
      disabled: true,
    }];

    if (!isAccountsLoading && accounts.length === 0) {
      return [
        ...base,
        { value: "__empty__", label: "계정이 없습니다", disabled: true },
      ];
    }

    return [
      ...base,
      ...accounts.map((item) => ({
        value: toAccountSwitchValue(item),
        label: `${item.alias} (${item.provider}${item.status !== "active" ? ` · ${formatAccountStatusLabel(item.status)}` : ""})`,
        disabled: item.status !== "active",
      })),
    ];
  }, [accounts, isAccountsLoading]);

  async function onSwitchAccount(selectedValue: string) {
    if (!selectedValue) return;
    if (isSwitchingAccount) {
      setAccountSwitchValue("");
      return;
    }

    setAccountSwitchValue("");
    const selected = accounts.find((item) => toAccountSwitchValue(item) === selectedValue);
    if (!selected) {
      setAccountSwitchValue("");
      return;
    }
    if (selected.status !== "active") {
      setAccountSwitchValue("");
      return;
    }

    setIsSwitchingAccount(true);

    try {
      await selectAccount(selected.id, selected.provider);
      setActiveAccountSummary({
        id: selected.id,
        alias: selected.alias,
        region: selected.region,
        accountId: selected.id,
        provider: selected.provider,
      });
      setActiveAccountId(selected.id);
      const isKtCloud = selected.provider === "KT Cloud";
      const nextPath = isKtCloud ? "/resources/kt?view=dashboard" : "/resources";
      navigate(nextPath, {
        replace: true,
        state: isKtCloud
          ? { accountAlias: selected.alias, accountRegion: selected.region }
          : undefined,
      });
    } catch (error) {
      console.error(error);
      setAccountSwitchError(error instanceof Error ? error.message || "계정 전환에 실패했습니다." : "계정 전환에 실패했습니다.");
      setAccountSwitchValue("");
    } finally {
      setIsSwitchingAccount(false);
    }
  }

  async function onLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    markLogoutInProgress();
    try {
      await requestLogout();
    } catch (error) {
      console.error("로그아웃 API 호출에 실패했습니다.", error);
    }

    clearAccountsCache();
    clearAuth();
    setActiveAccountId(null);
    navigate("/login", { replace: true });
  }

  function onClickUserLabel() {
    setProfileOpen(true);
  }

  function handleNameUpdated(newName: string) {
    setDisplayName(newName);
    setAuthUsername(newName);
  }

  return (
    <>
    <header className="app-topbar">
      <div className="app-topbar__inner">
        <Link to="/accounts" className="app-topbar__brand" onClick={onNavigate}>
          <span className="app-topbar__mark">MC</span>
          <span className="app-topbar__brand-name">Multi Cloud</span>
        </Link>

        <nav className={`app-topbar__nav${mobileNavOpen ? " is-open" : ""}`} aria-label="주요 메뉴">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                isActive ? "app-topbar__nav-item is-active" : "app-topbar__nav-item"
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="app-topbar__actions">
          {canSwitchAccount ? (
            <label className="app-topbar__account-switch">
              <span className="app-topbar__account-switch-dot" aria-hidden="true" />
              <CustomSelect
                size="xs"
                value={accountSwitchValue}
                onChange={onSwitchAccount}
                className="app-topbar__account-select"
                ariaLabel="계정 이동"
                disabled={isSwitchingAccount || isAccountsLoading}
                menuMinWidth={320}
                options={accountSwitchOptions}
              />
            </label>
          ) : null}
          {(getAuthRole() === "admin" || getAuthRole() === "superadmin") && (
            <Link to="/admin" className="app-topbar__admin-btn" title="관리자 콘솔">
              <span className="material-symbols-outlined app-topbar__action-icon" aria-hidden="true">
                admin_panel_settings
              </span>
              관리자
            </Link>
          )}
          <button
            type="button"
            className="app-topbar__user-button"
            onClick={onClickUserLabel}
            title="프로필 수정"
          >
            <span className="material-symbols-outlined app-topbar__action-icon" aria-hidden="true">person</span>
            <span className="app-topbar__user-text">
              {loginUsername}
              <span className="app-topbar__user-acct">{activeAccountLabel}</span>
            </span>
          </button>
          <Button
            size="sm"
            variant="secondary"
            type="button"
            onClick={() => void onLogout()}
            loading={isLoggingOut}
            disabled={isLoggingOut}
          >
            로그아웃
          </Button>
          <button
            type="button"
            className="app-topbar__menu-btn"
            aria-label="메뉴 열기"
            aria-expanded={mobileNavOpen}
            onClick={onMenuClick}
          >
            <span className="material-symbols-outlined">{mobileNavOpen ? "close" : "menu"}</span>
          </button>
        </div>
      </div>
    </header>
    <ConfirmDialog
      open={Boolean(accountSwitchError)}
      title="계정 전환 실패"
      message={accountSwitchError}
      offsetY={28}
      showCancel={false}
      confirmLabel="확인"
      confirmVariant="danger"
      onCancel={() => setAccountSwitchError("")}
      onConfirm={() => setAccountSwitchError("")}
    />
    <ProfileModal
      open={profileOpen}
      username={getAuthUsername() ?? ""}
      onClose={() => setProfileOpen(false)}
      onNameUpdated={handleNameUpdated}
    />
    </>
  );
}
