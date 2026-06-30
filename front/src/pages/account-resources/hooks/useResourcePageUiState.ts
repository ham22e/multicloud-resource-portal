import { useEffect, useState } from "react";

import type { NcpAcgRuleDirection } from "../../../features/network/types";
import type { ResourceMode } from "../../../shared/constants/resourceConfig";

type UseResourcePageUiStateProps = {
  mode: ResourceMode;
};

type UseResourcePageUiState = {
  activeAcgNoForRules: string;
  activeAcgRuleDirection: NcpAcgRuleDirection;
  selectedAcgRuleType: NcpAcgRuleDirection;
  setSelectedAcgRuleType: (direction: NcpAcgRuleDirection) => void;
  selectedAcgRuleAcgNo: string;
  setSelectedAcgRuleAcgNo: (no: string) => void;
  selectedAcgRuleDirection: NcpAcgRuleDirection;
  setSelectedAcgRuleDirection: (direction: NcpAcgRuleDirection) => void;
  expandedAcgNo: string;
  setExpandedAcgNo: (no: string) => void;
  expandedCdbNo: string;
  setExpandedCdbNo: (no: string) => void;
  selectedCdbNo: string;
  setSelectedCdbNo: (no: string) => void;
};

export default function useResourcePageUiState({ mode }: UseResourcePageUiStateProps): UseResourcePageUiState {
  const [selectedAcgRuleType, setSelectedAcgRuleType] = useState<NcpAcgRuleDirection>("INBND");
  const [selectedAcgRuleAcgNo, setSelectedAcgRuleAcgNo] = useState("");
  const [selectedAcgRuleDirection, setSelectedAcgRuleDirection] = useState<NcpAcgRuleDirection>("INBND");

  const [expandedAcgNo, setExpandedAcgNo] = useState("");
  const [expandedCdbNo, setExpandedCdbNo] = useState("");
  const [selectedCdbNo, setSelectedCdbNo] = useState("");

  const activeAcgNoForRules = mode === "acg" ? expandedAcgNo : selectedAcgRuleAcgNo;
  const activeAcgRuleDirection = mode === "acg" ? selectedAcgRuleType : selectedAcgRuleDirection;

  useEffect(() => {
    if (mode !== "acg") {
      setExpandedAcgNo("");
      setSelectedAcgRuleType("INBND");
    }

    if (mode !== "cdb") {
      setExpandedCdbNo("");
      setSelectedCdbNo("");
    }

    if (mode === "acg-rule") {
      setExpandedAcgNo("");
    }

    if (mode !== "acg-rule") {
      setSelectedAcgRuleAcgNo("");
      setSelectedAcgRuleDirection("INBND");
    }
  }, [mode]);

  return {
    activeAcgNoForRules,
    activeAcgRuleDirection,
    selectedAcgRuleType,
    setSelectedAcgRuleType,
    selectedAcgRuleAcgNo,
    setSelectedAcgRuleAcgNo,
    selectedAcgRuleDirection,
    setSelectedAcgRuleDirection,
    expandedAcgNo,
    setExpandedAcgNo,
    expandedCdbNo,
    setExpandedCdbNo,
    selectedCdbNo,
    setSelectedCdbNo,
  };
}
