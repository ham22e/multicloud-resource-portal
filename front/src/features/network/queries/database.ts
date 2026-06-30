import { useQuery } from "@tanstack/react-query";
import {
  listNcpCdbBackup,
  listNcpCdbCache,
  listNcpCdbMysql,
  listNcpCdbPostgres,
} from "../api/database";
import { getScopedAccountId } from "./shared";

export function useNcpCdbMysqlList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "cdb", "mysql", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpCdbMysql(regionCode, vpcNo),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpCdbPostgresList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "cdb", "postgres", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpCdbPostgres(regionCode, vpcNo),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpCdbCacheList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "cdb", "redis", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpCdbCache(regionCode, vpcNo),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpCdbBackupList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "cdb", "backup", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpCdbBackup(regionCode, vpcNo),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}
