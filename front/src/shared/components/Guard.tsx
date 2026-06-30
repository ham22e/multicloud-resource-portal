import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  clearAuth,
  getAuthExpiresAtIso,
  getToken,
  isExpired,
  isLogoutInProgress,
  refreshAuthSession,
} from "../lib/storage";
import { setActiveAccountId } from "../../features/accounts/accountStorage";
import { clearAccountsCache } from "../../features/accounts/api";
import Toast from "./ui/Toast";
import "./Guard.css";

type TimerRef = ReturnType<typeof setTimeout> | null;

const ACTIVITY_EVENTS = ["click", "keydown", "mousemove", "scroll", "touchstart"] as const;
const WARN_BEFORE_EXPIRE_MS = 5 * 60 * 1000;

function parseExpiresAt(expiresAtIso: string | null) {
  if (!expiresAtIso) return null;
  const time = new Date(expiresAtIso).getTime();
  return Number.isNaN(time) ? null : time;
}

export default function Guard({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);

  useEffect(() => {
    let expiryTimer: TimerRef = null;
    let warningTimer: TimerRef = null;
    let isUnmounted = false;
    let handledExpire = false;

    const clearAllTimers = () => {
      if (expiryTimer) clearTimeout(expiryTimer);
      if (warningTimer) clearTimeout(warningTimer);
    };

    const setMountedWarning = (next: boolean) => {
      if (!isUnmounted) setShowTimeoutWarning(next);
    };

    const openTimeoutModal = () => {
      if (isLogoutInProgress()) {
        handledExpire = true;
        clearAllTimers();
        setMountedWarning(false);
        if (!isUnmounted) {
          setShowTimeoutModal(false);
          void nav("/login", { replace: true, state: { from: loc.pathname } });
        }
        return;
      }
      if (handledExpire) return;
      handledExpire = true;
      clearAccountsCache();
      clearAuth();
      setActiveAccountId(null);
      clearAllTimers();
      setMountedWarning(false);
      if (!isUnmounted) setShowTimeoutModal(true);
    };

    const scheduleExpiry = () => {
      const expiresAt = parseExpiresAt(getAuthExpiresAtIso());
      if (!expiresAt) {
        openTimeoutModal();
        return;
      }

      const nextDelay = expiresAt - Date.now();
      if (expiryTimer) clearTimeout(expiryTimer);
      if (warningTimer) clearTimeout(warningTimer);

      if (nextDelay <= 0) {
        openTimeoutModal();
        return;
      }

      if (nextDelay <= WARN_BEFORE_EXPIRE_MS) {
        setMountedWarning(true);
      } else {
        setMountedWarning(false);
        warningTimer = setTimeout(() => {
          if (isUnmounted || handledExpire) return;
          if (!getToken() || isExpired()) {
            openTimeoutModal();
            return;
          }
          setMountedWarning(true);
        }, nextDelay - WARN_BEFORE_EXPIRE_MS);
      }

      expiryTimer = setTimeout(() => {
        if (isUnmounted || handledExpire) return;
        if (!getToken() || isExpired()) {
          openTimeoutModal();
          return;
        }
        refreshAuthSession();
        scheduleExpiry();
      }, nextDelay);
    };

    const onActivity = () => {
      if (!getToken() || isExpired()) {
        openTimeoutModal();
        return;
      }
      refreshAuthSession();
      setMountedWarning(false);
      scheduleExpiry();
    };

    if (!getToken() || isExpired()) {
      openTimeoutModal();
      return;
    }

    setShowTimeoutModal(false);
    setMountedWarning(false);
    refreshAuthSession();
    scheduleExpiry();
    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, onActivity);
    }

    return () => {
      isUnmounted = true;
      clearAllTimers();
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, onActivity);
      }
      clearAllTimers();
    };
  }, [loc.pathname, nav]);

  return (
    <>
      {children}
      <Toast
        variant="error"
        message="세션이 5분 후 만료됩니다. 이 시간 내 활동이 없으면 로그아웃됩니다."
        open={showTimeoutWarning}
        durationMs={0}
      />

      {showTimeoutModal ? (
        <div className="session-timeout-modal__backdrop">
          <div className="session-timeout-modal__panel" role="dialog" aria-modal="true" aria-labelledby="session-timeout-title">
            <h2 id="session-timeout-title" className="session-timeout-modal__title">
              세션 만료
            </h2>
            <p className="session-timeout-modal__message">세션이 만료되었습니다. 다시 로그인해 주세요.</p>
            <div className="session-timeout-modal__actions">
              <button
                type="button"
                className="session-timeout-modal__button"
                onClick={() => void nav("/login", { replace: true, state: { from: loc.pathname } })}
              >
                로그인 화면으로 이동
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
