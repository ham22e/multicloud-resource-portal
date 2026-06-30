import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Button from "../../../shared/components/ui/Button";
import type { CreateNcpCertificatePayload } from "../types";
import "./CertificateCreateModal.css";

type Props = {
  open: boolean;
  isSubmitting: boolean;
  errorMessage?: string;
  onSubmit: (payload: CreateNcpCertificatePayload) => Promise<unknown>;
  onClose: () => void;
};

function trimValue(value: string) {
  return value.trim();
}

function validateForm(form: CreateNcpCertificatePayload): string {
  if (!trimValue(form.certificateName)) return "인증서 이름을 입력해 주세요.";
  if (!trimValue(form.privateKey)) return "개인키(Private Key)를 입력해 주세요.";
  if (!trimValue(form.publicKeyCertificate)) return "공개키(Certificate)를 입력해 주세요.";
  if (!trimValue(form.certificateChain)) return "체인 인증서를 입력해 주세요.";
  return "";
}

export default function CertificateCreateModal({
  open,
  isSubmitting,
  errorMessage,
  onSubmit,
  onClose,
}: Props) {
  const [certificateName, setCertificateName] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [publicKeyCertificate, setPublicKeyCertificate] = useState("");
  const [certificateChain, setCertificateChain] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setCertificateName("");
      setPrivateKey("");
      setPublicKeyCertificate("");
      setCertificateChain("");
      setError("");
      return;
    }

    if (errorMessage) {
      setError(errorMessage);
      return;
    }

    setError("");
  }, [open, errorMessage]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload: CreateNcpCertificatePayload = {
      certificateName: trimValue(certificateName),
      privateKey: trimValue(privateKey),
      publicKeyCertificate: trimValue(publicKeyCertificate),
      certificateChain: trimValue(certificateChain),
    };

    const nextError = validateForm(payload);
    if (nextError) {
      setError(nextError);
      return;
    }

    setError("");
    await onSubmit(payload);
  }

  if (!open) return null;

  return (
    <div className="network-certificate-create-modal">
      <div
        className="network-certificate-create-modal__backdrop"
        onClick={isSubmitting ? undefined : onClose}
      />
      <div className="network-certificate-create-modal__sheet" role="dialog" aria-modal="true" aria-label="Certificate 생성">
        <header className="network-certificate-create-modal__header">
          <h2 className="network-certificate-create-modal__title">Certificate 생성</h2>
          <button
            type="button"
            className="network-certificate-create-modal__close"
            onClick={onClose}
            aria-label="닫기"
            disabled={isSubmitting}
          >
            ×
          </button>
        </header>
        <form className="network-certificate-create-modal__form" onSubmit={handleSubmit}>
          {error && <p className="network-certificate-create-modal__feedback">{error}</p>}

          <label className="network-certificate-create-modal__field">
            <span className="network-certificate-create-modal__label">인증서 이름</span>
            <input
              value={certificateName}
              onChange={(e) => setCertificateName(e.target.value)}
              placeholder="예: my-certificate"
              autoComplete="off"
              disabled={isSubmitting}
            />
          </label>

          <label className="network-certificate-create-modal__field">
            <span className="network-certificate-create-modal__label">개인키(Private Key)</span>
            <textarea
              className="network-certificate-create-modal__textarea"
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              placeholder="-----BEGIN PRIVATE KEY-----"
              aria-label="개인키(Private Key) 입력"
              autoComplete="off"
              disabled={isSubmitting}
              spellCheck={false}
            />
          </label>

          <label className="network-certificate-create-modal__field">
            <span className="network-certificate-create-modal__label">공개키(PEM Certificate)</span>
            <textarea
              className="network-certificate-create-modal__textarea"
              value={publicKeyCertificate}
              onChange={(e) => setPublicKeyCertificate(e.target.value)}
              placeholder="-----BEGIN CERTIFICATE-----"
              aria-label="공개키(PEM Certificate) 입력"
              autoComplete="off"
              disabled={isSubmitting}
              spellCheck={false}
            />
          </label>

          <label className="network-certificate-create-modal__field">
            <span className="network-certificate-create-modal__label">체인 인증서(Certificate Chain)</span>
            <textarea
              className="network-certificate-create-modal__textarea"
              value={certificateChain}
              onChange={(e) => setCertificateChain(e.target.value)}
              placeholder="체인 인증서 내용 (PEM 형식)"
              aria-label="체인 인증서(Certificate Chain) 입력"
              autoComplete="off"
              disabled={isSubmitting}
              spellCheck={false}
            />
          </label>

          <div className="network-certificate-create-modal__actions">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              취소
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
              생성
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
