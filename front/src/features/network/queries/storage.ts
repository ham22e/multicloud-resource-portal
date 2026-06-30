import { useQuery } from "@tanstack/react-query";
import {
  listNcpNas,
  listNcpObjectStorageBuckets,
  listNcpStorages,
} from "../api/storage";
import { getScopedAccountId } from "./shared";

export function useNcpStorageList(regionCode: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "storage", getScopedAccountId(accountId), regionCode],
    queryFn: () => listNcpStorages(regionCode),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpNasList(regionCode: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "nas", getScopedAccountId(accountId), regionCode],
    queryFn: () => listNcpNas(regionCode),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpObjectStorageList(enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "object-storage", getScopedAccountId(accountId)],
    queryFn: () => listNcpObjectStorageBuckets(),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
