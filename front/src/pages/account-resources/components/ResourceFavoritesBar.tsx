import { type KeyboardEvent, type MouseEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useActiveAccountId } from "../../../features/accounts/useActiveAccount";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import {
  type ResourceFavorite,
  type ResourceFavoriteScope,
  addFavorite,
  isFavorited,
  loadFavorites,
  makeScopeKey,
  removeFavorite,
} from "../resourceFavorites";

type Props = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  regionCode?: string;
  vpcNo?: string;
  vpcName?: string;
};

/**
 * 자주 보는 화면(스코프 뷰)을 계정별로 고정/복귀하는 칩 바.
 * 활성 계정은 reactive 훅으로 구독해 상단바 계정 전환에 즉시 반응한다.
 */
export default function ResourceFavoritesBar({ mode, cdbEngine, regionCode, vpcNo, vpcName }: Props) {
  const nav = useNavigate();
  const accountId = useActiveAccountId();
  const [favorites, setFavorites] = useState<ResourceFavorite[]>(() => loadFavorites(accountId));

  // 계정이 바뀌면 그 계정의 즐겨찾기로 교체한다.
  useEffect(() => {
    setFavorites(loadFavorites(accountId));
  }, [accountId]);

  const currentScope: ResourceFavoriteScope = {
    mode,
    cdbEngine: mode === "cdb" ? cdbEngine : undefined,
    regionCode: regionCode || undefined,
    vpcNo: vpcNo || undefined,
  };
  const currentKey = makeScopeKey(currentScope);
  const pinned = isFavorited(favorites, currentScope);

  function openFavorite(fav: ResourceFavorite) {
    const params = new URLSearchParams();
    params.set("mode", fav.mode);
    if (fav.mode === "cdb") params.set("cdb", fav.cdbEngine ?? "mysql");
    if (fav.regionCode) params.set("regionCode", fav.regionCode);
    if (fav.vpcNo) params.set("vpcNo", fav.vpcNo);
    nav({ pathname: "/resources", search: params.toString() });
  }

  function toggleCurrent() {
    setFavorites(
      pinned
        ? removeFavorite(accountId, currentKey)
        : addFavorite(accountId, currentScope, { vpcName }),
    );
  }

  function deleteFavorite(e: MouseEvent, id: string) {
    e.stopPropagation();
    setFavorites(removeFavorite(accountId, id));
  }

  function onChipKeyDown(e: KeyboardEvent, fav: ResourceFavorite) {
    // 칩 내부 × 버튼에서 올라온 keydown은 무시한다(버블링 시 삭제 대신 이동이 일어나는 것 방지).
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openFavorite(fav);
    }
  }

  return (
    <div className="network-resource-page__fav-bar">
      <span className="network-resource-page__fav-label">즐겨찾기</span>

      {favorites.length === 0 ? (
        <span className="network-resource-page__fav-empty">자주 보는 화면을 고정해 두면 여기서 바로 이동할 수 있어요</span>
      ) : (
        favorites.map((fav) => {
          const active = fav.id === currentKey;
          return (
            <span
              key={fav.id}
              className={`network-resource-page__fav-chip${active ? " is-active" : ""}`}
              role="button"
              tabIndex={0}
              title={fav.label}
              onClick={() => openFavorite(fav)}
              onKeyDown={(e) => onChipKeyDown(e, fav)}
            >
              <span className="network-resource-page__fav-chip-star" aria-hidden="true">★</span>
              <span className="network-resource-page__fav-chip-text">{fav.label}</span>
              <button
                type="button"
                className="network-resource-page__fav-chip-remove"
                aria-label={`${fav.label} 즐겨찾기 삭제`}
                onClick={(e) => deleteFavorite(e, fav.id)}
              >
                ×
              </button>
            </span>
          );
        })
      )}

      <button
        type="button"
        className={`network-resource-page__fav-pin${pinned ? " is-pinned" : ""}`}
        onClick={toggleCurrent}
      >
        {pinned ? "★ 고정됨" : "＋ 현재 화면 고정"}
      </button>
    </div>
  );
}
