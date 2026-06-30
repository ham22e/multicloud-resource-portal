import { useEffect } from "react";
import { normalizeRegionCode } from "../../account-resources/accountResourcesUtils";
import type {
  AnyResourceRow,
  NcpSubaccountRow,
  SearchScope,
} from "../../account-resources/accountResourcesTypes";
import { saveAccountResourceState } from "../../account-resources/accountResourcesTypes";
import type { SortState } from "../../../shared/components/table/DataTable";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";

type Params = {
  mode: ResourceMode;
  parsedMode: ResourceMode;
  setMode: (value: ResourceMode) => void;
  q: string;
  setQ: (value: string) => void;
  searchScope: SearchScope;
  setSearchScope: (value: SearchScope) => void;
  setSort: (value: SortState<AnyResourceRow> | null) => void;
  currentPage: number;
  setCurrentPage: (value: number | ((prev: number) => number)) => void;
  cdbEngine: CdbEngine;
  parsedCdbEngine: CdbEngine;
  setCdbEngine: (value: CdbEngine | ((current: CdbEngine) => CdbEngine)) => void;
  expandedNksNo: string;
  setNksDetailTab: (value: "detail" | "nodepool" | "node" | "access") => void;
  setSubaccountPolicyPopup: (value: NcpSubaccountRow | null) => void;
  regionCode: string;
  setRegionCode: (value: string | ((current: string) => string)) => void;
  parsedRegionCode: string;
  normalizedAccountRegion: string;
  savedRegionCode?: string;
  activeAccountRegion?: string;
  availableRegionOptions: Array<{ value: string }>;
  vpcNo: string;
  setVpcNo: (value: string | ((current: string) => string)) => void;
  parsedVpcNo: string;
  savedVpcNo?: string;
  vpcList: Array<{ vpcNo: string }>;
  selectedServerIds: Set<string>;
  setSelectedServerIds: (value: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  serverRows: Array<{ serverInstanceNo?: string }>;
  accountId: string | null;
  setManualConnectedNatIds: (value: Set<string>) => void;
};

export default function useNcpResourcePageSync({
  mode,
  parsedMode,
  setMode,
  q,
  setQ,
  searchScope,
  setSearchScope,
  setSort,
  setCurrentPage,
  cdbEngine,
  parsedCdbEngine,
  setCdbEngine,
  expandedNksNo,
  setNksDetailTab,
  setSubaccountPolicyPopup,
  regionCode,
  setRegionCode,
  parsedRegionCode,
  normalizedAccountRegion,
  savedRegionCode,
  activeAccountRegion,
  availableRegionOptions,
  vpcNo,
  setVpcNo,
  parsedVpcNo,
  savedVpcNo,
  vpcList,
  setSelectedServerIds,
  serverRows,
  accountId,
  setManualConnectedNatIds,
}: Params) {
  useEffect(() => {
    if (mode !== "subaccount") {
      setSubaccountPolicyPopup(null);
    }
  }, [mode, setSubaccountPolicyPopup]);

  useEffect(() => {
    setNksDetailTab("detail");
  }, [expandedNksNo, setNksDetailTab]);

  useEffect(() => {
    if (vpcList.length > 0) {
      setVpcNo((prev) => {
        const preferredFromStorage = prev || savedVpcNo || "";
        if (preferredFromStorage && vpcList.some((v) => v.vpcNo === preferredFromStorage)) {
          return preferredFromStorage;
        }
        return vpcList[0].vpcNo;
      });
    }
  }, [savedVpcNo, setVpcNo, vpcList]);

  useEffect(() => {
    if (availableRegionOptions.length === 0) return;

    const hasSelectedRegion = availableRegionOptions.some((option) => option.value === regionCode);
    if (!hasSelectedRegion) {
      setRegionCode(availableRegionOptions[0].value);
    }
  }, [availableRegionOptions, regionCode, setRegionCode]);

  useEffect(() => {
    if (parsedRegionCode) return;

    const nextRegion = normalizedAccountRegion || savedRegionCode || activeAccountRegion;
    if (!nextRegion) return;

    const normalizedNextRegion = normalizeRegionCode(nextRegion);
    setRegionCode((currentRegion) =>
      normalizeRegionCode(currentRegion) === normalizedNextRegion ? currentRegion : normalizedNextRegion,
    );
  }, [activeAccountRegion, normalizedAccountRegion, parsedRegionCode, savedRegionCode, setRegionCode]);

  useEffect(() => {
    if (!parsedRegionCode) return;
    setRegionCode(parsedRegionCode);
    setCurrentPage(1);
  }, [parsedRegionCode, setCurrentPage, setRegionCode]);

  useEffect(() => {
    if (!parsedVpcNo) return;
    setVpcNo(parsedVpcNo);
    setCurrentPage(1);
  }, [parsedVpcNo, setCurrentPage, setVpcNo]);

  useEffect(() => {
    if (mode === "cdb") {
      setCdbEngine((current) => {
        if (current === parsedCdbEngine) return current;
        setCurrentPage(1);
        return parsedCdbEngine;
      });
    }
  }, [mode, parsedCdbEngine, setCdbEngine, setCurrentPage]);

  useEffect(() => {
    if (parsedMode === mode) return;
    setMode(parsedMode);
    setQ("");
    setSearchScope("all");
    setSort(null);
    setCurrentPage(1);
  }, [mode, parsedMode, setCurrentPage, setMode, setQ, setSearchScope, setSort]);

  useEffect(() => {
    if (mode === "server") return;
    setSelectedServerIds(new Set());
  }, [mode, setSelectedServerIds]);

  useEffect(() => {
    if (mode !== "server") return;
    if (!vpcNo) {
      setSelectedServerIds(new Set());
      return;
    }

    const validIds = new Set(serverRows.map((server) => server.serverInstanceNo).filter(Boolean));
    setSelectedServerIds((prev) => {
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) {
          next.add(id);
        }
      }
      return next;
    });
  }, [mode, serverRows, setSelectedServerIds, vpcNo]);

  useEffect(() => {
    saveAccountResourceState(accountId || null, {
      mode,
      cdbEngine,
      regionCode,
      vpcNo,
      query: q,
      searchScope,
    });
  }, [accountId, cdbEngine, mode, q, regionCode, searchScope, vpcNo]);

  useEffect(() => {
    setManualConnectedNatIds(new Set<string>());
  }, [accountId, regionCode, setManualConnectedNatIds, vpcNo]);
}
