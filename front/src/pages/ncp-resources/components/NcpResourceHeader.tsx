import type { ChangeEvent, RefObject } from "react";
import { Link } from "react-router-dom";
import Button from "../../../shared/components/ui/Button";

type Props = {
  categoryLabel: string;
  title: string;
  showCmCreateButton: boolean;
  disableCreateCertificate: boolean;
  onCreateCertificate: () => void;
  showCreateButton: boolean;
  createButtonDisabled: boolean;
  createButtonLabel: string;
  onCreateResource: () => void;
  showTargetGroupExcelButton: boolean;
  targetGroupExcelDisabled: boolean;
  onTargetGroupExcelExport: () => void;
  showAcgRuleImportButton: boolean;
  acgRuleImportDisabled: boolean;
  onOpenAcgRuleImport: () => void;
  showServerActions: boolean;
  serverActionDisabled: boolean;
  isServerActionPending: boolean;
  isServerCredentialExporting: boolean;
  disableServerCredentialExport: boolean;
  disableServerLoginKeyManage: boolean;
  onServerStart: () => void;
  onServerStop: () => void;
  onExportServerCredential: () => void;
  onOpenServerLoginKeyManager: () => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onServerCredentialFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

export default function NcpResourceHeader({
  categoryLabel,
  title,
  showCmCreateButton,
  disableCreateCertificate,
  onCreateCertificate,
  showCreateButton,
  createButtonDisabled,
  createButtonLabel,
  onCreateResource,
  showTargetGroupExcelButton,
  targetGroupExcelDisabled,
  onTargetGroupExcelExport,
  showAcgRuleImportButton,
  acgRuleImportDisabled,
  onOpenAcgRuleImport,
  showServerActions,
  serverActionDisabled,
  isServerActionPending,
  isServerCredentialExporting,
  disableServerCredentialExport,
  disableServerLoginKeyManage,
  onServerStart,
  onServerStop,
  onExportServerCredential,
  onOpenServerLoginKeyManager,
  fileInputRef,
  onServerCredentialFileChange,
}: Props) {
  return (
    <>
      <header className="network-resource-page__header">
        <div>
          <p className="network-resource-page__breadcrumb">
            <Link to="/resources" className="network-resource-page__breadcrumb-back">← 리소스 관리</Link>
            <span className="network-resource-page__breadcrumb-sep"> / </span>
            <span className="network-resource-page__breadcrumb-current">{categoryLabel}</span>
          </p>
          <h1 className="network-resource-page__title">{title}</h1>
          <p className="network-resource-page__desc" />
          <div className="network-resource-page__header-actions">
            {showCmCreateButton ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="network-resource-page__create-btn"
                aria-label="Certificate 생성"
                disabled={disableCreateCertificate}
                onClick={onCreateCertificate}
              >
                Certificate 생성
              </Button>
            ) : null}
            {showCreateButton ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="network-resource-page__create-btn network-resource-page__create-btn--primary"
                aria-label="리소스 생성"
                disabled={createButtonDisabled}
                onClick={onCreateResource}
              >
                {createButtonLabel}
              </Button>
            ) : null}
            {showTargetGroupExcelButton ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="network-resource-page__create-btn"
                aria-label="Target Group 엑셀 저장"
                disabled={targetGroupExcelDisabled}
                onClick={onTargetGroupExcelExport}
              >
                엑셀 저장
              </Button>
            ) : null}
            {showAcgRuleImportButton ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="network-resource-page__create-btn"
                aria-label="ACG 규칙 일괄 등록"
                disabled={acgRuleImportDisabled}
                onClick={onOpenAcgRuleImport}
              >
                ACG 규칙 일괄 등록
              </Button>
            ) : null}
            {showServerActions ? (
              <div className="network-resource-page__server-action-group">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="network-resource-page__server-action-btn network-resource-page__server-action-btn--start"
                  onClick={onServerStart}
                  disabled={serverActionDisabled}
                >
                  {isServerActionPending ? "요청 중..." : "▶ 서버 시작"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="network-resource-page__server-action-btn network-resource-page__server-action-btn--stop"
                  onClick={onServerStop}
                  disabled={serverActionDisabled}
                >
                  {isServerActionPending ? "요청 중..." : "■ 서버 정지"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="network-resource-page__server-action-btn network-resource-page__server-action-btn--download"
                  disabled={disableServerLoginKeyManage}
                  onClick={onOpenServerLoginKeyManager}
                >
                  키 다운로드
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="network-resource-page__server-action-btn network-resource-page__server-action-btn--export"
                  disabled={disableServerCredentialExport}
                  onClick={onExportServerCredential}
                >
                  {isServerCredentialExporting ? "저장 중..." : "접속정보 저장"}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pem,.txt"
        hidden
        onChange={onServerCredentialFileChange}
      />
    </>
  );
}
