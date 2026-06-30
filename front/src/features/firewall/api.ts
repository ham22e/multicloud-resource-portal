import { apiFetch } from "../../shared/api/client";
import type { FirewallRule, ListParams, ListResponse } from "./types";

export function listFirewallRules(params: ListParams) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.page) qs.set("page", String(params.page));
  if (params.size) qs.set("size", String(params.size));
  if (params.sortKey) qs.set("sortKey", params.sortKey);
  if (params.sortDir) qs.set("sortDir", params.sortDir);

  // 백엔드에 맞춰 엔드포인트만 바꾸면 됨
  return apiFetch<ListResponse<FirewallRule>>(`/firewall/rules?${qs.toString()}`);
}
