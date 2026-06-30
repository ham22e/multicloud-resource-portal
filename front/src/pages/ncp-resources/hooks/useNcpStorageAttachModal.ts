import { useState } from "react";
import type { NcpStorageRow } from "../../account-resources/accountResourcesTypes";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  isStorageAttachSubmitting: boolean;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpStorageAttachModal({
  isStorageAttachSubmitting,
  showRouteMessage,
}: Params) {
  const [selectedStorageRowState, setSelectedStorageRow] = useState<NcpStorageRow | null>(null);
  const [openStorageAttachModal, setOpenStorageAttachModal] = useState(false);
  const [selectedStorageAttachVpcNoState, setSelectedStorageAttachVpcNo] = useState("");
  const [selectedStorageServerId, setSelectedStorageServerId] = useState("");
  const [storageAttachError, setStorageAttachError] = useState("");

  function openStorageAttachControlModal(vpcList: Array<{ vpcNo: string }>, targetRow?: NcpStorageRow) {
    const storageRow = targetRow ?? selectedStorageRowState;
    if (!storageRow) {
      showRouteMessage("warning", "스토리지를 먼저 선택해 주세요.");
      return;
    }

    setSelectedStorageRow(storageRow);
    const defaultVpcNo =
      selectedStorageAttachVpcNoState &&
      selectedStorageAttachVpcNoState !== "__all__" &&
      vpcList.some((vpc) => vpc.vpcNo === selectedStorageAttachVpcNoState)
        ? selectedStorageAttachVpcNoState
        : (vpcList[0]?.vpcNo ?? "__all__");
    setSelectedStorageAttachVpcNo(defaultVpcNo);
    setStorageAttachError("");
    setOpenStorageAttachModal(true);
  }

  function closeStorageAttachControlModal() {
    if (isStorageAttachSubmitting) return;
    setOpenStorageAttachModal(false);
    setStorageAttachError("");
  }

  function handleStorageVpcChange(nextVpcNo: string) {
    setSelectedStorageAttachVpcNo(nextVpcNo);
    setSelectedStorageServerId("");
  }

  return {
    selectedStorageRow: selectedStorageRowState,
    openStorageAttachModal,
    setOpenStorageAttachModal,
    selectedStorageAttachVpcNo: selectedStorageAttachVpcNoState,
    selectedStorageServerId,
    setSelectedStorageServerId,
    storageAttachError,
    setStorageAttachError,
    setSelectedStorageRow,
    openStorageAttachControlModal,
    closeStorageAttachControlModal,
    handleStorageVpcChange,
  };
}
