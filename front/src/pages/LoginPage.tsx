import { useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { setAuth, setAuthUsername, setAuthRole } from "../shared/lib/storage";
import { setActiveAccountId } from "../features/accounts/accountStorage";
import { clearAccountsCache } from "../features/accounts/api";
import LoginForm from "../features/auth/components/LoginForm";
import StatusPill from "../shared/components/ui/StatusPill";
import type { LoginResponse } from "../features/auth/types";
import "./LoginPage.css";
import "../features/auth/components/LoginForm.css";
import "../features/auth/components/AccountSelectStep.css";

const PREVIEW_ROWS: ReadonlyArray<{ name: string; state: "running" | "error" | "stopped"; label: string }> = [
  { name: "prod-web-01", state: "running", label: "운영중" },
  { name: "prod-web-02", state: "running", label: "운영중" },
  { name: "batch-worker-03", state: "error", label: "오류" },
  { name: "legacy-db-mysql", state: "stopped", label: "정지" },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const onLoginSuccess = useCallback((res: LoginResponse, username: string) => {
    const resolvedUsername = res.user?.username?.trim() || username.trim();
    clearAccountsCache();
    setActiveAccountId(null);
    setAuth(res.token, res.expires_at);
    setAuthUsername(resolvedUsername);
    if (res.role) setAuthRole(res.role);
    const isAdmin = res.role === "admin" || res.role === "superadmin";
    navigate(isAdmin ? "/admin" : "/accounts", { replace: true });
  }, [navigate]);

  return (
    <section className="login-page">
      <div className="login-page__shell">
        <div className="login-page__left">
          <div className="login-page__brand">
            <div className="login-page__brand-mark">MC</div>
            <h1 className="login-page__brand-title">Multi Cloud Console</h1>
            <p className="login-page__brand-copy">하나의 계정으로 멀티 클라우드를 관리합니다.</p>
          </div>
          <LoginForm onSuccess={onLoginSuccess} />

          <p className="login-page__meta-text">
            계정이 아직 없다면 <Link to="/register">회원가입</Link>을 진행해 주세요.
          </p>
        </div>

        <aside className="login-page__preview" aria-label="콘솔 미리보기">
          <div className="login-preview">
            <div className="login-preview__bar">
              <span className="login-preview__live" aria-hidden="true" />
              <span className="login-preview__title">로그인하면 보게 될 화면 · 멀티 클라우드 리소스</span>
            </div>

            <div className="login-preview__rollup">
              <div className="login-preview__stat">
                <span className="login-preview__n">42</span><span className="login-preview__l">Total</span>
              </div>
              <div className="login-preview__stat">
                <span className="login-preview__dot login-preview__dot--run" /><span className="login-preview__n">35</span><span className="login-preview__l">Run</span>
              </div>
              <div className="login-preview__stat">
                <span className="login-preview__dot login-preview__dot--pend" /><span className="login-preview__n">4</span><span className="login-preview__l">Pend</span>
              </div>
              <div className="login-preview__stat">
                <span className="login-preview__dot login-preview__dot--err" /><span className="login-preview__n">2</span><span className="login-preview__l">Err</span>
              </div>
              <div className="login-preview__stat">
                <span className="login-preview__dot login-preview__dot--stop" /><span className="login-preview__n">1</span><span className="login-preview__l">Stop</span>
              </div>
            </div>

            <div className="login-preview__rows">
              {PREVIEW_ROWS.map((row) => (
                <div className="login-preview__row" data-state={row.state} key={row.name}>
                  <span className="login-preview__nm">{row.name}</span>
                  <StatusPill kind={row.state} label={row.label} />
                </div>
              ))}
            </div>

            <div className="login-preview__legend">
              <span className="login-preview__leg"><span className="login-preview__sw login-preview__sw--run" />운영중</span>
              <span className="login-preview__leg"><span className="login-preview__sw login-preview__sw--pend" />대기</span>
              <span className="login-preview__leg"><span className="login-preview__sw login-preview__sw--err" />오류</span>
              <span className="login-preview__leg"><span className="login-preview__sw login-preview__sw--stop" />정지</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
