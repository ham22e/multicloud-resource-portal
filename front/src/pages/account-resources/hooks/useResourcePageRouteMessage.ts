import { useEffect, useState } from "react";

type RouteMessageKind = "success" | "warning" | "error";

type UseResourcePageRouteMessageResult = {
  routeActionMessage: string;
  routeActionKind: RouteMessageKind;
  setRouteActionMessage: (message: string) => void;
  setRouteActionKind: (kind: RouteMessageKind) => void;
  clearRouteActionMessage: () => void;
  showRouteMessage: (kind: RouteMessageKind, message: string) => void;
};

type UseResourcePageRouteMessageParams = {
  mode: string;
  regionCode: string;
  vpcNo: string;
};

export default function useResourcePageRouteMessage({
  mode,
  regionCode,
  vpcNo,
}: UseResourcePageRouteMessageParams): UseResourcePageRouteMessageResult {
  const [routeActionMessage, setRouteActionMessage] = useState("");
  const [routeActionKind, setRouteActionKind] = useState<RouteMessageKind>("success");

  useEffect(() => {
    setRouteActionMessage("");
  }, [mode, regionCode, vpcNo]);

  function clearRouteActionMessage() {
    setRouteActionMessage("");
  }

  function showRouteMessage(kind: RouteMessageKind, message: string) {
    setRouteActionKind(kind);
    setRouteActionMessage(message);
  }

  return {
    routeActionMessage,
    routeActionKind,
    setRouteActionMessage,
    setRouteActionKind,
    clearRouteActionMessage,
    showRouteMessage,
  };
}
