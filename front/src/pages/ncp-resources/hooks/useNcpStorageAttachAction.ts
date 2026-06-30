import { ApiError } from "../../../shared/api/client";
import { attachNcpStorage } from "../../../features/network/api/storage";
import { normalizeApiError } from "../../../features/network/api/shared";
import type { NcpServerRow, NcpStorageRow } from "../../account-resources/accountResourcesTypes";
import { toText } from "../../account-resources/accountResourcesUtils";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  regionCode: string;
  selectedStorageRow: NcpStorageRow | null;
  selectedStorageServerId: string;
  storageAttachServerRowsForModal: NcpServerRow[];
  setIsStorageAttachSubmitting: (value: boolean) => void;
  setStorageAttachError: (value: string) => void;
  setOpenStorageAttachModal: (value: boolean) => void;
  setSelectedStorageServerId: (value: string) => void;
  refetchStorage: () => Promise<unknown>;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpStorageAttachAction({
  regionCode,
  selectedStorageRow,
  selectedStorageServerId,
  storageAttachServerRowsForModal,
  setIsStorageAttachSubmitting,
  setStorageAttachError,
  setOpenStorageAttachModal,
  setSelectedStorageServerId,
  refetchStorage,
  showRouteMessage,
}: Params) {
  async function submitStorageAttachControl() {
    if (!selectedStorageRow) return;
    if (!selectedStorageServerId) {
      setStorageAttachError("연결할 서버를 선택해 주세요.");
      return;
    }

    const selectedServer = storageAttachServerRowsForModal.find((server) => String(server.id).trim() === selectedStorageServerId);
    const serverName = toText(selectedServer?.name, "").trim();
    const blockStorageName = toText(selectedStorageRow.name, "").trim();

    if (!serverName || serverName === "-") {
      setStorageAttachError("선택된 서버 정보를 확인할 수 없습니다.");
      return;
    }
    if (!blockStorageName || blockStorageName === "-") {
      setStorageAttachError("스토리지 정보를 확인할 수 없습니다.");
      return;
    }

    try {
      setIsStorageAttachSubmitting(true);
      setStorageAttachError("");
      await attachNcpStorage({
        regionCode,
        blockStorageName,
        serverName,
      });
      showRouteMessage("success", "스토리지 서버 연결 요청이 완료되었습니다.");
      setOpenStorageAttachModal(false);
      setSelectedStorageServerId("");
      await refetchStorage();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? normalizeApiError(error) || error.message
          : error instanceof Error
            ? error.message
            : "스토리지 서버 연결에 실패했습니다.";
      setStorageAttachError(message || "스토리지 서버 연결에 실패했습니다.");
    } finally {
      setIsStorageAttachSubmitting(false);
    }
  }

  return {
    submitStorageAttachControl,
  };
}
