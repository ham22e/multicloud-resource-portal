import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Topbar from "../Topbar";
import { useActiveAccountId } from "../../../features/accounts/useActiveAccount";
import "./AppShell.css";

export default function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const locationKey = `${location.pathname}${location.search}`;
  // 계정 전환 시 동일 경로로 navigate해도(react-router no-op) 라우트 페이지를
  // 강제 재마운트시켜, sessionStorage를 mount 시점에만 읽는 페이지도 갱신되게 한다.
  // 단 계정 선택 페이지(/accounts)는 특정 계정에 종속되지 않으므로 키잉에서 제외한다
  // (활성 계정 삭제로 id가 null이 되어도 목록/알림 상태가 재마운트로 날아가지 않도록).
  const activeAccountId = useActiveAccountId();
  const isAccountSelectionRoute =
    location.pathname === "/accounts" || location.pathname.startsWith("/accounts/");
  const outletKey = isAccountSelectionRoute ? "accounts" : (activeAccountId ?? "none");

  // Close the mobile nav whenever the route changes. Done during render (React's
  // "adjusting state when a prop changes" pattern) rather than in an effect to
  // avoid an extra commit and the cascading-render lint warning.
  const [navKey, setNavKey] = useState(locationKey);
  if (navKey !== locationKey) {
    setNavKey(locationKey);
    setMobileNavOpen(false);
  }

  useEffect(() => {
    document.title = "Multi Cloud Console";
    let icon = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.type = "image/svg+xml";
    icon.href = "/api/app-favicon.svg";
  }, [location.pathname, location.search]);

  return (
    <div className={`app-shell${mobileNavOpen ? " is-nav-open" : ""}`}>
      <Topbar
        mobileNavOpen={mobileNavOpen}
        onMenuClick={() => setMobileNavOpen((prev) => !prev)}
        onNavigate={() => setMobileNavOpen(false)}
      />
      <main className="app-shell__main">
        <Outlet key={outletKey} />
      </main>
      <button
        type="button"
        className="app-shell__backdrop"
        aria-label="메뉴 닫기"
        onClick={() => setMobileNavOpen(false)}
      />
    </div>
  );
}
