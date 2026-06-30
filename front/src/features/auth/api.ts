import { apiFetch } from "../../shared/api/client";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from "./types";

// =============================================================================
// [Main API Functions] 백엔드 연동
// =============================================================================

/**
 * 로그인 API 호출
 * POST /api/auth/token
 */
export async function login(req: LoginRequest): Promise<LoginResponse> {
  const trimmed = {
    username: req.username.trim(),
    password: req.password,
  };

  try {
    // 백엔드로 로그인 요청
    const response = await apiFetch<LoginResponse>("/api/auth/token", {
      method: "POST",
      body: JSON.stringify(trimmed),
    });

    // 백엔드 응답에 auth_mode 정보 추가 (프론트엔드 호환성 유지)
    return {
      ...response,
      auth_mode: "mysql",
    };
  } catch (error) {
    // 에러는 호출부(LoginForm 등)에서 처리하도록 그대로 전파
    throw error;
  }
}

/**
 * 회원가입 API 호출
 * POST /api/auth/register
 */
export async function register(req: RegisterRequest): Promise<RegisterResponse> {
  const trimmed = {
    username: req.username.trim(),
    password: req.password,
    password_confirm: req.password_confirm,
    display_name: req.display_name.trim(),
    email: req.email.trim().toLowerCase(),
    ...(req.affiliation ? { affiliation: req.affiliation.trim() } : {}),
  };

  // 클라이언트 측 유효성 검사
  if (trimmed.password_confirm !== trimmed.password) {
    throw new Error("비밀번호 확인이 일치하지 않습니다.");
  }

  if (!trimmed.username || trimmed.password.length < 8 || !trimmed.display_name) {
    throw new Error("아이디, 비밀번호(최소 8자), 사용자명은 필수입니다.");
  }

  // 특수문자 체크
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(trimmed.password)) {
    throw new Error("비밀번호에는 특수문자가 1개 이상 포함되어야 합니다.");
  }

  try {
    // 백엔드로 회원가입 요청
    const response = await apiFetch<RegisterResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(trimmed),
    });

    return {
      ...response,
      auth_mode: "mysql",
    };
  } catch (error) {
    throw error;
  }
}

export async function getProfile(): Promise<{ success: boolean; user?: { username: string; name: string; email: string; affiliation: string } }> {
  return apiFetch("/api/auth/profile", { method: "GET" });
}

export async function updateProfile(data: { name?: string; email?: string; affiliation?: string }): Promise<{ success: boolean; message: string; user?: { name: string; email: string; affiliation?: string } }> {
  return apiFetch("/api/auth/profile", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changePassword(data: {
  current_password: string;
  new_password: string;
  new_password_confirm: string;
}): Promise<{ success: boolean; message: string }> {
  return apiFetch("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/**
 * 로그아웃 API 호출
 * POST /api/auth/logout
 */
export async function logout(): Promise<void> {
  await apiFetch("/api/auth/logout", { method: "POST" });
}
