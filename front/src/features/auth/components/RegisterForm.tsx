import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../../../shared/components/ui/Button";
import Input from "../../../shared/components/ui/Input";
import { Card, CardBody, CardHeader } from "../../../shared/components/ui/Card";
import Toast from "../../../shared/components/ui/Toast";
import { register } from "../api";
import type { RegisterResponse } from "../types";
import "./RegisterForm.css";

type Props = {
  onSuccess: (result: RegisterResponse, username: string) => void;
};

const EMAIL_RE = /^[^@]+@[^@]+\.[^@]+$/;

export default function RegisterForm({ onSuccess }: Props) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<"info" | "success" | "error">("info");
  const [touched, setTouched] = useState({
    username: false,
    email: false,
    password: false,
    passwordConfirm: false,
    displayName: false,
    affiliation: false,
  });

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const normalized = {
    username: username.trim(),
    email: email.trim().toLowerCase(),
    displayName: displayName.trim(),
    affiliation: affiliation.trim(),
    password,
    passwordConfirm,
  };

  const usernameError = useMemo(() => {
    if (!touched.username) return "";
    if (!normalized.username) return "아이디는 필수입니다.";
    if (normalized.username.length < 3) return "아이디는 3자 이상 입력해 주세요.";
    return "";
  }, [normalized.username, touched.username]);

  const emailError = useMemo(() => {
    if (!touched.email) return "";
    if (!normalized.email) return "이메일은 필수입니다.";
    if (!EMAIL_RE.test(normalized.email)) return "이메일 형식이 올바르지 않습니다.";
    return "";
  }, [normalized.email, touched.email]);

  const displayNameError = useMemo(() => {
    if (!touched.displayName) return "";
    if (!normalized.displayName) return "표시 이름은 필수입니다.";
    return "";
  }, [normalized.displayName, touched.displayName]);

  const passwordLengthError = useMemo(() => {
    if (!touched.password) return "";
    if (normalized.password.length < 8) return "비밀번호는 최소 8자 이상이어야 합니다.";
    return "";
  }, [normalized.password, touched.password]);

  const passwordSpecialError = useMemo(() => {
    if (!touched.password) return "";
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(normalized.password)) {
      return "특수문자를 1개 이상 포함해야 합니다.";
    }
    return "";
  }, [normalized.password, touched.password]);

  const passwordMismatchError = useMemo(() => {
    if (!touched.passwordConfirm) return "";
    if (!normalized.passwordConfirm) return "비밀번호 확인은 필수입니다.";
    if (normalized.password !== normalized.passwordConfirm) return "비밀번호가 일치하지 않습니다.";
    return "";
  }, [normalized.password, normalized.passwordConfirm, touched.passwordConfirm]);

  const isUsernameValid = normalized.username.length >= 3;
  const isEmailValid = normalized.email.length > 0 && EMAIL_RE.test(normalized.email);
  const isDisplayNameValid = normalized.displayName.length > 0;
  const isPasswordLengthValid = normalized.password.length >= 8;
  const isPasswordSpecialValid = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(normalized.password);
  const isPasswordMatchValid =
    normalized.passwordConfirm.length > 0 && normalized.password === normalized.passwordConfirm;

  const canSubmit = useMemo(
    () =>
      isUsernameValid &&
      isEmailValid &&
      isDisplayNameValid &&
      isPasswordLengthValid &&
      isPasswordSpecialValid &&
      isPasswordMatchValid,
    [
      isUsernameValid,
      isEmailValid,
      isDisplayNameValid,
      isPasswordLengthValid,
      isPasswordSpecialValid,
      isPasswordMatchValid,
    ],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    setTouched({
      username: true,
      email: true,
      password: true,
      passwordConfirm: true,
      displayName: true,
      affiliation: true,
    });

    setPending(true);
    setFormError(null);
    setToastMessage(null);

    if (!canSubmit) {
      const reason =
        passwordMismatchError ||
        passwordLengthError ||
        passwordSpecialError ||
        emailError ||
        usernameError ||
        displayNameError ||
        "입력값을 다시 확인해 주세요.";
      setFormError(reason);
      setToastVariant("error");
      setToastMessage(reason);
      setPending(false);
      return;
    }

    try {
      const res = await register({
        username: normalized.username,
        email: normalized.email,
        password: normalized.password,
        password_confirm: normalized.passwordConfirm,
        display_name: normalized.displayName || normalized.username,
        affiliation: normalized.affiliation || undefined,
      });
      if (res.success === false) {
        throw new Error(res.message || "회원가입에 실패했습니다.");
      }

      setToastVariant("success");
      setToastMessage(res.message ?? "가입 요청이 접수되었습니다. 관리자 승인 후 로그인할 수 있습니다.");
      if (successTimerRef.current) {
        window.clearTimeout(successTimerRef.current);
      }

      successTimerRef.current = window.setTimeout(() => {
        onSuccess(res, normalized.username);
      }, 3000);
    } catch (err: any) {
      const nextError = err?.message ?? "회원가입에 실패했습니다.";
      setFormError(nextError);
      setToastVariant("error");
      setToastMessage(nextError);
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="register-form-card">
      <CardHeader
        title="회원가입"
        right={<span className="register-form-card__badge">관리자 포털</span>}
        className="register-form-card__header"
      />
      <CardBody className="register-form-card__body" style={{ padding: "var(--s-6)" }}>
        <form onSubmit={onSubmit} className="register-form">
          <Input
            className="register-form__input"
            label="아이디"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setTouched((current) => ({ ...current, username: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, username: true }))}
            autoComplete="username"
            placeholder="admin"
            errorText={usernameError || undefined}
          />
          <Input
            className="register-form__input"
            label="표시 이름"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setTouched((current) => ({ ...current, displayName: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, displayName: true }))}
            placeholder="홍길동"
            errorText={displayNameError || undefined}
          />
          <Input
            className="register-form__input"
            label="소속"
            value={affiliation}
            onChange={(e) => {
              setAffiliation(e.target.value);
              setTouched((current) => ({ ...current, affiliation: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, affiliation: true }))}
            placeholder="예: 인프라팀 (선택)"
          />
          <Input
            className="register-form__input"
            label="이메일"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setTouched((current) => ({ ...current, email: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            type="email"
            autoComplete="email"
            placeholder="user@example.com"
            errorText={emailError || undefined}
          />
          <Input
            className="register-form__input"
            label="비밀번호"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setTouched((current) => ({ ...current, password: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            errorText={passwordLengthError || passwordSpecialError || undefined}
            helperText={
              touched.password && !passwordLengthError && !passwordSpecialError
                ? "최소 8자, 특수문자 1개 이상"
                : undefined
            }
          />
          <Input
            className="register-form__input"
            label="비밀번호 확인"
            value={passwordConfirm}
            onChange={(e) => {
              setPasswordConfirm(e.target.value);
              setTouched((current) => ({ ...current, passwordConfirm: true }));
            }}
            onBlur={() => setTouched((current) => ({ ...current, passwordConfirm: true }))}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            errorText={passwordMismatchError || undefined}
          />

          {formError ? <p className="register-form__error">{formError}</p> : null}

          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={pending || !canSubmit}
            className="register-form__submit"
          >
            {pending ? "요청 전송 중..." : "가입 요청"}
          </Button>
        </form>
      </CardBody>

      <Toast
        open={Boolean(toastMessage)}
        message={toastMessage ?? ""}
        variant={toastVariant}
        onClose={() => setToastMessage(null)}
        durationMs={3200}
      />
    </Card>
  );
}
