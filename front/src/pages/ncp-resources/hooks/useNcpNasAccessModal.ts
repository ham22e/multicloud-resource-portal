import { useState } from "react";
import type { NcpNasRow, NcpServerRow } from "../../account-resources/accountResourcesTypes";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  isNasAccessSubmitting: boolean;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpNasAccessModal({
  isNasAccessSubmitting,
  showRouteMessage,
}: Params) {
  const [openNasAccessModal, setOpenNasAccessModal] = useState(false);
  const [selectedNasRowState, setSelectedNasRow] = useState<NcpNasRow | null>(null);
  const [selectedNasAttachVpcNoState, setSelectedNasAttachVpcNo] = useState("");
  const [nasAccessByServerIdState, setNasAccessByServerId] = useState<Record<string, "read" | "write">>({});
  const [nasAccessError, setNasAccessError] = useState("");

  function openNasAccessControlModal(vpcList: Array<{ vpcNo: string }>, targetRow?: NcpNasRow) {
    const nasRow = targetRow ?? selectedNasRowState;
    if (!nasRow) {
      showRouteMessage("warning", "NAS를 먼저 선택해 주세요.");
      return;
    }

    setSelectedNasRow(nasRow);
    const defaultVpcNo =
      selectedNasAttachVpcNoState &&
      selectedNasAttachVpcNoState !== "__all__" &&
      vpcList.some((vpc) => vpc.vpcNo === selectedNasAttachVpcNoState)
        ? selectedNasAttachVpcNoState
        : (vpcList[0]?.vpcNo ?? "__all__");
    setSelectedNasAttachVpcNo(defaultVpcNo);
    setNasAccessError("");
    setNasAccessByServerId({});
    setOpenNasAccessModal(true);
  }

  function closeNasAccessControlModal() {
    if (isNasAccessSubmitting) return;
    setOpenNasAccessModal(false);
    setNasAccessError("");
  }

  function handleNasVpcChange(nextVpcNo: string) {
    setSelectedNasAttachVpcNo(nextVpcNo);
    setNasAccessByServerId({});
  }

  function toggleNasAccess(serverId: string, access: "read" | "write", checked: boolean) {
    setNasAccessByServerId((prev) => {
      const next = { ...prev };
      if (!checked) {
        delete next[serverId];
        return next;
      }
      next[serverId] = access;
      return next;
    });
  }

  function toggleAllNasAccess(rows: NcpServerRow[], access: "read" | "write") {
    const isAllSelectedAsAccess = rows.every((server) => nasAccessByServerIdState[server.id] === access);

    if (isAllSelectedAsAccess) {
      setNasAccessByServerId((prev) => {
        const next = { ...prev };
        for (const server of rows) {
          if (next[server.id] === access) delete next[server.id];
        }
        return next;
      });
      return;
    }

    setNasAccessByServerId((prev) => {
      const next = { ...prev };
      for (const server of rows) {
        next[server.id] = access;
      }
      return next;
    });
  }

  return {
    openNasAccessModal,
    setOpenNasAccessModal,
    selectedNasRow: selectedNasRowState,
    setSelectedNasRow,
    selectedNasAttachVpcNo: selectedNasAttachVpcNoState,
    nasAccessByServerId: nasAccessByServerIdState,
    setNasAccessByServerId,
    nasAccessError,
    setNasAccessError,
    openNasAccessControlModal,
    closeNasAccessControlModal,
    handleNasVpcChange,
    toggleNasAccess,
    toggleAllNasAccess,
  };
}
