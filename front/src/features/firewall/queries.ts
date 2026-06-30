import { useQuery } from "@tanstack/react-query";
import { listFirewallRules } from "./api";
import type { ListParams } from "./types";

export function useFirewallRules(params: ListParams) {
  return useQuery({
    queryKey: ["firewallRules", params],
    queryFn: () => listFirewallRules(params),
    staleTime: 15_000,
    retry: 1,
  });
}
