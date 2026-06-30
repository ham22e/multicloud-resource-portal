import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import {
  listNcpCertificates,
  listNcpCloudInsightDailyMax,
  listNcpNks,
  listNcpSubaccounts,
} from "../api/management";
import { getScopedAccountId } from "./shared";
import { runInChunks } from "../../../shared/lib/async";

const NCP_CLOUD_INSIGHT_QUERY_CHUNK_SIZE = 10;
const NCP_CLOUD_INSIGHT_PROGRESS_THROTTLE_MS = 150;

export function useNcpNksList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "nks", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpNks(regionCode, vpcNo),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpSubaccountList(enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "subaccount", getScopedAccountId(accountId)],
    queryFn: () => listNcpSubaccounts(),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpCertificateList(enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "certificate", getScopedAccountId(accountId)],
    queryFn: () => listNcpCertificates(),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpCloudInsightDailyMax(
  regionCode: string,
  vpcNo: string,
  date: string,
  resourceKinds: { vm: boolean; mysql: boolean; postgres: boolean; redis: boolean },
  time: { start: string; end: string } | null,
  serverName: string,
  serverNames: string[],
  enabled = true,
  accountId?: string | null,
  onProgressChange?: (text: string) => void,
  requestVersion = 0,
) {
  const cloudInsightAbortControllerRef = useRef<AbortController | null>(null);
  const normalizedServerNames = [...new Set(serverNames.map((name) => name.trim()).filter(Boolean))].sort();
  const queryKey = [
    "network",
    "ncp",
    "cloud-insight",
    getScopedAccountId(accountId),
    regionCode,
    vpcNo,
    date,
    `vm:${resourceKinds.vm ? 1 : 0}|mysql:${resourceKinds.mysql ? 1 : 0}|postgres:${resourceKinds.postgres ? 1 : 0}|redis:${resourceKinds.redis ? 1 : 0}`,
    time?.start || "",
    time?.end || "",
    serverName,
    normalizedServerNames.join("|"),
    requestVersion,
  ] as const;
  const cloudInsightQuery = useQuery({
    queryKey,
    queryFn: async () => {
      cloudInsightAbortControllerRef.current?.abort();
      const abortController = new AbortController();
      const signal = abortController.signal;
      cloudInsightAbortControllerRef.current = abortController;
      const fallbackServerName = serverName.trim();
      const total = normalizedServerNames.length > 0 ? normalizedServerNames.length : fallbackServerName ? 1 : 0;
      if (total === 0) {
        onProgressChange?.("");
        return [];
      }
      if (total > 0) {
        onProgressChange?.(`0 / ${total} 서버 조회 중`);
      }

      try {
        if (normalizedServerNames.length <= 1) {
          const result = await listNcpCloudInsightDailyMax({
            regionCode,
            vpcNo,
            date,
            resourceKinds,
            ...(time ? { time } : {}),
            ...(normalizedServerNames[0]
              ? { serverName: normalizedServerNames[0] }
              : fallbackServerName
                ? { serverName: fallbackServerName }
                : {}),
          }, signal);
          if (total > 0) {
            onProgressChange?.(`${total} / ${total} 서버 조회 중`);
          }
          return result;
        }

        const results = await runInChunks(
          normalizedServerNames,
          NCP_CLOUD_INSIGHT_QUERY_CHUNK_SIZE,
          (name) =>
            listNcpCloudInsightDailyMax({
              regionCode,
              vpcNo,
              date,
              resourceKinds,
              ...(time ? { time } : {}),
              serverName: name,
            }, signal),
          (done, chunkTotal) => {
            onProgressChange?.(`${done} / ${chunkTotal} 서버 조회 중`);
          },
          signal,
          NCP_CLOUD_INSIGHT_PROGRESS_THROTTLE_MS,
        );

        return mergeCloudInsightItems([], results.flat());
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return [];
        }
        throw error;
      } finally {
        if (cloudInsightAbortControllerRef.current === abortController) {
          cloudInsightAbortControllerRef.current = null;
        }
        onProgressChange?.("");
      }
    },
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });

  return {
    ...cloudInsightQuery,
    cancelCurrentFetch() {
      cloudInsightAbortControllerRef.current?.abort();
      onProgressChange?.("");
    },
  };
}

function mergeCloudInsightItems<T extends { resourceType?: unknown; serverName?: unknown }>(
  existing: T[],
  incoming: T[],
): T[] {
  const merged = [...existing, ...incoming];
  const seen = new Set<string>();
  return merged.filter((item) => {
    const key = `${String(item.resourceType ?? "")}::${String(item.serverName ?? "")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
