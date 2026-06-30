import type { NcpNasRow, NcpServerRow, NcpStorageRow } from "../../account-resources/accountResourcesTypes";

type RouteActionKind = "success" | "warning" | "error";

type VpcOption = {
  vpcNo: string;
};

type Params = {
  vpcList: VpcOption[];
  openNasAccessControlModal: (vpcList: VpcOption[], targetRow?: NcpNasRow) => void;
  openStorageAttachControlModal: (vpcList: VpcOption[], targetRow?: NcpStorageRow) => void;
  toggleAllNasAccess: (rows: NcpServerRow[], access: "read" | "write") => void;
  nasAttachServerRowsForModal: NcpServerRow[];
  requestCloudInsightFetch: (input: {
    regionCode: string;
    vpcNo: string;
    vpcList: Array<{ vpcNo: string; vpcName: string }>;
    allServerNames: string[];
  }) => { ok: boolean; message?: string };
  cloudInsightAllServerNames: string[];
  regionCode: string;
  vpcNo: string;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
  setCurrentPage: (value: number) => void;
  clearRouteActionMessage: () => void;
};

export default function useNcpResourceInteractionHandlers({
  vpcList,
  openNasAccessControlModal,
  openStorageAttachControlModal,
  toggleAllNasAccess,
  nasAttachServerRowsForModal,
  requestCloudInsightFetch,
  cloudInsightAllServerNames,
  regionCode,
  vpcNo,
  showRouteMessage,
  setCurrentPage,
  clearRouteActionMessage,
}: Params) {
  function handleOpenNasAccessControlModal(targetRow?: NcpNasRow) {
    openNasAccessControlModal(vpcList, targetRow);
  }

  function handleOpenStorageAttachControlModal(targetRow?: NcpStorageRow) {
    openStorageAttachControlModal(vpcList, targetRow);
  }

  function handleToggleAllNasAccess(access: "read" | "write") {
    if (!nasAttachServerRowsForModal.length) return;
    toggleAllNasAccess(nasAttachServerRowsForModal, access);
  }

  function handleCloudInsightFetch() {
    const result = requestCloudInsightFetch({
      regionCode,
      vpcNo,
      vpcList: vpcList as Array<{ vpcNo: string; vpcName: string }>,
      allServerNames: cloudInsightAllServerNames,
    });
    if (!result.ok) {
      showRouteMessage("error", result.message || "Cloud Insight 조회 조건을 확인해 주세요.");
      return;
    }
    setCurrentPage(1);
    clearRouteActionMessage();
  }

  return {
    handleOpenNasAccessControlModal,
    handleOpenStorageAttachControlModal,
    handleToggleAllNasAccess,
    handleCloudInsightFetch,
  };
}
