import { useEffect, useState } from "react";
import Button from "../../../shared/components/ui/Button";
import Input from "../../../shared/components/ui/Input";
import Toast from "../../../shared/components/ui/Toast";
import { getProfile, updateProfile, changePassword } from "../api";
import "./ProfileModal.css";

type Props = {
  open: boolean;
  username: string;
  onClose: () => void;
  onNameUpdated: (name: string) => void;
};

export default function ProfileModal({ open, username, onClose, onNameUpdated }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [profilePending, setProfilePending] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPwConfirm, setNewPwConfirm] = useState("");
  const [pwPending, setPwPending] = useState(false);

  const [toast, setToast] = useState<{ message: string; variant: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!open) return;

    setLoadingProfile(true);
    getProfile()
      .then((res) => {
        if (res.success && res.user) {
          setName(res.user.name);
          setEmail(res.user.email);
          setAffiliation(res.user.affiliation);
        }
      })
      .catch(() => {
        setToast({ message: "프로필 정보를 불러오지 못했습니다.", variant: "error" });
      })
      .finally(() => setLoadingProfile(false));
  }, [open]);

  if (!open) return null;

  async function handleProfileSave() {
    const trimmedName        = name.trim();
    const trimmedEmail       = email.trim().toLowerCase();
    const trimmedAffiliation = affiliation.trim();

    setProfilePending(true);
    try {
      const res = await updateProfile({
        name:        trimmedName        || undefined,
        email:       trimmedEmail       || undefined,
        affiliation: trimmedAffiliation,
      });
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success && res.user) {
        setName(res.user.name);
        setEmail(res.user.email);
        setAffiliation(res.user.affiliation ?? "");
        onNameUpdated(res.user.name);
      }
    } catch (err: any) {
      setToast({ message: err?.message ?? "수정에 실패했습니다.", variant: "error" });
    } finally {
      setProfilePending(false);
    }
  }

  async function handlePasswordChange() {
    if (!currentPw || !newPw || !newPwConfirm) {
      setToast({ message: "모든 비밀번호 항목을 입력해주세요.", variant: "error" });
      return;
    }
    setPwPending(true);
    try {
      const res = await changePassword({
        current_password:      currentPw,
        new_password:          newPw,
        new_password_confirm:  newPwConfirm,
      });
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success) {
        setCurrentPw("");
        setNewPw("");
        setNewPwConfirm("");
      }
    } catch (err: any) {
      setToast({ message: err?.message ?? "비밀번호 변경에 실패했습니다.", variant: "error" });
    } finally {
      setPwPending(false);
    }
  }

  return (
    <div className="profile-modal__backdrop" onClick={onClose} role="presentation">
      <div
        className="profile-modal__box"
        role="dialog"
        aria-modal="true"
        aria-label="내 프로필"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="profile-modal__header">
          <h2 className="profile-modal__title">내 프로필</h2>
          <button type="button" className="profile-modal__close" onClick={onClose} aria-label="닫기">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <section className="profile-modal__section">
          <p className="profile-modal__section-title">기본 정보</p>
          <div className="profile-modal__row">
            <span className="profile-modal__label">아이디</span>
            <span className="profile-modal__value profile-modal__value--muted">{username}</span>
          </div>
          {loadingProfile ? (
            <p className="profile-modal__loading">불러오는 중...</p>
          ) : (
            <>
              <Input label="이름" value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="소속" value={affiliation} onChange={(e) => setAffiliation(e.target.value)} placeholder="예: 인프라팀 (선택)" />
              <Input label="이메일" value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
            </>
          )}
          <div className="profile-modal__actions">
            <Button size="sm" onClick={handleProfileSave} loading={profilePending} disabled={profilePending || loadingProfile}>
              저장
            </Button>
          </div>
        </section>

        <div className="profile-modal__divider" />

        <section className="profile-modal__section">
          <p className="profile-modal__section-title">비밀번호 변경</p>
          <Input
            label="현재 비밀번호"
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            type="password"
            autoComplete="current-password"
          />
          <Input
            label="새 비밀번호"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            type="password"
            autoComplete="new-password"
            helperText="최소 8자, 특수문자 1개 이상"
          />
          <Input
            label="새 비밀번호 확인"
            value={newPwConfirm}
            onChange={(e) => setNewPwConfirm(e.target.value)}
            type="password"
            autoComplete="new-password"
          />
          <div className="profile-modal__actions">
            <Button size="sm" onClick={handlePasswordChange} loading={pwPending} disabled={pwPending}>
              변경
            </Button>
          </div>
        </section>
      </div>

      <Toast
        open={Boolean(toast)}
        message={toast?.message ?? ""}
        variant={toast?.variant ?? "info"}
        onClose={() => setToast(null)}
        durationMs={3000}
      />
    </div>
  );
}
