import { type MouseEvent, useEffect, useState } from "react";

import type { ResourceMode } from "../../../shared/constants/resourceConfig";
import type { LoadBalancerIpPopup, NcpLoadBalancerRow } from "../accountResourcesTypes";

type UseLoadBalancerPopupParams = {
  mode: ResourceMode;
  onEscapeFallback?: () => void;
};

type UseLoadBalancerPopupResult = {
  openLoadBalancerPopup: LoadBalancerIpPopup | null;
  showLoadBalancerPopup: (row: NcpLoadBalancerRow, event: MouseEvent<HTMLButtonElement>) => void;
  closeLoadBalancerPopup: () => void;
};

const POPUP_WIDTH = 320;
const POPUP_VIEWPORT_PADDING = 12;
const POPUP_MAX_HEIGHT_OFFSET = 220;

export default function useLoadBalancerPopup({
  mode,
  onEscapeFallback,
}: UseLoadBalancerPopupParams): UseLoadBalancerPopupResult {
  const [openLoadBalancerPopup, setOpenLoadBalancerPopup] = useState<LoadBalancerIpPopup | null>(null);

  function showLoadBalancerPopup(row: NcpLoadBalancerRow, event: MouseEvent<HTMLButtonElement>) {
    if (mode !== "load-balancer") return;
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const fallbackX = rect.left + rect.width + 8;
    const fallbackY = rect.bottom + 8;
    const maxX = window.innerWidth - POPUP_WIDTH - POPUP_VIEWPORT_PADDING;
    const maxY = window.innerHeight - POPUP_MAX_HEIGHT_OFFSET - POPUP_VIEWPORT_PADDING;
    const x = Math.max(POPUP_VIEWPORT_PADDING, Math.min(fallbackX, maxX));
    const y = Math.max(POPUP_VIEWPORT_PADDING, Math.min(fallbackY, maxY));

    setOpenLoadBalancerPopup({
      row,
      x,
      y,
    });
  }

  function closeLoadBalancerPopup() {
    setOpenLoadBalancerPopup(null);
  }

  useEffect(() => {
    if (!openLoadBalancerPopup) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeLoadBalancerPopup();
        onEscapeFallback?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openLoadBalancerPopup, onEscapeFallback]);

  return {
    openLoadBalancerPopup,
    showLoadBalancerPopup,
    closeLoadBalancerPopup,
  };
}
