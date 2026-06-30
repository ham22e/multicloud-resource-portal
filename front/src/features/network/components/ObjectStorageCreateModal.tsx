import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Button from "../../../shared/components/ui/Button";
import Input from "../../../shared/components/ui/Input";
import "./ObjectStorageCreateModal.css";

type Props = {
  open: boolean;
  isSubmitting: boolean;
  onSubmit: (bucketName: string) => Promise<unknown>;
  onClose: () => void;
  errorMessage?: string;
};

function validateBucketName(value: string): string {
  const bucketName = value.trim().toLowerCase();

  if (!bucketName) return "버킷명을 입력해 주세요.";
  if (bucketName.length < 3 || bucketName.length > 63) return "버킷명은 3~63자여야 합니다.";
  if (!/^[a-z0-9-]+$/.test(bucketName)) {
    return "소문자/숫자/하이픈(-)만 사용할 수 있습니다.";
  }
  if (bucketName.startsWith("-") || bucketName.endsWith("-")) {
    return "버킷명은 하이픈(-)으로 시작/끝낼 수 없습니다.";
  }

  return "";
}

export default function ObjectStorageCreateModal({
  open,
  isSubmitting,
  errorMessage,
  onSubmit,
  onClose,
}: Props) {
  const [bucketName, setBucketName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setBucketName("");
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
    const nextError = validateBucketName(bucketName);
    if (nextError) {
      setError(nextError);
      return;
    }

    setError("");
    await onSubmit(bucketName.trim().toLowerCase());
  }

  if (!open) return null;

  return (
    <div className="network-object-storage-create-modal">
      <div className="network-object-storage-create-modal__backdrop" onClick={onClose} />
      <div className="network-object-storage-create-modal__sheet" role="dialog" aria-modal="true" aria-label="Object Storage 생성">
        <header className="network-object-storage-create-modal__header">
          <h2 className="network-object-storage-create-modal__title">Object Storage 버킷 생성</h2>
          <button
            type="button"
            className="network-object-storage-create-modal__close"
            onClick={onClose}
            aria-label="닫기"
          >
            ×
          </button>
        </header>
        {error && <p className="network-object-storage-create-modal__feedback">{error}</p>}

        <form className="network-object-storage-create-modal__form" onSubmit={handleSubmit}>
          <Input
            value={bucketName}
            onChange={(e) => setBucketName(e.target.value)}
            placeholder="예: my-bucket-name"
            onBlur={() => {
              const nextError = validateBucketName(bucketName);
              setError(nextError);
            }}
            disabled={isSubmitting}
          />
          <p className="network-object-storage-create-modal__help">소문자, 숫자, 하이픈(-) 조합 3~63자</p>
          <div className="network-object-storage-create-modal__actions">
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
