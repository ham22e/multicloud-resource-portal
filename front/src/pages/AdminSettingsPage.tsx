import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuthRole } from "../shared/lib/storage";
import {
  getServerSpecStatus,
  refreshServerSpec,
  type ServerSpecStatus,
} from "../features/admin/api";
import Button from "../shared/components/ui/Button";
import Toast from "../shared/components/ui/Toast";
import "./AdminSettingsPage.css";

export default function AdminSettingsPage() {
  const navigate = useNavigate();
  const isSuperadmin = getAuthRole() === "superadmin";

  const [specStatus, setSpecStatus] = useState<ServerSpecStatus | null>(null);
  const [specRefreshPending, setSpecRefreshPending] = useState(false);

  const [toast, setToast] = useState<{ message: string; variant: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!isSuperadmin) {
      navigate("/admin", { replace: true });
      return;
    }
    getServerSpecStatus()
      .then((res) => setSpecStatus(res))
      .catch(() => {});
  }, [isSuperadmin, navigate]);

  async function handleSpecRefresh() {
    setSpecRefreshPending(true);
    try {
      const res = await refreshServerSpec();
      setToast({ message: res.message, variant: res.success ? "success" : "error" });
      if (res.success) {
        const status = await getServerSpecStatus();
        setSpecStatus(status);
      }
    } catch (err: unknown) {
      setToast({ message: (err as Error)?.message ?? "스펙 갱신에 실패했습니다.", variant: "error" });
    } finally {
      setSpecRefreshPending(false);
    }
  }

  if (!isSuperadmin) return null;

  return (
    <div className="admin-settings-page">
      <div className="admin-settings-page__header">
        <h1 className="admin-settings-page__title">시스템 설정</h1>
      </div>

      <div className="admin-config-section">
        <h2 className="admin-config-section__title">NCP 서버 스펙 갱신</h2>
        <p className="admin-config-section__desc">
          NCP에서 지원하는 KVM 서버 스펙 목록을 조회하여 갱신합니다. 등록된 NCP 계정이 필요합니다.
        </p>
        <div className="admin-config-section__row">
          <span className="admin-config-section__label">현재 스펙 수</span>
          <span className={`admin-config-section__status ${specStatus?.exists ? "is-set" : "is-unset"}`}>
            {specStatus === null
              ? "확인 중..."
              : specStatus.exists
                ? `${specStatus.spec_count}개 조합`
                : "미갱신"}
          </span>
          {specStatus?.updated_at && (
            <span className="admin-config-section__muted" style={{ marginLeft: 8 }}>
              ({new Date(specStatus.updated_at).toLocaleString("ko-KR")} 갱신)
            </span>
          )}
        </div>
        <div>
          <Button size="sm" onClick={handleSpecRefresh} loading={specRefreshPending} disabled={specRefreshPending}>
            스펙 갱신
          </Button>
        </div>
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
