import { useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardBody, CardHeader } from "../shared/components/ui/Card";
import RegisterForm from "../features/auth/components/RegisterForm";
import "./LoginPage.css";
import "../features/auth/components/RegisterForm.css";

export default function RegisterPage() {
  const navigate = useNavigate();
  const onRegisterSuccess = useCallback(() => {
    navigate("/login", { replace: true });
  }, [navigate]);

  return (
    <section className="login-page register-page">
      <div className="login-page__shell">
        <div className="login-page__left">
          <div className="login-page__brand">
            <div className="login-page__brand-mark">MC</div>
            <h1 className="login-page__brand-title">Multi Cloud Console</h1>
            <p className="login-page__brand-copy">새 계정을 생성하고 리소스 관리에 바로 시작하세요.</p>
          </div>

          <RegisterForm onSuccess={onRegisterSuccess} />

          <p className="login-page__meta-text">
            이미 계정이 있으신가요? <Link to="/login">로그인으로 돌아가기</Link>
          </p>
        </div>

        <aside className="login-page__guide register-page__guide" aria-label="가입 가이드">
          <Card className="login-guide-card register-page__guide-card">
            <CardHeader title="가입 가이드" className="login-guide-card__header" />
            <CardBody className="login-guide-card__body">
              <p className="login-guide-copy">아이디, 이메일, 비밀번호를 입력하여 가입을 요청합니다.</p>
              <p className="login-guide-copy">가입 요청 후 관리자의 승인이 완료되어야 로그인할 수 있습니다.</p>
              <ul className="login-page__guide-list">
                <li>1) 필수 정보 입력 후 가입 요청</li>
                <li>2) 관리자 승인 대기</li>
                <li>3) 승인 완료 후 로그인</li>
              </ul>
            </CardBody>
          </Card>
        </aside>

      </div>
    </section>
  );
}
