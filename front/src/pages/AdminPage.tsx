import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuthRole, getAuthUsername } from "../shared/lib/storage";
import {
  listPendingUsers,
  listAllUsers,
  approveUser,
  rejectUser,
  suspendUser,
  activateUser,
  grantAdmin,
  revokeAdmin,
  updateUser,
  changePassword,
  type AdminUser,
} from "../features/admin/api";
import Button from "../shared/components/ui/Button";
import Input from "../shared/components/ui/Input";
import Toast from "../shared/components/ui/Toast";
import "./AdminPage.css";

type Tab = "pending" | "all";

const STATUS_LABEL: Record<string, string> = {
  pending: "대기",
  active: "활성",
  rejected: "거부",
  suspended: "정지",
};

const ROLE_LABEL: Record<string, string> = {
  user: "일반",
  admin: "관리자",
  superadmin: "최고관리자",
};

export default function AdminPage() {
  const navigate = useNavigate();
  const role = getAuthRole();
  const myUsername = getAuthUsername();

  const [tab, setTab] = useState<Tab>("pending");
  const [pendingUsers, setPendingUsers] = useState<AdminUser[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionPending, setActionPending] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "error" } | null>(null);

  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAffiliation, setEditAffiliation] = useState("");
  const [editPending, setEditPending] = useState(false);

  const [pwTarget, setPwTarget] = useState<AdminUser | null>(null);
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwPending, setPwPending] = useState(false);

  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperadmin = role === "superadmin";

  useEffect(() => {
    if (!isAdmin) {
      navigate("/accounts", { replace: true });
    }
  }, [isAdmin, navigate]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pending, all] = await Promise.all([listPendingUsers(), listAllUsers()]);
      setPendingUsers(pending);
      setAllUsers(all);
    } catch (err: any) {
      setToast({ message: err?.message ?? "데이터를 불러오지 못했습니다.", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      void loadData();
    }
  }, [isAdmin, loadData]);

  function openEdit(u: AdminUser) {
    setEditTarget(u);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditAffiliation(u.affiliation ?? "");
  }

  function closeEdit() {
    setEditTarget(null);
    setEditName("");
    setEditEmail("");
    setEditAffiliation("");
  }

  async function handleEditSave() {
    if (!editTarget) return;
    setEditPending(true);
    try {
      const res = await updateUser(editTarget.id, {
        name:        editName.trim()  || undefined,
        email:       editEmail.trim().toLowerCase() || undefined,
        affiliation: editAffiliation.trim() !== (editTarget.affiliation ?? "") ? editAffiliation.trim() : undefined,
      });
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success) {
        closeEdit();
        await loadData();
      }
    } catch (err: any) {
      setToast({ message: err?.message ?? "수정에 실패했습니다.", variant: "error" });
    } finally {
      setEditPending(false);
    }
  }

  function openPwModal(u: AdminUser) {
    setPwTarget(u);
    setPwNew("");
    setPwConfirm("");
    setPwError("");
  }

  function closePwModal() {
    setPwTarget(null);
    setPwNew("");
    setPwConfirm("");
    setPwError("");
  }

  async function handlePwSave() {
    if (!pwTarget) return;

    if (pwNew.length < 8 || !/[!@#$%^&*(),.?":{}|<>]/.test(pwNew)) {
      setPwError("비밀번호는 8자 이상이며 특수문자를 포함해야 합니다.");
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setPwPending(true);
    setPwError("");
    try {
      const res = await changePassword(pwTarget.id, pwNew);
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success) closePwModal();
    } catch (err: any) {
      setToast({ message: err?.message ?? "비밀번호 변경에 실패했습니다.", variant: "error" });
    } finally {
      setPwPending(false);
    }
  }

  async function doAction(id: number, action: () => Promise<{ success: boolean; message: string }>) {
    setActionPending(id);
    try {
      const res = await action();
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success) await loadData();
    } catch (err: any) {
      setToast({ message: err?.message ?? "요청에 실패했습니다.", variant: "error" });
    } finally {
      setActionPending(null);
    }
  }

  if (!isAdmin) return null;

  const users = tab === "pending" ? pendingUsers : allUsers;

  return (
    <div className="admin-page">
      <div className="admin-page__header">
        <h1 className="admin-page__title">사용자 관리</h1>
        <Button size="sm" variant="secondary" onClick={() => void loadData()} disabled={loading}>
          새로고침
        </Button>
      </div>

      <div className="admin-page__tabs">
        <button
          type="button"
          className={`admin-page__tab${tab === "pending" ? " is-active" : ""}`}
          onClick={() => setTab("pending")}
        >
          승인 대기
          {pendingUsers.length > 0 && (
            <span className="admin-page__tab-badge">{pendingUsers.length}</span>
          )}
        </button>
        <button
          type="button"
          className={`admin-page__tab${tab === "all" ? " is-active" : ""}`}
          onClick={() => setTab("all")}
        >
          전체 사용자
        </button>
      </div>

      {loading ? (
        <p className="admin-page__loading">로딩 중...</p>
      ) : users.length === 0 ? (
        <p className="admin-page__empty">
          {tab === "pending" ? "승인 대기 중인 사용자가 없습니다." : "사용자가 없습니다."}
        </p>
      ) : (
        <div className="admin-page__table-wrap">
          <table className="admin-page__table">
            <thead>
              <tr>
                <th>아이디</th>
                <th>이름</th>
                <th>이메일</th>
                <th>소속</th>
                {tab === "all" && <th>역할</th>}
                <th>상태</th>
                <th>가입일</th>
                <th>작업</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isBusy = actionPending === u.id;
                const isMe = u.username === myUsername;
                const isSuperadminRow = u.role === "superadmin";

                return (
                  <tr key={u.id} className={isMe ? "admin-page__row--me" : undefined}>
                    <td className="admin-page__cell-username">
                      {u.username}
                      {isMe && <span className="admin-page__me-badge">나</span>}
                    </td>
                    <td>{u.name}</td>
                    <td className="admin-page__cell-email">{u.email}</td>
                    <td className="admin-page__cell-affiliation">{u.affiliation || "-"}</td>
                    {tab === "all" && (
                      <td>
                        <span className={`admin-page__role-badge admin-page__role-badge--${u.role}`}>
                          {ROLE_LABEL[u.role] ?? u.role}
                        </span>
                      </td>
                    )}
                    <td>
                      <span className={`admin-page__status-badge admin-page__status-badge--${u.status}`}>
                        {STATUS_LABEL[u.status] ?? u.status}
                      </span>
                    </td>
                    <td className="admin-page__cell-date">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString("ko-KR") : "-"}
                    </td>
                    <td className="admin-page__actions">
                      {tab === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={isBusy}
                            onClick={() => doAction(u.id, () => approveUser(u.id))}
                          >
                            승인
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => doAction(u.id, () => rejectUser(u.id))}
                          >
                            거부
                          </Button>
                        </>
                      )}

                      {tab === "all" && !isSuperadminRow && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => openEdit(u)}
                          >
                            수정
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => openPwModal(u)}
                          >
                            비밀번호
                          </Button>
                        </>
                      )}

                      {tab === "all" && !isSuperadminRow && !isMe && (
                        <>
                          {isSuperadmin && u.role === "user" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => doAction(u.id, () => grantAdmin(u.id))}
                            >
                              관리자 부여
                            </Button>
                          )}
                          {isSuperadmin && u.role === "admin" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => doAction(u.id, () => revokeAdmin(u.id))}
                            >
                              권한 회수
                            </Button>
                          )}
                          {u.status === "active" && (
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={isBusy}
                              onClick={() => doAction(u.id, () => suspendUser(u.id))}
                            >
                              정지
                            </Button>
                          )}
                          {u.status === "suspended" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => doAction(u.id, () => activateUser(u.id))}
                            >
                              정지 해제
                            </Button>
                          )}
                          {u.status === "rejected" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => doAction(u.id, () => approveUser(u.id))}
                            >
                              승인
                            </Button>
                          )}
                        </>
                      )}

                      {tab === "all" && (isSuperadminRow || isMe) && (
                        <span className="admin-page__no-action">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editTarget && (
        <div className="admin-edit-modal__backdrop" onClick={closeEdit} role="presentation">
          <div
            className="admin-edit-modal__box"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="admin-edit-modal__title">사용자 수정: {editTarget.username}</h2>
            <div className="admin-edit-modal__fields">
              <Input label="이름" value={editName} onChange={(e) => setEditName(e.target.value)} />
              <Input label="이메일" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} type="email" />
              <Input label="소속" value={editAffiliation} onChange={(e) => setEditAffiliation(e.target.value)} placeholder="예: 인프라팀 (선택)" />
            </div>
            <div className="admin-edit-modal__actions">
              <Button size="sm" variant="ghost" onClick={closeEdit} disabled={editPending}>취소</Button>
              <Button size="sm" onClick={handleEditSave} loading={editPending} disabled={editPending}>저장</Button>
            </div>
          </div>
        </div>
      )}

      {pwTarget && (
        <div className="admin-edit-modal__backdrop" onClick={closePwModal} role="presentation">
          <div
            className="admin-edit-modal__box"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="admin-edit-modal__title">비밀번호 변경: {pwTarget.username}</h2>
            <div className="admin-edit-modal__fields">
              <Input
                label="새 비밀번호"
                type="password"
                value={pwNew}
                onChange={(e) => { setPwNew(e.target.value); setPwError(""); }}
                placeholder="8자 이상, 특수문자 포함"
              />
              <Input
                label="비밀번호 확인"
                type="password"
                value={pwConfirm}
                onChange={(e) => { setPwConfirm(e.target.value); setPwError(""); }}
                placeholder="동일한 비밀번호 입력"
              />
              {pwError && <p className="admin-edit-modal__error">{pwError}</p>}
            </div>
            <div className="admin-edit-modal__actions">
              <Button size="sm" variant="ghost" onClick={closePwModal} disabled={pwPending}>취소</Button>
              <Button size="sm" onClick={handlePwSave} loading={pwPending} disabled={pwPending}>변경하기</Button>
            </div>
          </div>
        </div>
      )}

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
