import type { FormEvent, ReactNode } from "react";
import AcgRulePanel from "../../account-resources/components/AcgRulePanel";
import type { NcpAcgRuleFormState } from "../../account-resources/accountResourcesTypes";

type FeedbackKind = "success" | "error";

type AcgRuleRowLike = {
  accessControlGroupSequence?: unknown;
  protocolTypeCode?: unknown;
  protocolTypeName?: unknown;
  sourceValue?: unknown;
  ipBlock?: unknown;
  portRange?: unknown;
  accessControlGroupRuleDescription?: unknown;
};

type Props = {
  open: boolean;
  acgName: string;
  vpcName: string;
  missingSelection: boolean;
  selectedRuleType: "INBND" | "OTBND";
  onChangeRuleType: (direction: "INBND" | "OTBND") => void;
  ruleForm: NcpAcgRuleFormState;
  onChangeRuleForm: (next: NcpAcgRuleFormState) => void;
  canSubmit: boolean;
  addInProgress: boolean;
  feedbackKind?: FeedbackKind;
  feedbackMessage?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isLoadingRules: boolean;
  selectedRuleRows: AcgRuleRowLike[];
  loadingTextNode: ReactNode;
  onClose: () => void;
};

export default function NcpAcgRulePopup({
  open,
  acgName,
  vpcName,
  missingSelection,
  selectedRuleType,
  onChangeRuleType,
  ruleForm,
  onChangeRuleForm,
  canSubmit,
  addInProgress,
  feedbackKind,
  feedbackMessage,
  onSubmit,
  isLoadingRules,
  selectedRuleRows,
  loadingTextNode,
  onClose,
}: Props) {
  if (!open) return null;

  return (
    <section className="account-resource-page__acg-policy-popup-backdrop" onClick={onClose}>
      <section
        className="account-resource-page__acg-policy-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="acg-policy-popup-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-resource-page__acg-policy-popup__header">
          <div className="account-resource-page__acg-policy-popup__meta-wrap">
            <h3 className="account-resource-page__acg-policy-popup__title" id="acg-policy-popup-title">
              ACG 정책 설정
            </h3>
            <div className="account-resource-page__acg-policy-popup__meta-row">
              <div className="account-resource-page__acg-policy-popup__meta-item">
                <span className="account-resource-page__acg-policy-popup__meta-label">ACG명</span>
                <span className="account-resource-page__acg-policy-popup__meta-value">{acgName}</span>
              </div>
              <div className="account-resource-page__acg-policy-popup__meta-item">
                <span className="account-resource-page__acg-policy-popup__meta-label">VPC</span>
                <span className="account-resource-page__acg-policy-popup__meta-value">{vpcName}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="account-resource-page__acg-policy-popup__close"
            onClick={onClose}
            aria-label="팝업 닫기"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </header>
        {missingSelection ? (
          <p className="network-resource-page__permission-text">선택한 ACG를 찾을 수 없습니다.</p>
        ) : (
          <AcgRulePanel
            selectedRuleType={selectedRuleType}
            onChangeRuleType={onChangeRuleType}
            ruleForm={ruleForm}
            onChangeRuleForm={onChangeRuleForm}
            canSubmit={canSubmit}
            addInProgress={addInProgress}
            feedbackKind={feedbackKind}
            feedbackMessage={feedbackMessage}
            onSubmit={onSubmit}
            isLoadingRules={isLoadingRules}
            selectedRuleRows={selectedRuleRows}
            loadingTextNode={loadingTextNode}
          />
        )}
      </section>
    </section>
  );
}
