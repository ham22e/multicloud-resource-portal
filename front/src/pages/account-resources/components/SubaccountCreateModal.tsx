import { type FormEvent, useEffect, useState } from "react";
import Button from "../../../shared/components/ui/Button";
import Input from "../../../shared/components/ui/Input";
import "./SubaccountCreateModal.css";

type SubaccountCreateFormValues = {
  loginId: string;
  name: string;
  email: string;
  aliasId: string;
};

type Props = {
  open: boolean;
  isSubmitting: boolean;
  isAliasLoading: boolean;
  existingAlias: string;
  errorMessage?: string;
  onClose: () => void;
  onSubmit: (values: SubaccountCreateFormValues) => Promise<void>;
};

export default function SubaccountCreateModal({
  open,
  isSubmitting,
  isAliasLoading,
  existingAlias,
  errorMessage,
  onClose,
  onSubmit,
}: Props) {
  const [loginId, setLoginId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [aliasId, setAliasId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setLoginId("");
      setName("");
      setEmail("");
      setAliasId("");
      setError("");
      return;
    }
    setError(errorMessage ?? "");
  }, [open, errorMessage]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loginId.trim()) {
      setError("Login ID를 입력해 주세요.");
      return;
    }
    if (!name.trim()) {
      setError("사용자 이름을 입력해 주세요.");
      return;
    }
    if (!email.trim()) {
      setError("이메일을 입력해 주세요.");
      return;
    }
    if (!existingAlias.trim() && !aliasId.trim()) {
      setError("로그인 접속키를 입력해 주세요.");
      return;
    }
    setError("");
    await onSubmit({
      loginId: loginId.trim(),
      name: name.trim(),
      email: email.trim(),
      aliasId: aliasId.trim(),
    });
  }

  if (!open) return null;

  return (
    <div className="subaccount-create-modal">
      <div className="subaccount-create-modal__backdrop" onClick={onClose} />
      <div className="subaccount-create-modal__sheet" role="dialog" aria-modal="true" aria-label="SubAccount 생성">
        <header className="subaccount-create-modal__header">
          <h2 className="subaccount-create-modal__title">SubAccount 생성</h2>
          <button type="button" className="subaccount-create-modal__close" onClick={onClose} aria-label="닫기">
            ×
          </button>
        </header>

        {error ? <p className="subaccount-create-modal__feedback">{error}</p> : null}

        <form className="subaccount-create-modal__form" onSubmit={handleSubmit}>
          <div className="subaccount-create-modal__field">
            <span className="subaccount-create-modal__label">로그인 접속키</span>
            {isAliasLoading ? (
              <span className="subaccount-create-modal__value">조회 중...</span>
            ) : (
              <span className="subaccount-create-modal__value">{existingAlias || "없음"}</span>
            )}
          </div>

          {!existingAlias ? (
            <div className="subaccount-create-modal__field">
              <span className="subaccount-create-modal__label">로그인 접속키 생성</span>
              <Input
                value={aliasId}
                onChange={(event) => setAliasId(event.target.value)}
                placeholder="예: my-login-alias"
                disabled={isSubmitting || isAliasLoading}
              />
            </div>
          ) : null}

          <div className="subaccount-create-modal__field">
            <span className="subaccount-create-modal__label">Login ID</span>
            <Input
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              placeholder="아이디 입력"
              disabled={isSubmitting || isAliasLoading}
            />
          </div>

          <div className="subaccount-create-modal__field">
            <span className="subaccount-create-modal__label">사용자 이름</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="이름 입력"
              disabled={isSubmitting || isAliasLoading}
            />
          </div>

          <div className="subaccount-create-modal__field">
            <span className="subaccount-create-modal__label">이메일</span>
            <Input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="email@example.com"
              type="email"
              disabled={isSubmitting || isAliasLoading}
            />
          </div>

          <div className="subaccount-create-modal__actions">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              취소
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting || isAliasLoading}>
              생성
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
