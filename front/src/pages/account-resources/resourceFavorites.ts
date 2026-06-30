import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import { createModeLabel } from "./accountResourcesUtils";

// 즐겨찾기 = "스코프 뷰"(특정 필터 조합 화면)를 계정별 localStorage에 고정한다.
// 기존 뷰 상태 저장(accountResourcesTypes.ts)의 storage 헬퍼 패턴을 그대로 따른다.
// 단, 뷰 상태는 sessionStorage인 반면 즐겨찾기는 세션을 넘어 유지되어야 하므로 localStorage를 쓴다.

export type ResourceFavoriteScope = {
  mode: ResourceMode;
  cdbEngine?: CdbEngine;
  regionCode?: string;
  vpcNo?: string;
};

export type ResourceFavorite = ResourceFavoriteScope & {
  id: string; // makeScopeKey 결과 — 같은 스코프는 항상 같은 id(중복 방지)
  vpcName?: string;
  label: string;
  createdAt: number;
};

const FAVORITES_PREFIX = "mc_console_resources_favorites_v1";

export function favoritesKeyForAccount(accountId: string | null) {
  return `${FAVORITES_PREFIX}:${accountId || "default"}`;
}

// 스코프를 안정적인 문자열 키로. cdb가 아니면 엔진은 키에서 제외(엔진은 cdb에서만 의미).
export function makeScopeKey(scope: ResourceFavoriteScope): string {
  const engine = scope.mode === "cdb" ? scope.cdbEngine ?? "mysql" : "";
  return [scope.mode, engine, scope.regionCode ?? "", scope.vpcNo ?? ""].join("|");
}

function shortenVpcNo(vpcNo: string): string {
  return vpcNo.length > 8 ? `vpc·${vpcNo.slice(-6)}` : `vpc·${vpcNo}`;
}

export function buildFavoriteLabel(scope: ResourceFavoriteScope, vpcName?: string): string {
  const base = createModeLabel(scope.mode, scope.cdbEngine);
  const parts: string[] = [];
  if (scope.regionCode) parts.push(scope.regionCode);
  const vpcLabel = vpcName?.trim() || (scope.vpcNo ? shortenVpcNo(scope.vpcNo) : "");
  if (vpcLabel) parts.push(vpcLabel);
  return parts.length ? `${base} · ${parts.join(" · ")}` : base;
}

// 손상·구버전·수동 편집된 저장값으로 렌더가 깨지지 않도록 요소 단위로 형태를 검증한다.
function isValidFavorite(value: unknown): value is ResourceFavorite {
  if (!value || typeof value !== "object") return false;
  const f = value as Record<string, unknown>;
  return typeof f.id === "string" && typeof f.mode === "string" && typeof f.label === "string";
}

export function loadFavorites(accountId: string | null): ResourceFavorite[] {
  try {
    const raw = window.localStorage.getItem(favoritesKeyForAccount(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isValidFavorite) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(accountId: string | null, list: ResourceFavorite[]): void {
  try {
    window.localStorage.setItem(favoritesKeyForAccount(accountId), JSON.stringify(list));
  } catch {
    // noop — 사적 모드/용량 초과 등은 조용히 무시(뷰 상태 저장과 동일 정책)
  }
}

export function isFavorited(list: ResourceFavorite[], scope: ResourceFavoriteScope): boolean {
  const key = makeScopeKey(scope);
  return list.some((f) => f.id === key);
}

export function addFavorite(
  accountId: string | null,
  scope: ResourceFavoriteScope,
  opts?: { vpcName?: string },
): ResourceFavorite[] {
  const list = loadFavorites(accountId);
  const id = makeScopeKey(scope);
  if (list.some((f) => f.id === id)) return list;
  const fav: ResourceFavorite = {
    id,
    mode: scope.mode,
    cdbEngine: scope.mode === "cdb" ? scope.cdbEngine ?? "mysql" : undefined,
    regionCode: scope.regionCode || undefined,
    vpcNo: scope.vpcNo || undefined,
    vpcName: opts?.vpcName?.trim() || undefined,
    label: buildFavoriteLabel(scope, opts?.vpcName),
    createdAt: Date.now(),
  };
  const next = [...list, fav];
  saveFavorites(accountId, next);
  return next;
}

export function removeFavorite(accountId: string | null, id: string): ResourceFavorite[] {
  const next = loadFavorites(accountId).filter((f) => f.id !== id);
  saveFavorites(accountId, next);
  return next;
}
