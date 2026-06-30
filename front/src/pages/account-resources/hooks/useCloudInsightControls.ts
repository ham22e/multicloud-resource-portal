import { useState } from "react";

type VpcOption = {
  vpcNo: string;
  vpcName: string;
};

type CloudInsightQueryParams = {
  requestVersion: number;
  regionCode: string;
  vpcNo: string;
  date: string;
  resourceKinds: { vm: boolean; mysql: boolean; postgres: boolean; redis: boolean };
  time: { start: string; end: string } | null;
  serverName: string;
  serverNames?: string[];
};

type FetchInput = {
  regionCode: string;
  vpcNo: string;
  vpcList: VpcOption[];
  allServerNames: string[];
};

type FetchResult = {
  ok: boolean;
  message?: string;
};

export default function useCloudInsightControls() {
  const [insightDate, setInsightDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [insightStartTime, setInsightStartTime] = useState("00:00");
  const [insightEndTime, setInsightEndTime] = useState("23:59");
  const [insightIncludeVm, setInsightIncludeVm] = useState(true);
  const [insightIncludeCdb, setInsightIncludeCdb] = useState(true);
  const [selectedInsightServerNames, setSelectedInsightServerNames] = useState<string[]>([]);
  const [isInsightServerSelectModalOpen, setIsInsightServerSelectModalOpen] = useState(false);
  const [insightRequested, setInsightRequested] = useState(false);
  const [insightQueryParams, setInsightQueryParams] = useState<CloudInsightQueryParams | null>(null);
  const [insightRequestVersion, setInsightRequestVersion] = useState(0);

  function toResourceKinds(includeVm: boolean, includeCdb: boolean) {
    return {
      vm: includeVm,
      mysql: includeCdb,
      postgres: includeCdb,
      redis: includeCdb,
    };
  }

  function normalizeNames(names: string[]) {
    return [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  }

  function requestFetch({ regionCode, vpcNo, vpcList, allServerNames }: FetchInput): FetchResult {
    const nextVpc = vpcNo || vpcList[0]?.vpcNo || "";
    const normalizedSelectedServerNames = normalizeNames(selectedInsightServerNames);
    const normalizedAllServerNames = normalizeNames(allServerNames);
    if (!nextVpc) {
      return { ok: false, message: "조회할 VPC가 없습니다." };
    }
    if (!insightDate) {
      return { ok: false, message: "조회 날짜를 선택해 주세요." };
    }

    const hasAnyTime = Boolean(insightStartTime || insightEndTime);
    if (hasAnyTime && (!insightStartTime || !insightEndTime)) {
      return { ok: false, message: "시작 시간과 종료 시간을 모두 입력해 주세요." };
    }
    if (insightStartTime && insightEndTime && insightStartTime >= insightEndTime) {
      return { ok: false, message: "종료 시간은 시작 시간보다 늦어야 합니다." };
    }
    if (!insightIncludeVm && !insightIncludeCdb) {
      return { ok: false, message: "VM 또는 CDB 중 최소 1개를 선택해 주세요." };
    }

    const nextServerNames =
      normalizedSelectedServerNames.length > 0
        ? normalizedSelectedServerNames
        : normalizedAllServerNames;
    if (nextServerNames.length === 0) {
      return { ok: false, message: "조회할 서버가 없습니다." };
    }

    setInsightQueryParams({
      requestVersion: insightRequestVersion + 1,
      regionCode,
      vpcNo: nextVpc,
      date: insightDate,
      resourceKinds: toResourceKinds(insightIncludeVm, insightIncludeCdb),
      time: insightStartTime && insightEndTime ? { start: insightStartTime, end: insightEndTime } : null,
      serverName: "",
      serverNames: nextServerNames,
    });
    setInsightRequestVersion((prev) => prev + 1);
    setInsightRequested(true);
    return { ok: true };
  }

  return {
    insightDate,
    setInsightDate,
    insightStartTime,
    setInsightStartTime,
    insightEndTime,
    setInsightEndTime,
    insightIncludeVm,
    setInsightIncludeVm,
    insightIncludeCdb,
    setInsightIncludeCdb,
    selectedInsightServerNames,
    setSelectedInsightServerNames,
    isInsightServerSelectModalOpen,
    setIsInsightServerSelectModalOpen,
    insightRequested,
    insightQueryParams,
    requestFetch,
  };
}
