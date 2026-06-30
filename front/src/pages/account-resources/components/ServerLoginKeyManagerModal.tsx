import { useEffect, useMemo, useState } from "react";
import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import {
  downloadNcpServerLoginKeyFile,
  getNcpServerLoginKeyList,
} from "../../../features/network/api/server";
import { normalizeApiError } from "../../../features/network/api/shared";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  fieldLabel?: string;
  loadKeys?: () => Promise<string[]>;
  downloadKeyFile?: (keyName: string) => Promise<{ blob: Blob; filename: string }>;
};

export default function ServerLoginKeyManagerModal({
  open,
  onClose,
  title = "키 파일 관리",
  description = "생성된 SSH 키 목록을 확인하고 `.pem` 키 파일을 다운로드할 수 있습니다.",
  fieldLabel = "로그인 키 선택",
  loadKeys = getNcpServerLoginKeyList,
  downloadKeyFile = downloadNcpServerLoginKeyFile,
}: Props) {
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [keys, setKeys] = useState<string[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [error, setError] = useState("");

  const keyOptions = useMemo(
    () => [
      { value: "", label: loadingKeys ? "키 목록 조회중..." : keys.length > 0 ? "선택" : "저장된 키 없음", disabled: true },
      ...keys.map((key) => ({ value: key, label: key })),
    ],
    [keys, loadingKeys],
  );

  useEffect(() => {
    if (!open) {
      setKeys([]);
      setSelectedKey("");
      setError("");
      setLoadingKeys(false);
      return;
    }

    let cancelled = false;
    setLoadingKeys(true);
    setError("");
    void loadKeys()
      .then((nextKeys) => {
        if (cancelled) return;
        setKeys(nextKeys);
        setSelectedKey((prev) => (prev && nextKeys.includes(prev) ? prev : nextKeys[0] ?? ""));
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "로그인 키 목록을 불러오지 못했습니다.";
        setError(normalizeApiError(err) || message);
        setKeys([]);
        setSelectedKey("");
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingKeys(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, loadKeys]);

  async function handleDownload() {
    if (!selectedKey) {
      setError("다운로드할 키를 선택해 주세요.");
      return;
    }

    setDownloading(true);
    setError("");
    try {
      const { blob, filename } = await downloadKeyFile(selectedKey);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename || `${selectedKey}.pem`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "키 파일 다운로드에 실패했습니다.";
      setError(normalizeApiError(err) || message);
    } finally {
      setDownloading(false);
    }
  }

  if (!open) return null;

  return (
    <section
      className="account-resource-page__login-key-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="account-resource-page__login-key-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-resource-page__login-key-modal__header">
          <p className="account-resource-page__login-key-modal__title">{title}</p>
          <p className="account-resource-page__login-key-modal__meta">
            {description}
          </p>
        </header>

        {error ? <p className="network-resource-page__route-feedback is-error">{error}</p> : null}

        <label className="account-resource-page__login-key-modal__field">
          <span className="account-resource-page__login-key-modal__label">{fieldLabel}</span>
          <CustomSelect
            size="md"
            className="account-resource-page__login-key-modal__select"
            ariaLabel="로그인 키 선택"
            value={selectedKey}
            onChange={setSelectedKey}
            disabled={downloading || loadingKeys || keys.length === 0}
            options={keyOptions}
          />
        </label>

        <section className="account-resource-page__login-key-modal__actions">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={downloading}
          >
            닫기
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownload}
            disabled={downloading || loadingKeys || !selectedKey}
            loading={downloading}
          >
            {downloading ? "다운로드 중..." : "다운로드"}
          </Button>
        </section>
      </section>
    </section>
  );
}
