import { ApiError } from "../../../shared/api/client";
import { exportNcpServerCredentialFile } from "../../../features/network/api/server";
import { normalizeApiError } from "../../../features/network/api/shared";
import type { NcpServerRow } from "../../account-resources/accountResourcesTypes";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  mode: string;
  regionCode: string;
  vpcNo: string;
  isAllServerSelected: boolean;
  selectedServerIds: Set<string>;
  filteredServerRows: NcpServerRow[];
  setIsServerCredentialExporting: (value: boolean) => void;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpServerCredentialExport({
  mode,
  regionCode,
  vpcNo,
  isAllServerSelected,
  selectedServerIds,
  filteredServerRows,
  setIsServerCredentialExporting,
  showRouteMessage,
}: Params) {
  async function handleServerCredentialExportWithKeyFile(file: File | null) {
    if (!file) return;
    if (mode !== "server") return;

    if (!vpcNo) {
      showRouteMessage("warning", "VPC를 선택해 주세요.");
      return;
    }
    if (!regionCode) {
      showRouteMessage("warning", "리전 정보를 확인해 주세요.");
      return;
    }

    const targetRows = isAllServerSelected
      ? filteredServerRows
      : filteredServerRows.filter((row) => selectedServerIds.has(String(row.id || "").trim()));
    const uniqueLoginKeys = Array.from(
      new Set(
        targetRows
          .map((row) => String(row.loginKeyName || "").trim())
          .filter((value) => value.length > 0),
      ),
    );

    if (targetRows.length === 0) {
      showRouteMessage("warning", "접속정보를 저장할 서버를 확인해 주세요.");
      return;
    }

    if (uniqueLoginKeys.length === 0) {
      showRouteMessage("warning", "선택한 서버의 로그인 키 정보를 찾을 수 없습니다.");
      return;
    }

    if (uniqueLoginKeys.length > 1) {
      showRouteMessage("warning", "서로 다른 로그인 키를 사용하는 서버가 함께 선택되어 있습니다.");
      return;
    }

    setIsServerCredentialExporting(true);
    try {
      const { blob, filename } = await exportNcpServerCredentialFile({
        regionCode,
        vpcNo,
        keyFile: file,
        loginKeyName: uniqueLoginKeys[0],
        serverInstanceNoList: isAllServerSelected ? null : Array.from(selectedServerIds),
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showRouteMessage("success", "서버 접속정보 엑셀 파일 저장이 완료되었습니다.");
    } catch (error) {
      let message = "서버 접속정보 저장에 실패했습니다.";
      if (error instanceof ApiError) {
        message = normalizeApiError(error) || error.message || message;
      } else if (error instanceof Error) {
        message = error.message;
      }
      showRouteMessage("error", message);
    } finally {
      setIsServerCredentialExporting(false);
    }
  }

  return {
    handleServerCredentialExportWithKeyFile,
  };
}
