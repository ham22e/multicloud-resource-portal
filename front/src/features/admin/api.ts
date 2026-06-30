import { apiFetch } from "../../shared/api/client";

export type AdminUser = {
  id: number;
  username: string;
  name: string;
  email: string;
  affiliation?: string;
  status: "pending" | "active" | "rejected" | "suspended";
  role: "user" | "admin" | "superadmin";
  created_at: string | null;
  approved_at: string | null;
};

type UsersResponse = { success: boolean; users: AdminUser[] };
type ActionResponse = { success: boolean; message: string };

export async function listPendingUsers(): Promise<AdminUser[]> {
  const res = await apiFetch<UsersResponse>("/api/admin/users/pending");
  return res.users ?? [];
}

export async function listAllUsers(): Promise<AdminUser[]> {
  const res = await apiFetch<UsersResponse>("/api/admin/users");
  return res.users ?? [];
}

export async function approveUser(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/approve`, { method: "POST" });
}

export async function rejectUser(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/reject`, { method: "POST" });
}

export async function suspendUser(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/suspend`, { method: "POST" });
}

export async function activateUser(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/activate`, { method: "POST" });
}

export async function grantAdmin(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/grant-admin`, { method: "POST" });
}

export async function revokeAdmin(id: number): Promise<ActionResponse> {
  return apiFetch<ActionResponse>(`/api/admin/users/${id}/revoke-admin`, { method: "POST" });
}

export async function updateUser(id: number, data: { name?: string; email?: string; affiliation?: string }): Promise<ActionResponse & { user?: AdminUser }> {
  return apiFetch(`/api/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changePassword(id: number, password: string): Promise<ActionResponse> {
  return apiFetch(`/api/admin/users/${id}/password`, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export type ServerSpecStatus = {
  success: boolean;
  exists: boolean;
  spec_count: number;
  updated_at: string | null;
};

export async function getServerSpecStatus(): Promise<ServerSpecStatus> {
  return apiFetch("/api/admin/server-spec-status");
}

export async function refreshServerSpec(): Promise<ActionResponse & { spec_count?: number }> {
  return apiFetch("/api/admin/refresh-server-spec", { method: "POST" });
}
