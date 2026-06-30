const TOKEN_KEY = "mc_token";
const EXPIRES_AT_KEY = "mc_expires_at"; // ISO string
const USERNAME_KEY = "mc_username";
const ROLE_KEY = "mc_role";
const LOGOUT_IN_PROGRESS_KEY = "mc_logout_in_progress";
const AUTH_TTL_MS = 60 * 60 * 1000;

function nowPlusTtlIso() {
  return new Date(Date.now() + AUTH_TTL_MS).toISOString();
}

export function setAuth(token: string, _expiresAtIso: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EXPIRES_AT_KEY, nowPlusTtlIso());
}

export function setAuthUsername(username: string) {
  localStorage.setItem(USERNAME_KEY, username);
}

export function setAuthRole(role: string) {
  localStorage.setItem(ROLE_KEY, role);
}

export function getAuthRole(): string | null {
  return localStorage.getItem(ROLE_KEY);
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_AT_KEY);
  localStorage.removeItem(USERNAME_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export function markLogoutInProgress() {
  sessionStorage.setItem(LOGOUT_IN_PROGRESS_KEY, "1");
}

export function clearLogoutInProgress() {
  sessionStorage.removeItem(LOGOUT_IN_PROGRESS_KEY);
}

export function isLogoutInProgress() {
  return sessionStorage.getItem(LOGOUT_IN_PROGRESS_KEY) === "1";
}

export function refreshAuthSession() {
  const token = getToken();
  if (!token) return;
  localStorage.setItem(EXPIRES_AT_KEY, nowPlusTtlIso());
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function isExpired(): boolean {
  const iso = localStorage.getItem(EXPIRES_AT_KEY);
  if (!iso) return true;
  const exp = new Date(iso).getTime();
  return Number.isNaN(exp) ? true : Date.now() >= exp;
}

export function getAuthUsername(): string | null {
  return localStorage.getItem(USERNAME_KEY);
}

export function getAccountHeaderValue(): string | null {
  const username = getAuthUsername();
  if (!username) return null;
  const normalized = username.trim();
  return normalized || null;
}

export function requireAccountHeaderValue(message = "로그인 정보를 확인할 수 없습니다. 다시 로그인해 주세요."): string {
  const value = getAccountHeaderValue();
  if (!value) {
    throw new Error(message);
  }
  return value;
}

export function getAuthExpiresAtIso(): string | null {
  return localStorage.getItem(EXPIRES_AT_KEY);
}
