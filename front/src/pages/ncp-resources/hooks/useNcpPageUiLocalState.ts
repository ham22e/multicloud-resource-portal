import { useRef, useState } from "react";
import type { NcpAcgRuleFormState, NcpSubaccountRow } from "../../account-resources/accountResourcesTypes";

export type NcpNksDetailTab = "detail" | "nodepool" | "node" | "access";

export default function useNcpPageUiLocalState() {
  const [subaccountPolicyPopup, setSubaccountPolicyPopup] = useState<NcpSubaccountRow | null>(null);
  const [isServerCredentialExporting, setIsServerCredentialExporting] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [isNasAccessSubmitting, setIsNasAccessSubmitting] = useState(false);
  const [isStorageAttachSubmitting, setIsStorageAttachSubmitting] = useState(false);
  const serverCredentialFileInputRef = useRef<HTMLInputElement>(null);
  const [ruleForm, setRuleForm] = useState<NcpAcgRuleFormState>({
    protocolTypeCode: "TCP",
    sourceData: "",
    portRange: "-",
    ruleDescription: "",
  });
  const [manualConnectedNatIds, setManualConnectedNatIds] = useState(new Set<string>());
  const [expandedLoadBalancerNo, setExpandedLoadBalancerNo] = useState("");
  const [expandedNksNo, setExpandedNksNo] = useState("");
  const [nksDetailTab, setNksDetailTab] = useState<NcpNksDetailTab>("detail");

  return {
    subaccountPolicyPopup,
    setSubaccountPolicyPopup,
    isServerCredentialExporting,
    setIsServerCredentialExporting,
    isManualRefreshing,
    setIsManualRefreshing,
    isNasAccessSubmitting,
    setIsNasAccessSubmitting,
    isStorageAttachSubmitting,
    setIsStorageAttachSubmitting,
    serverCredentialFileInputRef,
    ruleForm,
    setRuleForm,
    manualConnectedNatIds,
    setManualConnectedNatIds,
    expandedLoadBalancerNo,
    setExpandedLoadBalancerNo,
    expandedNksNo,
    setExpandedNksNo,
    nksDetailTab,
    setNksDetailTab,
  };
}
