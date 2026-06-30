import type { FormEvent, ReactNode } from "react";
import Button from "../../../shared/components/ui/Button";
import { toText } from "../accountResourcesUtils";

type RuleFormState = {
  protocolTypeCode: string;
  sourceData: string;
  portRange: string;
  ruleDescription: string;
};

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
  selectedRuleType: "INBND" | "OTBND";
  onChangeRuleType: (direction: "INBND" | "OTBND") => void;
  ruleForm: RuleFormState;
  onChangeRuleForm: (next: RuleFormState) => void;
  canSubmit: boolean;
  addInProgress: boolean;
  feedbackKind?: "success" | "error";
  feedbackMessage?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isLoadingRules: boolean;
  selectedRuleRows: AcgRuleRowLike[];
  loadingTextNode: ReactNode;
};

export default function AcgRulePanel({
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
}: Props) {
  return (
    <section className="account-resource-page__acg-panel">
      <div className="account-resource-page__acg-tabs" role="tablist" aria-label="ACG 규칙 방향">
        <button
          type="button"
          className={`resource-page__acg-tab ${selectedRuleType === "INBND" ? "is-active" : ""}`}
          onClick={() => onChangeRuleType("INBND")}
          role="tab"
          aria-selected={selectedRuleType === "INBND"}
        >
          Inbound
        </button>
        <button
          type="button"
          className={`resource-page__acg-tab ${selectedRuleType === "OTBND" ? "is-active" : ""}`}
          onClick={() => onChangeRuleType("OTBND")}
          role="tab"
          aria-selected={selectedRuleType === "OTBND"}
        >
          Outbound
        </button>
      </div>
      <div className="account-resource-page__acg-form-wrap">
        <form className="account-resource-page__acg-form" onSubmit={onSubmit}>
          <label className="resource-page__control">
            <span>Protocol</span>
            <input
              placeholder="TCP"
              value={ruleForm.protocolTypeCode}
              onChange={(e) => onChangeRuleForm({ ...ruleForm, protocolTypeCode: e.target.value })}
            />
          </label>

          <label className="resource-page__control">
            <span>Source</span>
            <input
              placeholder="예: 0.0.0.0/0"
              value={ruleForm.sourceData}
              onChange={(e) => onChangeRuleForm({ ...ruleForm, sourceData: e.target.value })}
            />
          </label>

          <label className="resource-page__control">
            <span>Port</span>
            <input
              placeholder="-"
              value={ruleForm.portRange}
              onChange={(e) => onChangeRuleForm({ ...ruleForm, portRange: e.target.value })}
            />
          </label>

          <label className="resource-page__control account-resource-page__acg-description">
            <span>Desc</span>
            <input
              placeholder="설명"
              value={ruleForm.ruleDescription}
              onChange={(e) => onChangeRuleForm({ ...ruleForm, ruleDescription: e.target.value })}
            />
          </label>
          <div className="account-resource-page__acg-form-actions">
            <Button
              className="resource-page__acg-submit"
              type="submit"
              variant="secondary"
              size="sm"
              disabled={!canSubmit || addInProgress}
            >
	              {addInProgress ? "저장중..." : "Create Rule"}
	            </Button>
	          </div>
	        </form>
	      </div>

      {feedbackMessage ? (
        <p
          className={`account-resource-page__acg-feedback ${
            feedbackKind === "error" ? "is-error" : "is-success"
          }`}
          role={feedbackKind === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {feedbackMessage}
        </p>
      ) : null}

      <div className="account-resource-page__acg-rules">
        <div className="account-resource-page__acg-rules-title-row">
          <p className="account-resource-page__acg-rules-title">규칙 목록</p>
          <p className="account-resource-page__acg-rules-count">
            {isLoadingRules ? "조회 중..." : `${selectedRuleRows.length}개`}
          </p>
        </div>
        {isLoadingRules ? loadingTextNode : selectedRuleRows.length === 0 ? (
          <div className="account-resource-page__acg-empty">
            <p className="account-resource-page__acg-empty-title">등록된 규칙이 없습니다.</p>
            <p className="account-resource-page__acg-empty-sub">필요한 규칙을 위에서 먼저 추가해 주세요.</p>
          </div>
        ) : (
          <div className="account-resource-page__acg-rule-table-wrap">
            <table className="account-resource-page__acg-rule-table">
              <thead>
                <tr>
                  <th>Protocol</th>
                  <th>Source</th>
                  <th>Port</th>
                  <th>설명</th>
                </tr>
              </thead>
              <tbody>
                {selectedRuleRows.map((rule, idx) => (
                  <tr
                    key={`${selectedRuleType}-${idx}-${toText(rule.accessControlGroupSequence, "seq")}-${toText(rule.protocolTypeCode)}`}
                  >
                    <td>
                      <span className="account-resource-page__acg-protocol-chip">
                        {toText(rule.protocolTypeName || rule.protocolTypeCode || "-")}
                      </span>
                    </td>
                    <td className="account-resource-page__acg-value-cell">
                      {toText(rule.sourceValue || rule.ipBlock || "-")}
                    </td>
                    <td>{toText(rule.portRange, "-")}</td>
                    <td>{toText(rule.accessControlGroupRuleDescription, "-")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
