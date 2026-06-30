import type { Dispatch, FormEvent, SetStateAction } from "react";
import { ApiError } from "../../../shared/api/client";
import { normalizeApiError } from "../../../features/network/api/shared";
import type { NcpAcgRuleDirection } from "../../../features/network/types";
import type {
  AnyResourceRow,
  NcpAcgRuleFormState,
} from "../../account-resources/accountResourcesTypes";

type AcgRuleFeedback = {
  kind: "success" | "error";
  message: string;
} | null;

type SelectedAcgMeta = {
  accessControlGroupName?: string | null;
} | null;

type RulePayload = {
  regionCode: string;
  vpcName: string;
  acgName: string;
  rules: Array<{
    protocolTypeCode: string;
    sourceData: string;
    portRange: string;
    acgRuleDescription: string;
  }>;
};

type Params = {
  mode: string;
  expandedAcgNo: string;
  regionCode: string;
  acgPolicyVpcName: string;
  ruleForm: NcpAcgRuleFormState;
  selectedAcgRuleType: NcpAcgRuleDirection;
  hasAcgPolicyContext: boolean;
  canSubmitAcgRule: boolean;
  isSubmitting: boolean;
  selectedAcgMeta: SelectedAcgMeta;
  setExpandedAcgNo: (value: string) => void;
  clearRouteActionMessage: () => void;
  setAcgRuleFeedback: (value: AcgRuleFeedback) => void;
  setSelectedAcgRuleType: (value: NcpAcgRuleDirection) => void;
  setRuleForm: Dispatch<SetStateAction<NcpAcgRuleFormState>>;
  addAcgInboundRule: (payload: RulePayload) => Promise<unknown>;
  addAcgOutboundRule: (payload: RulePayload) => Promise<unknown>;
  refetchInboundRules: () => Promise<unknown>;
  refetchOutboundRules: () => Promise<unknown>;
};

const DEFAULT_RULE_FORM: NcpAcgRuleFormState = {
  protocolTypeCode: "TCP",
  sourceData: "",
  portRange: "-",
  ruleDescription: "",
};

export default function useNcpAcgRuleActions({
  mode,
  expandedAcgNo,
  regionCode,
  acgPolicyVpcName,
  ruleForm,
  selectedAcgRuleType,
  hasAcgPolicyContext,
  canSubmitAcgRule,
  isSubmitting,
  selectedAcgMeta,
  setExpandedAcgNo,
  clearRouteActionMessage,
  setAcgRuleFeedback,
  setSelectedAcgRuleType,
  setRuleForm,
  addAcgInboundRule,
  addAcgOutboundRule,
  refetchInboundRules,
  refetchOutboundRules,
}: Params) {
  function resetRuleEditor() {
    setSelectedAcgRuleType("INBND");
    setRuleForm(DEFAULT_RULE_FORM);
  }

  function handleAcgRowClick(row: AnyResourceRow, _idx: number) {
    if (mode !== "acg") return;
    setExpandedAcgNo(expandedAcgNo === row.id ? "" : row.id);
    clearRouteActionMessage();
    setAcgRuleFeedback(null);
    setSelectedAcgRuleType("INBND");
    setRuleForm((prev) => ({
      ...prev,
      protocolTypeCode: prev.protocolTypeCode || "TCP",
      sourceData: "",
      portRange: "-",
      ruleDescription: "",
    }));
  }

  function closeAcgPolicyPopup() {
    setExpandedAcgNo("");
    clearRouteActionMessage();
    setAcgRuleFeedback(null);
    resetRuleEditor();
  }

  function handleAcgRuleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!hasAcgPolicyContext || !selectedAcgMeta?.accessControlGroupName) {
      setAcgRuleFeedback({
        kind: "error",
        message: "해당 ACG를 찾을 수 없습니다.",
      });
      return;
    }

    const payload: RulePayload = {
      regionCode,
      vpcName: acgPolicyVpcName,
      acgName: selectedAcgMeta.accessControlGroupName,
      rules: [
        {
          protocolTypeCode: ruleForm.protocolTypeCode.trim(),
          sourceData: ruleForm.sourceData.trim(),
          portRange: ruleForm.portRange.trim() || "-",
          acgRuleDescription: ruleForm.ruleDescription.trim(),
        },
      ],
    };

    const submitAction =
      selectedAcgRuleType === "INBND" ? addAcgInboundRule : addAcgOutboundRule;

    if (!canSubmitAcgRule) {
      clearRouteActionMessage();
      setAcgRuleFeedback({
        kind: "error",
        message: "Protocol과 Source를 입력해 주세요.",
      });
      return;
    }

    void (async () => {
      try {
        clearRouteActionMessage();
        await submitAction(payload);
        const refetchRules =
          selectedAcgRuleType === "INBND" ? refetchInboundRules : refetchOutboundRules;
        void Promise.resolve(refetchRules()).catch(() => undefined);
        setAcgRuleFeedback({
          kind: "success",
          message: "규칙이 추가되었습니다.",
        });
        resetRuleEditor();
      } catch (error) {
        clearRouteActionMessage();
        const fallbackMessage = "ACG 규칙 등록에 실패했습니다.";
        if (error instanceof ApiError) {
          setAcgRuleFeedback({
            kind: "error",
            message: normalizeApiError(error) || error.message || fallbackMessage,
          });
        } else if (error instanceof Error) {
          setAcgRuleFeedback({
            kind: "error",
            message: error.message || fallbackMessage,
          });
        } else {
          setAcgRuleFeedback({
            kind: "error",
            message: fallbackMessage,
          });
        }
      }
    })();
  }

  return {
    handleAcgRowClick,
    closeAcgPolicyPopup,
    handleAcgRuleSubmit,
  };
}
