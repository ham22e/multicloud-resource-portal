import { useState } from "react";
import type { PendingServerAction } from "./useNcpServerActions";

export default function useNcpServerSelectionState() {
  const [selectedServerIds, setSelectedServerIds] = useState<Set<string>>(new Set());
  const [pendingServerAction, setPendingServerAction] = useState<PendingServerAction | null>(null);

  return {
    selectedServerIds,
    setSelectedServerIds,
    pendingServerAction,
    setPendingServerAction,
  };
}
