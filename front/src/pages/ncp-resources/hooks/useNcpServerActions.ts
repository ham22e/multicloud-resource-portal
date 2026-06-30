import { ApiError } from "../../../shared/api/client";
import { normalizeApiError } from "../../../features/network/api/shared";

type RouteActionKind = "success" | "warning" | "error";

export type PendingServerAction = {
  kind: "start" | "stop";
  serverInstanceNoList: string[];
  serverNames: string[];
};

type ServerActionPayload = {
  regionCode: string;
  serverInstanceNoList: string[];
};

type Params = {
  mode: string;
  regionCode: string;
  isServerActionPending: boolean;
  selectedServerIds: Set<string>;
  selectedServerNameMap: Map<string, string>;
  pendingServerAction: PendingServerAction | null;
  setPendingServerAction: (value: PendingServerAction | null) => void;
  clearSelectedServerIds: () => void;
  startServers: (payload: ServerActionPayload) => Promise<unknown>;
  stopServers: (payload: ServerActionPayload) => Promise<unknown>;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpServerActions({
  mode,
  regionCode,
  isServerActionPending,
  selectedServerIds,
  selectedServerNameMap,
  pendingServerAction,
  setPendingServerAction,
  clearSelectedServerIds,
  startServers,
  stopServers,
  showRouteMessage,
}: Params) {
  function requestServerAction(kind: "start" | "stop") {
    if (mode !== "server" || isServerActionPending) return;
    if (!selectedServerIds.size) {
      showRouteMessage("warning", `${kind === "start" ? "시작" : "정지"}할 서버를 하나 이상 선택해 주세요.`);
      return;
    }
    if (!regionCode) {
      showRouteMessage("warning", "리전 정보를 확인해 주세요.");
      return;
    }

    const serverInstanceNoList = Array.from(selectedServerIds);
    const serverNames = serverInstanceNoList.map((id) => selectedServerNameMap.get(id) || id);
    setPendingServerAction({
      kind,
      serverInstanceNoList,
      serverNames,
    });
  }

  function handleServerStart() {
    requestServerAction("start");
  }

  function handleServerStop() {
    requestServerAction("stop");
  }

  async function handleConfirmServerAction() {
    if (!pendingServerAction) return;
    const { kind, serverInstanceNoList } = pendingServerAction;
    setPendingServerAction(null);

    const runAction = kind === "start" ? startServers : stopServers;
    const successMessage =
      kind === "start"
        ? `${serverInstanceNoList.length}개 서버 시작 요청이 완료되었습니다.`
        : `${serverInstanceNoList.length}개 서버 정지 요청이 완료되었습니다.`;
    const fallbackMessage =
      kind === "start" ? "서버 시작 요청이 실패했습니다." : "서버 정지 요청이 실패했습니다.";

    try {
      await runAction({
        regionCode,
        serverInstanceNoList,
      });
      showRouteMessage("success", successMessage);
      clearSelectedServerIds();
    } catch (error) {
      let message = fallbackMessage;
      if (error instanceof ApiError) {
        message = normalizeApiError(error) || error.message || message;
      } else if (error instanceof Error) {
        message = error.message;
      }
      showRouteMessage("error", message);
    }
  }

  return {
    handleServerStart,
    handleServerStop,
    handleConfirmServerAction,
  };
}
