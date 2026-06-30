import { useState } from "react";
import { createKtPublicIp } from "../api";
import "../../../features/network/components/ResourceImportModal.css";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
};

export default function KtIpCreateModal({ open, onClose, onCreated }: Props) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function onSubmit() {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      await createKtPublicIp();
      await onCreated?.();
      onClose();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "공인 IP 생성에 실패했습니다.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="network-import-modal">
      <div className="network-import-modal__backdrop" onClick={onClose} />
      <div className="network-import-modal__sheet" style={{ maxWidth: 520 }}>
        <header className="network-import-modal__header">
          <div className="network-import-modal__title-wrap">
            <h3 className="network-import-modal__title">IP Create Resource</h3>
            <p className="network-import-modal__subtitle">공인 IP를 생성합니다. 별도 엑셀 입력 없이 즉시 생성 요청을 보냅니다.</p>
          </div>
          <button className="network-import-modal__close" type="button" onClick={onClose} aria-label="close">
            ✕
          </button>
        </header>

        <div className="network-import-modal__content">
          <div className="network-import-modal__controls">
            <p className="network-import-modal__hint">공인 IP를 생성하시겠습니까?</p>
            {error ? <p className="network-import-modal__hint" style={{ color: "var(--danger)" }}>{error}</p> : null}
          </div>

          <div className="network-import-modal__preview">
            <div className="network-import-modal__preview-head">
              <div className="network-import-modal__preview-head-left">
                <strong>Public IP</strong>
              </div>
              <div className="network-import-modal__preview-actions">
                <button type="button" className="network-import-modal__ghost-btn" onClick={onClose} disabled={creating}>
                  취소
                </button>
                <button type="button" className="network-import-modal__primary-btn network-import-modal__primary-btn--compact" onClick={() => void onSubmit()} disabled={creating}>
                  {creating ? "생성 중..." : "IP 생성"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
