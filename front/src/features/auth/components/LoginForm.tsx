import { useState } from "react";
import Button from "../../../shared/components/ui/Button";
import Input from "../../../shared/components/ui/Input";
import { Card, CardBody, CardHeader } from "../../../shared/components/ui/Card";
import { login } from "../api";
import type { LoginResponse } from "../types";
import "./LoginForm.css";

type Props = {
  onSuccess: (result: LoginResponse, username: string) => void;
};

const STATUS_CLASS: Record<string, string> = {
  PENDING_APPROVAL: "login-form__status-notice login-form__status-notice--pending",
  ACCOUNT_REJECTED: "login-form__status-notice login-form__status-notice--rejected",
  ACCOUNT_SUSPENDED: "login-form__status-notice login-form__status-notice--suspended",
};

export default function LoginForm({ onSuccess }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const userId = username.trim();
    setPending(true);
    setError(null);
    setStatusCode(null);
    try {
      const res = await login({
        username: userId,
        password,
      });
      onSuccess(res, res.user?.username || userId || "사용자");
    } catch (err: any) {
      const body = err?.body as Record<string, unknown> | undefined;
      const code = typeof body?.code === "string" ? body.code : null;
      setStatusCode(code);
      setError(err?.message ?? "로그인에 실패했습니다.");
    } finally {
      setPending(false);
    }
  }

  const statusClass = statusCode ? (STATUS_CLASS[statusCode] ?? "login-form__status-notice") : null;

  return (
    <Card className="login-form-card">
      <CardHeader
        title="로그인"
        className="login-form-card__header"
      />
      <CardBody className="login-form-card__body" style={{ padding: "var(--s-6)" }}>
        <form onSubmit={onSubmit} className="login-form">
          <Input
            className="login-form__input"
            label="아이디"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            placeholder="user"
          />
          <Input
            className="login-form__input"
            label="비밀번호"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            errorText={!statusCode ? (error ?? undefined) : undefined}
          />

          {statusClass && error ? (
            <p className={statusClass}>{error}</p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={pending}
            className="login-form__submit"
          >
            {pending ? "로그인 중..." : "로그인"}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
