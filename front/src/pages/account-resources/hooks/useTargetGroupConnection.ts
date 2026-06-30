import { useMemo, useState } from "react";
import type { MouseEvent } from "react";

import type { ResourceMode } from "../../../shared/constants/resourceConfig";
import {
  buildTargetGroupAttachableServerRows,
  canSubmitTargetGroupConnection,
  type TargetGroupServerRow,
} from "../accountResourcesRowAdapters";
import type { NcpServerRow, NcpTargetGroupRow } from "../accountResourcesTypes";

type UseTargetGroupConnectionParams = {
  mode: ResourceMode;
  filteredServerRows: NcpServerRow[];
  isSubmitPending: boolean;
};

type UseTargetGroupConnectionResult = {
  openTargetGroupConnectRow: NcpTargetGroupRow | null;
  selectedTargetGroupServerIds: Set<string>;
  targetGroupConnectError: string;
  targetGroupAttachableServerRows: TargetGroupServerRow[];
  canSubmitTargetGroupConnect: boolean;
  openTargetGroupConnect: (row: NcpTargetGroupRow, event: MouseEvent<HTMLElement>) => void;
  closeTargetGroupConnectModal: () => void;
  toggleTargetGroupServerSelection: (serverId: string, checked: boolean) => void;
  setTargetGroupConnectError: (message: string) => void;
};

export default function useTargetGroupConnection({
  mode,
  filteredServerRows,
  isSubmitPending,
}: UseTargetGroupConnectionParams): UseTargetGroupConnectionResult {
  const [openTargetGroupConnectRow, setOpenTargetGroupConnectRow] = useState<NcpTargetGroupRow | null>(null);
  const [selectedTargetGroupServerIds, setSelectedTargetGroupServerIds] = useState<Set<string>>(new Set());
  const [targetGroupConnectError, setTargetGroupConnectError] = useState("");

  const targetGroupAttachableServerRows = useMemo(
    () => buildTargetGroupAttachableServerRows(filteredServerRows, openTargetGroupConnectRow?.targetNoList),
    [filteredServerRows, openTargetGroupConnectRow?.targetNoList],
  );

  const canSubmitTargetGroupConnect = useMemo(
    () =>
      canSubmitTargetGroupConnection({
        targetGroupRow: openTargetGroupConnectRow,
        selectedServerIds: selectedTargetGroupServerIds,
        isPending: isSubmitPending,
      }),
    [openTargetGroupConnectRow, selectedTargetGroupServerIds, isSubmitPending],
  );

  function openTargetGroupConnect(row: NcpTargetGroupRow, event: MouseEvent<HTMLElement>) {
    if (mode !== "target-group") return;
    event.preventDefault();
    event.stopPropagation();
    setOpenTargetGroupConnectRow(row);
    setSelectedTargetGroupServerIds(new Set());
    setTargetGroupConnectError("");
  }

  function closeTargetGroupConnectModal() {
    setOpenTargetGroupConnectRow(null);
    setSelectedTargetGroupServerIds(new Set());
    setTargetGroupConnectError("");
  }

  function toggleTargetGroupServerSelection(serverId: string, checked: boolean) {
    setSelectedTargetGroupServerIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(serverId);
        return next;
      }
      next.delete(serverId);
      return next;
    });
  }

  return {
    openTargetGroupConnectRow,
    selectedTargetGroupServerIds,
    targetGroupConnectError,
    targetGroupAttachableServerRows,
    canSubmitTargetGroupConnect,
    openTargetGroupConnect,
    closeTargetGroupConnectModal,
    toggleTargetGroupServerSelection,
    setTargetGroupConnectError,
  };
}
