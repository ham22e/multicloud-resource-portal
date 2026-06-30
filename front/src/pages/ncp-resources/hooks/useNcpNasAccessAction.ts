import { ApiError } from "../../../shared/api/client";
import { addNcpNasAccessControl } from "../../../features/network/api/storage";
import { normalizeApiError } from "../../../features/network/api/shared";
import type { NcpNasRow } from "../../account-resources/accountResourcesTypes";
import { asRecord, toText } from "../../account-resources/accountResourcesUtils";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  regionCode: string;
  selectedNasRow: NcpNasRow | null;
  nasAccessByServerId: Record<string, "read" | "write">;
  setIsNasAccessSubmitting: (value: boolean) => void;
  setNasAccessError: (value: string) => void;
  setOpenNasAccessModal: (value: boolean) => void;
  setNasAccessByServerId: (value: Record<string, "read" | "write">) => void;
  refetchNas: () => Promise<unknown>;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpNasAccessAction({
  regionCode,
  selectedNasRow,
  nasAccessByServerId,
  setIsNasAccessSubmitting,
  setNasAccessError,
  setOpenNasAccessModal,
  setNasAccessByServerId,
  refetchNas,
  showRouteMessage,
}: Params) {
  async function submitNasAccessControl() {
    if (!selectedNasRow) return;
    const accessControlRules = Object.entries(nasAccessByServerId).map(([serverInstanceNo, access]) => ({
      serverInstanceNo,
      writeAccess: access === "write",
    }));

    if (accessControlRules.length === 0) {
      setNasAccessError("연결할 서버 권한을 선택해 주세요.");
      return;
    }

    try {
      setIsNasAccessSubmitting(true);
      setNasAccessError("");
      const result = await addNcpNasAccessControl({
        regionCode,
        nasVolumeInstanceNo: selectedNasRow.id,
        accessControlRules,
      });
      const resultRecord = asRecord(result);
      const addResponse = asRecord(resultRecord?.addNasVolumeAccessControlResponse);
      const returnMessage = toText(addResponse?.returnMessage, "").trim();
      const normalizedReturnMessage = returnMessage.toLowerCase();
      const isNoChangeMessage =
        normalizedReturnMessage.includes("변경 사항이 없습니다") ||
        normalizedReturnMessage.includes("already") ||
        normalizedReturnMessage.includes("no change");
      const routeMessage = isNoChangeMessage
        ? returnMessage
        : "NAS 접근 제어가 성공적으로 추가되었습니다.";
      showRouteMessage("success", routeMessage);
      setOpenNasAccessModal(false);
      setNasAccessByServerId({});
      await refetchNas();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? normalizeApiError(error) || error.message
          : error instanceof Error
            ? error.message
            : "NAS 접근 제어 설정에 실패했습니다.";
      setNasAccessError(message || "NAS 접근 제어 설정에 실패했습니다.");
    } finally {
      setIsNasAccessSubmitting(false);
    }
  }

  return {
    submitNasAccessControl,
  };
}
