import Button from "../../../shared/components/ui/Button";
import { getStatusKind, toText } from "../accountResourcesUtils";

type ServerRow = {
  id: string;
  name: string;
  status: string;
  statusLabel?: string;
  isConnected: boolean;
};

type TargetGroupSummary = {
  name: string;
  no: string;
};

type Props = {
  open: boolean;
  targetGroup: TargetGroupSummary | null;
  rows: ServerRow[];
  selectedServerIds: Set<string>;
  isSubmitting: boolean;
  submitEnabled: boolean;
  errorMessage: string;
  onClose: () => void;
  onToggleServer: (serverId: string, checked: boolean) => void;
  onSubmit: () => void;
};

export default function TargetGroupConnectModal({
  open,
  targetGroup,
  rows,
  selectedServerIds,
  isSubmitting,
  submitEnabled,
  errorMessage,
  onClose,
  onToggleServer,
  onSubmit,
}: Props) {
  if (!open || !targetGroup) return null;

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
          <p className="account-resource-page__target-group-modal__title">
            Target Group 서버 연결
          </p>
          <p className="account-resource-page__target-group-modal__meta">
            {targetGroup.name} / No. {targetGroup.no}
          </p>
        </header>
        <p className="account-resource-page__target-group-modal__desc">연결할 서버를 선택하고 연결 버튼을 눌러 주세요.</p>
        {errorMessage ? <p className="network-resource-page__route-feedback is-error">{errorMessage}</p> : null}

        <div className="account-resource-page__target-group-modal__table-wrap">
          <table className="account-resource-page__target-group-modal__table">
            <thead>
              <tr>
                <th>선택</th>
                <th>서버 이름</th>
                <th>서버 ID</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="network-resource-page__empty">
                    연결 가능한 서버가 없습니다.
                  </td>
                </tr>
              ) : (
                rows.map((server) => {
                  const statusTextValue = toText(server.statusLabel || server.status, "-");
                  const statusKind = getStatusKind(server.isConnected ? "연결됨" : statusTextValue);
                  return (
                    <tr key={server.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedServerIds.has(server.id)}
                          disabled={isSubmitting}
                          onChange={(event) => onToggleServer(server.id, event.currentTarget.checked)}
                          aria-label={`${server.name} 선택`}
                        />
                      </td>
                      <td>{server.name}</td>
                      <td>{server.id}</td>
                      <td>
                        <span className={`resource-status resource-status--${statusKind}`}>
                          <span className="resource-status__dot" aria-hidden />
                          {server.isConnected ? "연결됨" : statusTextValue}
                        </span>
                      </td>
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
            disabled={!submitEnabled}
            onClick={onSubmit}
          >
            연결
          </Button>
        </footer>
      </section>
    </section>
  );
}
