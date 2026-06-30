import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  RESOURCE_NAV_CATEGORIES,
  type CdbEngine,
  type ResourceMode,
  type ResourceNavItem,
} from "../../../shared/constants/resourceConfig";
import { createModeLabel } from "../accountResourcesUtils";

type Props = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  regionCode?: string;
  vpcNo?: string;
};

/**
 * 테이블 화면에서 카탈로그로 돌아가지 않고 다른 리소스 타입으로 바로 전환하는 드롭다운.
 * `?mode=`(필요 시 `&cdb=`)만 navigate 하면 useNcpResourcePageSync가 자동 동기화한다.
 * region/vpc는 URL에서 빼므로 현재 값이 로컬 상태로 보존된다.
 */
export default function ResourceTypeSwitcher({ mode, cdbEngine, regionCode, vpcNo }: Props) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function isActive(item: ResourceNavItem) {
    if (item.mode !== mode) return false;
    if (item.mode === "cdb") return (item.cdbEngine ?? "mysql") === cdbEngine;
    return true;
  }

  function selectItem(item: ResourceNavItem) {
    const params = new URLSearchParams();
    params.set("mode", item.mode);
    if (item.mode === "cdb") params.set("cdb", item.cdbEngine ?? "mysql");
    // 현재 스코프(region/vpc)를 명시적으로 실어 보존한다. URL에서 빼면 페이지의
    // parsedRegionCode 기본값("KR")이 강제 적용돼 region/vpc가 조용히 리셋된다.
    if (regionCode) params.set("regionCode", regionCode);
    if (vpcNo) params.set("vpcNo", vpcNo);
    nav({ pathname: "/resources", search: params.toString() });
    setOpen(false);
  }

  return (
    <div className="network-resource-page__type-switch" ref={rootRef}>
      <button
        type="button"
        className="network-resource-page__type-switch-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined network-resource-page__type-switch-icon" aria-hidden="true">
          swap_horiz
        </span>
        <span className="network-resource-page__type-switch-label">{createModeLabel(mode, cdbEngine)}</span>
        <span className="material-symbols-outlined network-resource-page__type-switch-caret" aria-hidden="true">
          expand_more
        </span>
      </button>

      {open && (
        <div className="network-resource-page__type-pop" role="listbox">
          {RESOURCE_NAV_CATEGORIES.map((cat) => (
            <div key={cat.key} className="network-resource-page__type-pop-group">
              <div className="network-resource-page__type-pop-title">{cat.title}</div>
              {cat.items.map((item) => {
                const active = isActive(item);
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`network-resource-page__type-pop-item${active ? " is-active" : ""}`}
                    onClick={() => selectItem(item)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
