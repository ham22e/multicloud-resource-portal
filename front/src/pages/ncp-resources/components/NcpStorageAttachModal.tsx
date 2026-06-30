import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import type { NcpServerRow } from "../../account-resources/accountResourcesTypes";
import { toText } from "../../account-resources/accountResourcesUtils";

type Props = {
  open: boolean;
  storageName: string;
  errorMessage: string;
  serverStatusMessage: string;
  selectedVpcNo: string;
  vpcOptions: Array<{ value: string; label: string }>;
  isSubmitting: boolean;
  isServerLoading: boolean;
  rows: NcpServerRow[];
  selectedServerId: string;
  onChangeVpcNo: (vpcNo: string) => void;
  onChangeServerId: (serverId: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export default function NcpStorageAttachModal({
  open,
  storageName,
  errorMessage,
  serverStatusMessage,
  selectedVpcNo,
  vpcOptions,
  isSubmitting,
  isServerLoading,
  rows,
  selectedServerId,
  onChangeVpcNo,
  onChangeServerId,
  onClose,
  onSubmit,
}: Props) {
  if (!open) return null;
  const vpcSelectOptions = vpcOptions.map((option) => ({ value: option.value, label: option.label }));

  return (
    <section
      className="account-resource-page__target-group-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="account-resource-page__target-group-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-resource-page__target-group-modal__header">
          <p className="account-resource-page__target-group-modal__title">스토리지 서버 연결</p>
          <p className="account-resource-page__target-group-modal__meta">{storageName}</p>
        </header>
        <p className="account-resource-page__target-group-modal__desc">연결할 서버를 1개 선택해 주세요.</p>
        {errorMessage ? <p className="network-resource-page__route-feedback is-error">{errorMessage}</p> : null}
        <label className="resource-page__control resource-page__control--inline" style={{ minWidth: 170, marginBottom: 10 }}>
          <span>VPC</span>
          <CustomSelect
            size="sm"
            className="resource-page__select"
            ariaLabel="스토리지 연결 VPC 선택"
            value={selectedVpcNo}
            options={vpcSelectOptions}
            onChange={onChangeVpcNo}
            disabled={isSubmitting}
          />
        </label>
        <div className="account-resource-page__target-group-modal__table-wrap">
          <table className="account-resource-page__target-group-modal__table">
            <thead>
              <tr>
                <th>선택</th>
                <th>서버 이름</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="network-resource-page__empty">
                    {selectedVpcNo
                      ? serverStatusMessage
                        ? serverStatusMessage
                        : isServerLoading
                          ? (selectedVpcNo === "__all__" ? "전체 VPC 서버 조회 중..." : "서버 조회 중...")
                          : (selectedVpcNo === "__all__" ? "전체 VPC에서 조회된 서버가 없습니다." : "선택한 VPC에서 조회된 서버가 없습니다.")
                      : "VPC를 먼저 선택해 주세요."}
                  </td>
                </tr>
              ) : (
                rows.map((server) => {
                  const serverId = String(server.id).trim();
                  const checked = selectedServerId === serverId;
                  return (
                    <tr
                      key={serverId}
                      onClick={() => {
                        if (isSubmitting) return;
                        onChangeServerId(serverId);
                      }}
                      style={{ cursor: isSubmitting ? "default" : "pointer" }}
                    >
                      <td>
                        <input
                          type="radio"
                          name="storage-server-select"
                          checked={checked}
                          disabled={isSubmitting}
                          onChange={() => onChangeServerId(serverId)}
                          onClick={(event) => event.stopPropagation()}
                          aria-label={`${toText(server.name, "-")} 선택`}
                        />
                      </td>
                      <td>{toText(server.name, "-")}</td>
                      <td>{toText(server.statusLabel || server.status, "-")}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <footer className="account-resource-page__target-group-modal__actions">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            취소
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={isSubmitting}
            disabled={!selectedServerId || isSubmitting}
            onClick={onSubmit}
          >
            연결
          </Button>
        </footer>
      </section>
    </section>
  );
}
