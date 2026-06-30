import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import { toText } from "../accountResourcesUtils";
import type { NcpServerRow } from "../accountResourcesTypes";

type AccessType = "read" | "write";

type Props = {
  open: boolean;
  nasName: string;
  nasVolumeInstanceNo: string;
  selectedVpcNo: string;
  vpcOptions: Array<{ value: string; label: string }>;
  isServerLoading: boolean;
  serverStatusMessage: string;
  rows: NcpServerRow[];
  accessByServerId: Record<string, AccessType>;
  isSubmitting: boolean;
  errorMessage: string;
  onVpcChange: (vpcNo: string) => void;
  onClose: () => void;
  onToggleAccess: (serverId: string, access: AccessType, checked: boolean) => void;
  onToggleAllAccess: (access: AccessType) => void;
  onSubmit: () => void;
};

export default function NasAccessControlModal({
  open,
  nasName,
  nasVolumeInstanceNo,
  selectedVpcNo,
  vpcOptions,
  isServerLoading,
  serverStatusMessage,
  rows,
  accessByServerId,
  isSubmitting,
  errorMessage,
  onVpcChange,
  onClose,
  onToggleAccess,
  onToggleAllAccess,
  onSubmit,
}: Props) {
  if (!open) return null;
  const vpcSelectOptions = vpcOptions.map((vpc) => ({ value: vpc.value, label: vpc.label }));

  return (
    <section
      className="account-resource-page__target-group-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="account-resource-page__target-group-modal account-resource-page__nas-access-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-resource-page__target-group-modal__header">
          <p className="account-resource-page__target-group-modal__title">NAS 서버 연결</p>
          <p className="account-resource-page__target-group-modal__meta">
            {nasName} / No. {nasVolumeInstanceNo}
          </p>
        </header>
        <p className="account-resource-page__target-group-modal__desc">서버별 읽기/쓰기 권한을 선택하세요.</p>
        {errorMessage ? <p className="network-resource-page__route-feedback is-error">{errorMessage}</p> : null}
        <label className="resource-page__control resource-page__control--inline" style={{ minWidth: 170, marginBottom: 10 }}>
          <span>VPC</span>
          <CustomSelect
            size="sm"
            className="resource-page__select"
            ariaLabel="NAS VPC 선택"
            value={selectedVpcNo}
            options={vpcSelectOptions}
            onChange={onVpcChange}
            disabled={isSubmitting}
          />
        </label>

        <div className="account-resource-page__target-group-modal__table-wrap account-resource-page__nas-access-modal__table-wrap">
          <table className="account-resource-page__target-group-modal__table account-resource-page__nas-access-modal__table">
            <thead>
              <tr>
                <th>서버 이름</th>
                <th>상태</th>
                <th
                  onClick={() => onToggleAllAccess("read")}
                  style={{ cursor: "pointer" }}
                  title="읽기 전체 선택/해제"
                >
                  읽기
                </th>
                <th
                  onClick={() => onToggleAllAccess("write")}
                  style={{ cursor: "pointer" }}
                  title="쓰기 전체 선택/해제"
                >
                  쓰기
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="network-resource-page__empty">
                    {!selectedVpcNo
                      ? "VPC를 먼저 선택해 주세요."
                      : serverStatusMessage
                        ? serverStatusMessage
                        : isServerLoading
                          ? (selectedVpcNo === "__all__" ? "전체 VPC 서버 조회 중..." : "서버 조회 중...")
                          : (selectedVpcNo === "__all__" ? "전체 VPC에서 조회된 서버가 없습니다." : "선택한 VPC에서 조회된 서버가 없습니다.")}
                  </td>
                </tr>
              ) : (
                rows.map((server) => {
                  const selected = accessByServerId[server.id];
                  return (
                    <tr key={server.id}>
                      <td title={toText(server.name, "-")}>{toText(server.name, "-")}</td>
                      <td>{toText(server.statusLabel || server.status, "-")}</td>
                      <td
                        onClick={() => {
                          if (isSubmitting) return;
                          onToggleAccess(server.id, "read", selected !== "read");
                        }}
                        style={{ cursor: isSubmitting ? "default" : "pointer" }}
                      >
                        <input
                          type="checkbox"
                          checked={selected === "read"}
                          disabled={isSubmitting}
                          onChange={(event) => onToggleAccess(server.id, "read", event.currentTarget.checked)}
                          aria-label={`${server.name} 읽기 권한`}
                        />
                      </td>
                      <td
                        onClick={() => {
                          if (isSubmitting) return;
                          onToggleAccess(server.id, "write", selected !== "write");
                        }}
                        style={{ cursor: isSubmitting ? "default" : "pointer" }}
                      >
                        <input
                          type="checkbox"
                          checked={selected === "write"}
                          disabled={isSubmitting}
                          onChange={(event) => onToggleAccess(server.id, "write", event.currentTarget.checked)}
                          aria-label={`${server.name} 쓰기 권한`}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <footer className="account-resource-page__target-group-modal__actions">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            취소
          </Button>
          <Button type="button" variant="secondary" size="sm" loading={isSubmitting} onClick={onSubmit}>
            연결
          </Button>
        </footer>
      </section>
    </section>
  );
}
