import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { downloadKtWatchExcel, fetchKtResourceRaw } from "../api";
import { asArray, asRecord, pickArray } from "../resourceMapperUtils";
import { getKtResourceBundle } from "../resources";
import { makeKtColumns } from "../resources/tableColumns";
import type { KtRow } from "../types";
import { runInChunks } from "../../../shared/lib/async";

type UseKtMonitoringControllerParams = {
  activeAccountId: string;
  isMonitoringMode: boolean;
};

type MonitoringServerOption = {
  id: string;
  name: string;
  zone: string;
  ip: string;
};

const KT_MONITORING_QUERY_CHUNK_SIZE = 10;
const KT_MONITORING_PROGRESS_THROTTLE_MS = 150;

function extractKtMonitoringItems(payload: unknown): Array<Record<string, unknown>> {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["items", "data", "list"]),
    pickArray(payload, ["items", "data", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  return asArray(list).map((item) => asRecord(item));
}

export function useKtMonitoringController({
  activeAccountId,
  isMonitoringMode,
}: UseKtMonitoringControllerParams) {
  const [monitorRequestVersion, setMonitorRequestVersion] = useState(0);
  const [monitorSelectedServers, setMonitorSelectedServers] = useState<string[]>([]);
  const [monitorAppliedServers, setMonitorAppliedServers] = useState<string[]>([]);
  const [monitorAppliedScope, setMonitorAppliedScope] = useState<"selected" | "all">("selected");
  const [isMonitoringServerModalOpen, setIsMonitoringServerModalOpen] = useState(false);
  const [monitorLastFetchedAt, setMonitorLastFetchedAt] = useState<string | null>(null);
  const [monitorProgressText, setMonitorProgressText] = useState("");
  const monitoringAbortControllerRef = useRef<AbortController | null>(null);
  const monitoringQueryKey = useMemo(
    () => [
      "network",
      "kt",
      activeAccountId,
      "monitoring-compare",
      monitorAppliedScope,
      [...monitorAppliedServers].sort().join("|"),
      monitorRequestVersion,
    ],
    [activeAccountId, monitorAppliedScope, monitorAppliedServers, monitorRequestVersion],
  );

  const monitoringServerQuery = useQuery({
    queryKey: ["network", "kt", activeAccountId, "monitoring-server-options"],
    queryFn: () => fetchKtResourceRaw("server"),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    enabled: isMonitoringMode,
  });

  const monitoringMetricQuery = useQuery({
    queryKey: monitoringQueryKey,
    queryFn: async () => {
      monitoringAbortControllerRef.current?.abort();
      const abortController = new AbortController();
      const signal = abortController.signal;
      monitoringAbortControllerRef.current = abortController;
      const total = monitorAppliedServers.length;
      if (total > 0) {
        setMonitorProgressText(`0 / ${total} 서버 조회 중`);
      }

      try {
        return await runInChunks(
          monitorAppliedServers,
          KT_MONITORING_QUERY_CHUNK_SIZE,
          (serverName) =>
            fetchKtResourceRaw("monitoring", {
              serverName,
              signal,
            }),
          (done, chunkTotal) => {
            setMonitorProgressText(`${done} / ${chunkTotal} 서버 조회 중`);
          },
          signal,
          KT_MONITORING_PROGRESS_THROTTLE_MS,
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return [];
        }
        throw error;
      } finally {
        if (monitoringAbortControllerRef.current === abortController) {
          monitoringAbortControllerRef.current = null;
        }
        setMonitorProgressText("");
      }
    },
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    enabled: isMonitoringMode && monitorAppliedServers.length > 0,
  });

  const monitoringServerOptions = useMemo<MonitoringServerOption[]>(() => {
    if (!isMonitoringMode) return [];
    const serverBundle = getKtResourceBundle("server", monitoringServerQuery.data);
    const optionMap = new Map<string, MonitoringServerOption>();
    for (const row of serverBundle.rows) {
      const name = String(row.name ?? "").trim();
      if (!name || optionMap.has(name)) continue;
      optionMap.set(name, {
        id: String(row.id ?? name),
        name,
        zone: String(row.zone ?? "-"),
        ip: String(row.ip ?? "-"),
      });
    }
    return Array.from(optionMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [isMonitoringMode, monitoringServerQuery.data]);

  const monitoringServerOptionMap = useMemo(
    () => new Map(monitoringServerOptions.map((option) => [option.name, option])),
    [monitoringServerOptions],
  );

  const monitoringMetricPayloads = useMemo(() => {
    if (!isMonitoringMode || monitoringMetricQuery.data == null) return [];
    return Array.isArray(monitoringMetricQuery.data) ? monitoringMetricQuery.data : [monitoringMetricQuery.data];
  }, [isMonitoringMode, monitoringMetricQuery.data]);

  const monitoringRows = useMemo(() => {
    if (!isMonitoringMode) return [];
    return monitoringMetricPayloads.flatMap((payload) => getKtResourceBundle("monitoring", payload).rows);
  }, [isMonitoringMode, monitoringMetricPayloads]);

  const monitoringEmptyMessage = useMemo(() => {
    if (monitorAppliedScope === "all") {
      return "조회된 전체 서버 Monitoring 데이터가 없습니다.";
    }
    if (monitorAppliedServers.length > 0) {
      return "조회된 KT Monitoring 데이터가 없습니다.";
    }
    return "비교할 서버를 선택한 뒤 조회하기를 눌러주세요.";
  }, [monitorAppliedScope, monitorAppliedServers.length]);

  const monitoringExcelItems = useMemo(() => {
    if (!isMonitoringMode) return [];
    return monitoringMetricPayloads.flatMap((payload) => extractKtMonitoringItems(payload));
  }, [isMonitoringMode, monitoringMetricPayloads]);

  const monitoringComparisonRows = useMemo(() => {
    if (!isMonitoringMode) return [];
    const rowMap = new Map<string, KtRow>();
    for (const row of monitoringRows) {
      const serverName = String(row.server ?? "").trim();
      if (!serverName) continue;
      rowMap.set(serverName, row);
    }
    return monitorAppliedServers.map((name) => {
      const option = monitoringServerOptionMap.get(name);
      const row = rowMap.get(name);

      return {
        id: row?.id ?? name,
        zone: row?.zone ?? option?.zone ?? "-",
        ip: row?.ip ?? option?.ip ?? "-",
        server: row?.server ?? name,
        cpuMax: row?.cpuMax ?? "-",
        memoryMax: row?.memoryMax ?? "-",
        cpuMaxTime: row?.cpuMaxTime ?? "-",
        memoryMaxTime: row?.memoryMaxTime ?? "-",
      };
    });
  }, [isMonitoringMode, monitorAppliedServers, monitoringRows, monitoringServerOptionMap]);

  const monitoringColumns = useMemo(
    () => makeKtColumns("monitoring", monitorAppliedScope === "all" ? monitoringRows : monitoringComparisonRows),
    [monitorAppliedScope, monitoringComparisonRows, monitoringRows],
  );

  const monitoringDisplayRows = useMemo(
    () => (monitorAppliedScope === "all" ? monitoringRows : monitoringComparisonRows),
    [monitorAppliedScope, monitoringComparisonRows, monitoringRows],
  );

  const canRunMonitoringQuery = useMemo(() => {
    if (!isMonitoringMode) return false;
    return !monitoringServerQuery.isLoading && !monitoringServerQuery.isFetching && monitoringServerOptions.length > 0;
  }, [
    isMonitoringMode,
    monitoringServerOptions.length,
    monitoringServerQuery.isFetching,
    monitoringServerQuery.isLoading,
  ]);

  useEffect(() => {
    if (!isMonitoringMode) return;
    if (monitoringMetricQuery.isSuccess && (monitorAppliedScope === "all" || monitorAppliedServers.length > 0)) {
      const now = new Date();
      setMonitorLastFetchedAt(
        now.toLocaleString("ko-KR", {
          hour12: false,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    }
  }, [isMonitoringMode, monitorAppliedScope, monitoringMetricQuery.isSuccess, monitorAppliedServers.length, monitoringMetricQuery.data]);

  function resetMonitoringState() {
    monitoringAbortControllerRef.current?.abort();
    setMonitorSelectedServers([]);
    setMonitorAppliedServers([]);
    setMonitorAppliedScope("selected");
    setIsMonitoringServerModalOpen(false);
    setMonitorLastFetchedAt(null);
    setMonitorProgressText("");
  }

  function openMonitoringServerModal() {
    setIsMonitoringServerModalOpen(true);
  }

  function closeMonitoringServerModal() {
    setIsMonitoringServerModalOpen(false);
  }

  function applyMonitoringServerSelection(names: string[]) {
    setMonitorSelectedServers(names);
  }

  function applyMonitoringSelection() {
    if (monitoringServerOptions.length === 0) {
      return;
    }
    const nextScope = monitorSelectedServers.length > 0 ? "selected" : "all";
    const nextAppliedServers =
      nextScope === "selected"
        ? [...monitorSelectedServers]
        : monitoringServerOptions.map((option) => option.name);
    setMonitorAppliedScope(nextScope);
    setMonitorAppliedServers(nextAppliedServers);
    setMonitorRequestVersion((prev) => prev + 1);
    setMonitorLastFetchedAt(null);
  }

  function clearMonitoringSelection() {
    setMonitorSelectedServers([]);
    setMonitorAppliedServers([]);
    setMonitorAppliedScope("selected");
    setMonitorLastFetchedAt(null);
  }

  async function downloadMonitoringExcel() {
    try {
      await downloadKtWatchExcel(monitoringExcelItems);
    } catch {}
  }

  async function refetchMonitoring() {
    await monitoringServerQuery.refetch();
    if (monitorAppliedServers.length > 0) {
      await monitoringMetricQuery.refetch();
    }
  }

  async function cancelMonitoringQuery() {
    monitoringAbortControllerRef.current?.abort();
    setMonitorProgressText("");
  }

  return {
    canRunMonitoringQuery,
    isMonitoringServerModalOpen,
    isMonitoringLoading:
      monitoringMetricQuery.isFetching || monitorProgressText.trim().length > 0,
    isMonitoringServerLoading: monitoringServerQuery.isLoading,
    lastFetchedAt: monitorLastFetchedAt,
    monitorAppliedScope,
    monitorProgressText,
    monitorSelectedServers,
    monitoringColumns,
    monitoringDisplayRows,
    monitoringEmptyMessage,
    monitoringExcelItemsLength: monitoringExcelItems.length,
    monitoringServerOptions,
    openMonitoringServerModal,
    closeMonitoringServerModal,
    applyMonitoringServerSelection,
    applyMonitoringSelection,
    cancelMonitoringQuery,
    clearMonitoringSelection,
    downloadMonitoringExcel,
    refetchMonitoring,
    resetMonitoringState,
  };
}
