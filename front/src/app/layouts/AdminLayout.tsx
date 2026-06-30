import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import Guard from "../../shared/components/Guard";
import Button from "../../shared/components/ui/Button";
import { logout as requestLogout } from "../../features/auth/api";
import { clearAccountsCache } from "../../features/accounts/api";
import { clearAuth, getAuthRole, getAuthUsername, markLogoutInProgress } from "../../shared/lib/storage";
import { setActiveAccountId } from "../../features/accounts/accountStorage";
import "./AdminLayout.css";

function AdminTopbar() {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const username = getAuthUsername() ?? "관리자";

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    markLogoutInProgress();
    try {
      await requestLogout();
    } catch {
      // 로그아웃 API 실패해도 로컬 세션은 초기화
    }
    clearAccountsCache();
    clearAuth();
    setActiveAccountId(null);
    navigate("/login", { replace: true });
  }

  return (
    <header className="admin-topbar">
      <div className="admin-topbar__inner">
        <Link to="/admin" className="admin-topbar__brand">
          <span className="admin-topbar__brand-icon material-symbols-outlined">admin_panel_settings</span>
          <span className="admin-topbar__brand-title">관리자 콘솔</span>
        </Link>
        <div className="admin-topbar__actions">
          <span className="admin-topbar__username">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>person</span>
            {username}
          </span>
          <Link to="/accounts" className="admin-topbar__back-link">
            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>arrow_back</span>
            일반 화면으로
          </Link>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void handleLogout()}
            loading={loggingOut}
            disabled={loggingOut}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>logout</span>
            로그아웃
          </Button>
        </div>
      </div>
    </header>
  );
}

function AdminSidebar() {
  const isSuperadmin = getAuthRole() === "superadmin";

  return (
    <nav className="admin-sidebar">
      <NavLink
        to="/admin"
        end
        className={({ isActive }) => `admin-sidebar__link${isActive ? " is-active" : ""}`}
      >
        <span className="material-symbols-outlined admin-sidebar__link-icon">group</span>
        사용자 관리
      </NavLink>
      {isSuperadmin && (
        <NavLink
          to="/admin/settings"
          className={({ isActive }) => `admin-sidebar__link${isActive ? " is-active" : ""}`}
        >
          <span className="material-symbols-outlined admin-sidebar__link-icon">settings</span>
          시스템 설정
        </NavLink>
      )}
    </nav>
  );
}

export default function AdminLayout() {
  return (
    <Guard>
      <div className="admin-layout">
        <AdminTopbar />
        <div className="admin-layout__body">
          <AdminSidebar />
          <main className="admin-layout__main">
            <Outlet />
          </main>
        </div>
      </div>
    </Guard>
  );
}
