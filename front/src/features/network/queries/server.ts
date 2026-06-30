import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateNcpServerPayload } from "../types";
import {
  createNcpServer,
  listNcpServers,
  startNcpServers,
  stopNcpServers,
} from "../api/server";
import { getScopedAccountId } from "./shared";

export function useNcpServerList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "servers", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpServers(regionCode, vpcNo),
    enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
  });
}

export function useCreateNcpServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpServerPayload) => createNcpServer(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "servers"] });
    },
  });
}

export function useStartNcpServers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { regionCode: string; serverInstanceNoList: string[] }) => startNcpServers(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "servers"] });
    },
  });
}

export function useStopNcpServers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { regionCode: string; serverInstanceNoList: string[] }) => stopNcpServers(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "servers"] });
    },
  });
}
