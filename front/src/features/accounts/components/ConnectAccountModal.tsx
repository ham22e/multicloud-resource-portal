import { useState } from "react";
import type { FormEvent } from "react";
import {
  validateConnectAccount,
  createAccount,
  type ConnectAccountPayload
} from "../api";
import { CREDENTIAL_ZONES, getDefaultCredentialZone, type CredentialZoneCode } from "../credentialZones";
import type { KtcZoneCode, NcpZoneCode } from "../types";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import "./ConnectAccountModal.css";

type CloudProvider = "naver" | "kt";

const PROVIDER_OPTIONS: ReadonlyArray<{ value: CloudProvider; label: string; dotClass: string }> = [
  { value: "naver", label: "Naver Cloud", dotClass: "connect-modal__provider-dot--naver" },
  { value: "kt", label: "KT Cloud", dotClass: "connect-modal__provider-dot--kt" },
];

type ConnectAccountModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: ConnectAccountPayload) => void | Promise<void>;
  onNotice?: (notice: { tone: "error" | "info" | "success"; title: string; message: string }) => void;
};

export default function ConnectAccountModal({ open, onClose, onSubmit, onNotice }: ConnectAccountModalProps) {
  const [provider, setProvider] = useState<CloudProvider>("naver");
  const [credentialZone, setCredentialZone] = useState<CredentialZoneCode>(getDefaultCredentialZone("naver"));
  const [alias, setAlias] = useState("");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isKtProvider = provider === "kt";
  const requiredFieldLabel = isKtProvider ? "KT ID/Password" : "Access Key/Secret";

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    const payload: ConnectAccountPayload = isKtProvider
      ? {
          provider,
          alias: alias.trim(),
          accessKeyId: accessKeyId.trim(),
          secretAccessKey: secretAccessKey.trim(),
          ktcZone: credentialZone as KtcZoneCode,
        }
      : {
          provider,
          alias: alias.trim(),
          accessKeyId: accessKeyId.trim(),
          secretAccessKey: secretAccessKey.trim(),
          ncpType: credentialZone as NcpZoneCode,
        };

    if (!payload.accessKeyId || !payload.secretAccessKey) {
      const message = `${requiredFieldLabel}를 모두 입력해주세요.`;
      onNotice?.({
        tone: "error",
        title: "필수값 누락",
        message,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const displayAlias = alias.trim() || (isKtProvider ? "KT Cloud 계정" : "Naver Cloud 계정");
      const validation = await validateConnectAccount(payload);
      if (!validation.ok) {
        throw new Error(validation.message || validation.error || "자격 증명 검증에 실패했습니다.");
      }

      await createAccount({
        provider: payload.provider,
        alias: displayAlias,
        accessKeyId: payload.accessKeyId,
        secretAccessKey: payload.secretAccessKey,
        ncpType: payload.ncpType,
        ktcZone: payload.ktcZone,
      });

      // 3. 성공 처리 (부모 컴포넌트에 알림 및 모달 닫기)
      await onSubmit({ ...payload, alias: displayAlias });
      handleClose();

    } catch (err: any) {
      const message = err?.message || "계정 연결 중 오류가 발생했습니다.";
      onNotice?.({
        tone: "error",
        title: "계정 연결 실패",
        message,
      });
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  // 모달 닫을 때 상태 초기화
  const handleClose = () => {
    setAlias("");
    setAccessKeyId("");
    setSecretAccessKey("");
    setShowSecret(false);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="connect-modal">
      <div className="connect-modal__backdrop" onClick={handleClose} />

      <div className="connect-modal__sheet-wrap">
        <div className="connect-modal__sheet">
          <header className="connect-modal__header">
            <h2 className="connect-modal__title">Connect Cloud Account</h2>
            <button
              type="button"
              className="connect-modal__close"
              aria-label="close"
              onClick={handleClose}
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>

          <div className="connect-modal__content">
            <div className="connect-modal__provider-toggle" role="tablist" aria-label="Cloud provider">
              {PROVIDER_OPTIONS.map((providerOption) => {
                const isActive = providerOption.value === provider;
                return (
                  <button
                    key={providerOption.value}
                    type="button"
                    className={`connect-modal__provider-pill${isActive ? " is-active" : ""}`}
                    onClick={() => {
                      setProvider(providerOption.value);
                      setCredentialZone(getDefaultCredentialZone(providerOption.value));
                    }}
                    aria-pressed={isActive}
                  >
                    <span className={`connect-modal__provider-dot ${providerOption.dotClass}`} />
                    {providerOption.label}
                  </button>
                );
              })}
            </div>

            {!!CREDENTIAL_ZONES[provider]?.length && (
              <div className="connect-modal__field">
                <span className="connect-modal__label">구분</span>
                <div className="connect-modal__select-wrap">
                  <CustomSelect
                    size="md"
                    className="connect-modal__select"
                    ariaLabel="구분 선택"
                    value={credentialZone}
                    onChange={(value) => setCredentialZone(value as CredentialZoneCode)}
                    options={CREDENTIAL_ZONES[provider].map((zone) => ({
                      value: zone.value,
                      label: zone.label,
                    }))}
                  />
                  <span className="material-symbols-outlined connect-modal__select-caret">
                    keyboard_arrow_down
                  </span>
                </div>
              </div>
            )}

            <form className="connect-modal__form" onSubmit={handleSubmit}>
              <label className="connect-modal__field">
                <span className="connect-modal__label">Account Name</span>
                <input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="e.g. Production Server"
                  type="text"
                />
              </label>

              <label className="connect-modal__field">
                <span className="connect-modal__label">{isKtProvider ? "KT ID" : "Access Key ID"}</span>
                <div className="connect-modal__input-wrap">
                  <span className="material-symbols-outlined connect-modal__input-icon">vpn_key</span>
                  <input
                    value={accessKeyId}
                    onChange={(e) => {
                      setAccessKeyId(e.target.value);
                    }}
                    placeholder={isKtProvider ? "Enter your KT ID" : "Enter your Access Key ID"}
                    type="text"
                  />
                </div>
              </label>

              <label className="connect-modal__field">
                <div className="connect-modal__label-row">
                  <span className="connect-modal__label">{isKtProvider ? "KT Password" : "Secret Access Key"}</span>
                  <a href="#" className="connect-modal__link">
                    {isKtProvider ? "Use KT console login password" : "Where to find this?"}
                  </a>
                </div>
                <div className="connect-modal__input-wrap">
                  <span className="material-symbols-outlined connect-modal__input-icon">lock</span>
                  <input
                    value={secretAccessKey}
                    onChange={(e) => {
                      setSecretAccessKey(e.target.value);
                    }}
                    placeholder={isKtProvider ? "Enter your KT Password" : "Enter your Secret Key"}
                    type={showSecret ? "text" : "password"}
                  />
                  <button
                    type="button"
                    className="connect-modal__input-action"
                    aria-label={showSecret ? "hide secret key" : "show secret key"}
                    aria-pressed={showSecret}
                    onClick={() => setShowSecret((prev) => !prev)}
                  >
                    <span className="material-symbols-outlined">
                      {showSecret ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </label>

              <div className="connect-modal__actions">
                <button
                  type="submit"
                  className="connect-modal__submit connect-modal__submit--primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "계정 확인 후 연결 중..." : "계정 연결"}
                </button>
                <p className="connect-modal__term">
                  By connecting, you agree to our <a href="#">Terms of Service</a>.
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
