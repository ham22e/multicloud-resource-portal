import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { Column } from "../shared/components/table/DataTable";
import Button from "../shared/components/ui/Button";
import { getActiveAccountFromStorage } from "../features/accounts/accountStorage";
import { type CdbEngine, type ResourceMode } from "../shared/constants/resourceConfig";
import "./AccountResourcesPage.css";

import {
  isValidResourceMode,
  type SearchScope,
  type PageLocationState,
  REGION_OPTIONS,
  loadAccountResourceState,
  type NcpVpcRow,
  type NcpAclRow,
  type NcpSubnetRow,
  type NcpNatRow,
  type NcpAcgRow,
  type NcpCdbRow,
  type NcpServerRow,
  type NcpCdbBackupRow,
  type NcpPublicIpRow,
  type NcpStorageRow,
  type NcpNasRow,
  type NcpObjectBucketRow,
  type NcpNksRow,
  type NcpCloudInsightRow,
  type NcpSubaccountRow,
  type NcpCertificateRow,
  type NcpLoadBalancerRow,
  type NcpTargetGroupRow,
  type AnyResourceRow,
} from "./account-resources/accountResourcesTypes";
import {
  buildFilteredLoadBalancerRows,
  buildFilteredObjectStorageRows,
  buildFilteredPublicIpRows,
  buildFilteredStorageRows,
  buildFilteredNasRows,
  buildFilteredTargetGroupRows,
  buildFilteredCdbBackupRows,
  buildFilteredCdbMysqlRows,
  buildFilteredCdbPostgresRows,
  buildFilteredCdbCacheRows,
} from "./account-resources/accountResourcesRowAdapters";

import {
  createModeLabel,
  classifyStatus,
  statusText,
  toText,
  toGbText,
  rowMatchesSearch,
  asRecord,
  normalizeRegionCode,
  getResourceCategoryLabel,
  formatDateTime,
  hasRouteConnectionInRecord,
  type StatusBucket,
} from "./account-resources/accountResourcesUtils";
import { resolveActiveRows } from "./account-resources/accountResourcesTable";
import { createNcpResourceTableData } from "./ncp-resources";
import AccountResourceOverlays from "./account-resources/components/AccountResourceOverlays";
import ResourceNavBar from "./account-resources/components/ResourceNavBar";
import SubaccountCreateModal from "./account-resources/components/SubaccountCreateModal";
import useCloudInsightControls from "./account-resources/hooks/useCloudInsightControls";
import useAccountResourceHandlers from "./account-resources/hooks/useAccountResourceHandlers";
import useTargetGroupConnection from "./account-resources/hooks/useTargetGroupConnection";
import useLoadBalancerPopup from "./account-resources/hooks/useLoadBalancerPopup";
import useResourcePageOverlays from "./account-resources/hooks/useResourcePageOverlays";
import useResourcePageUiState from "./account-resources/hooks/useResourcePageUiState";
import useResourcePageRouteMessage from "./account-resources/hooks/useResourcePageRouteMessage";
import NcpAcgRulePopup from "./ncp-resources/components/NcpAcgRulePopup";
import NcpCloudInsightServerSelectModal from "./ncp-resources/components/NcpCloudInsightServerSelectModal";
import NcpDashboard from "./ncp-resources/components/NcpDashboard";
import NcpExpandedRowContent from "./ncp-resources/components/NcpExpandedRowContent";
import NcpResourceHeader from "./ncp-resources/components/NcpResourceHeader";
import NcpResourceListSection from "./ncp-resources/components/NcpResourceListSection";
import ResourceStatusRollup from "./ncp-resources/components/ResourceStatusRollup";
import NcpResourceToolbar from "./ncp-resources/components/NcpResourceToolbar";
import ServerLoginKeyManagerModal from "./account-resources/components/ServerLoginKeyManagerModal";
import NcpSubaccountPolicyPopup from "./ncp-resources/components/NcpSubaccountPolicyPopup";
import useNcpAcgRuleActions from "./ncp-resources/hooks/useNcpAcgRuleActions";
import useNcpAllVpcAttachServerRows from "./ncp-resources/hooks/useNcpAllVpcAttachServerRows";
import useNcpListViewState from "./ncp-resources/hooks/useNcpListViewState";
import useNcpNasAccessModal from "./ncp-resources/hooks/useNcpNasAccessModal";
import useNcpNasAccessAction from "./ncp-resources/hooks/useNcpNasAccessAction";
import useNcpObjectStorageCreateAction from "./ncp-resources/hooks/useNcpObjectStorageCreateAction";
import useNcpPageRouteState from "./ncp-resources/hooks/useNcpPageRouteState";
import useNcpPageUiLocalState from "./ncp-resources/hooks/useNcpPageUiLocalState";
import useNcpCertificateCreateAction from "./ncp-resources/hooks/useNcpCertificateCreateAction";
import useNcpResourcePageController from "./ncp-resources/hooks/useNcpResourcePageController";
import useNcpResourcePageSync from "./ncp-resources/hooks/useNcpResourcePageSync";
import useNcpResourceQueryState from "./ncp-resources/hooks/useNcpResourceQueryState";
import useNcpResourceRefresh from "./ncp-resources/hooks/useNcpResourceRefresh";
import useNcpResourceInteractionHandlers from "./ncp-resources/hooks/useNcpResourceInteractionHandlers";
import useNcpServerActions from "./ncp-resources/hooks/useNcpServerActions";
import useNcpServerSelectionState from "./ncp-resources/hooks/useNcpServerSelectionState";
import useNcpServerCredentialExport from "./ncp-resources/hooks/useNcpServerCredentialExport";
import useNcpStorageAttachModal from "./ncp-resources/hooks/useNcpStorageAttachModal";
import useNcpStorageAttachAction from "./ncp-resources/hooks/useNcpStorageAttachAction";
import useNcpSubaccountActions from "./ncp-resources/hooks/useNcpSubaccountActions";
import useNcpSubaccountCreateState from "./ncp-resources/hooks/useNcpSubaccountCreateState";
import { resolveNcpListEmptyText } from "./ncp-resources/shared/emptyState";
import {
  getNcpTableRowClassName,
  handleNcpTableRowClick,
} from "./ncp-resources/shared/tableBehavior";

const loadingTextNode = (
  <span className="network-resource-page__loading network-resource-page__loading--dots" aria-live="polite">
    조회중
    <span className="resource-loading-dots" aria-hidden="true">
      <span className="resource-loading-dot">.</span>
      <span className="resource-loading-dot">.</span>
      <span className="resource-loading-dot">.</span>
    </span>
  </span>
);

function mapNcpServerToRow(server: Record<string, unknown>): NcpServerRow {
  const status = statusText(
    (server.serverInstanceStatusName as string | undefined) || (typeof server.serverInstanceStatus === "string"
      ? { codeName: server.serverInstanceStatus as string }
      : server.serverInstanceStatus),
  );

  return {
    id: String(server.serverInstanceNo ?? ""),
    name: String(server.serverName ?? "-") || "-",
    hypervisor: toText((server as Record<string, unknown>).hypervisorType),
    os: toText((server as Record<string, unknown>).osName),
    serverType: toText((server as Record<string, unknown>).serverType),
    publicIp: String(server.publicIp ?? "-") || "-",
    vpcName: String(server.vpcName ?? "-") || "-",
    subnetNo: toText((server as Record<string, unknown>).subnetNo, ""),
    subnetName: toText((server as Record<string, unknown>).subnetName),
    cpu: toText((server as Record<string, unknown>).cpu),
    memory: toGbText((server as Record<string, unknown>).memorySize),
    statusLabel: status,
    loginKeyName: toText((server as Record<string, unknown>).loginKeyName, ""),
    status,
    raw: server,
  };
}

const DEFAULT_SUBACCOUNT_POLICY_NO = [
  "56377a60-eec0-11eb-bf22-246e96591594",
  "d2336850-dfd3-11eb-80f5-005056a73730",
] as const;

export default function AccountResourcesPage() {
  const location = useLocation();
  const state = (location.state as PageLocationState) || {};
  const [searchParams] = useSearchParams();
  const activeAccount = getActiveAccountFromStorage();
  const accountId = activeAccount?.id || null;
  const savedState = useMemo(() => loadAccountResourceState(accountId), [accountId]);
  const isDashboardView = searchParams.get("view") === "dashboard";

  const parsedMode = useMemo<ResourceMode>(() => {
    const modeParam = searchParams.get("mode");
    if (isValidResourceMode(modeParam)) return modeParam;
    return "vpc";
  }, [searchParams]);

  const parsedRegionCode = useMemo(() => {
    const fromSearch = searchParams.get("regionCode");
    const normalized = normalizeRegionCode(fromSearch || undefined);
    return normalized || "";
  }, [searchParams]);

  const parsedVpcNo = useMemo(() => {
    const raw = searchParams.get("vpcNo");
    return raw?.trim() || "";
  }, [searchParams]);

  const parsedCdbEngine = useMemo<CdbEngine>(() => {
    const cdb = searchParams.get("cdb");
    if (cdb === "mysql" || cdb === "postgres" || cdb === "redis" || cdb === "backup") {
      return cdb;
    }
    return "mysql";
  }, [searchParams]);

  const normalizedAccountRegion = normalizeRegionCode(state.accountRegion || activeAccount?.region);

  const {
    mode,
    setMode,
    cdbEngine,
    setCdbEngine,
    regionCode,
    setRegionCode,
    vpcNo,
    setVpcNo,
  } = useNcpPageRouteState({
    parsedMode,
    parsedCdbEngine,
    parsedRegionCode,
    normalizedAccountRegion,
    savedRegionCode: savedState.regionCode,
    activeAccountRegion: activeAccount?.region,
    savedVpcNo: savedState.vpcNo,
    parsedVpcNo,
  });
  const {
    q,
    setQ,
    searchScope,
    setSearchScope,
    sort,
    setSort,
    pageSize,
    setPageSize,
    currentPage,
    setCurrentPage,
  } = useNcpListViewState({
    savedQuery: savedState.query,
    savedSearchScope: savedState.searchScope,
  });
  const {
    selectedServerIds,
    setSelectedServerIds,
    pendingServerAction,
    setPendingServerAction,
  } = useNcpServerSelectionState();
  const {
    subaccountPolicyPopup,
    setSubaccountPolicyPopup,
    isServerCredentialExporting,
    setIsServerCredentialExporting,
    isManualRefreshing,
    setIsManualRefreshing,
    isNasAccessSubmitting,
    setIsNasAccessSubmitting,
    isStorageAttachSubmitting,
    setIsStorageAttachSubmitting,
    serverCredentialFileInputRef,
    ruleForm,
    setRuleForm,
    manualConnectedNatIds,
    setManualConnectedNatIds,
    expandedLoadBalancerNo,
    setExpandedLoadBalancerNo,
    expandedNksNo,
    setExpandedNksNo,
    nksDetailTab,
    setNksDetailTab,
  } = useNcpPageUiLocalState();
  const {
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
    requestFetch: requestCloudInsightFetch,
  } = useCloudInsightControls();
  const [cloudInsightProgressText, setCloudInsightProgressText] = useState("");
  const [isServerLoginKeyManagerOpen, setIsServerLoginKeyManagerOpen] = useState(false);
  const [dense, setDense] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusBucket | "all">("all");
  const {
    activeAcgNoForRules,
    activeAcgRuleDirection,
    selectedAcgRuleType,
    setSelectedAcgRuleType,
    selectedAcgRuleAcgNo,
    setSelectedAcgRuleAcgNo,
    selectedAcgRuleDirection,
    setSelectedAcgRuleDirection,
    expandedAcgNo,
    setExpandedAcgNo,
    expandedCdbNo,
    setExpandedCdbNo,
    selectedCdbNo,
    setSelectedCdbNo,
  } = useResourcePageUiState({
    mode,
  });

  const {
    routeActionMessage,
    routeActionKind,
    clearRouteActionMessage,
    showRouteMessage,
  } = useResourcePageRouteMessage({
    mode,
    regionCode,
    vpcNo,
  });
  const {
    openCreateSubaccount,
    setOpenCreateSubaccount,
    isCreatingSubaccount,
    setIsCreatingSubaccount,
    isSubaccountAliasLoading,
    subaccountAlias,
    setSubaccountAlias,
    subaccountCreateError,
    setSubaccountCreateError,
    openCreateSubaccountModal,
    closeCreateSubaccountModal,
  } = useNcpSubaccountCreateState({
    mode,
  });
  const {
    openNasAccessModal,
    selectedNasRow,
    setOpenNasAccessModal,
    selectedNasAttachVpcNo,
    nasAccessByServerId,
    setNasAccessByServerId,
    nasAccessError,
    setNasAccessError,
    openNasAccessControlModal,
    closeNasAccessControlModal,
    handleNasVpcChange,
    toggleNasAccess,
    toggleAllNasAccess,
  } = useNcpNasAccessModal({
    isNasAccessSubmitting,
    showRouteMessage,
  });
  const {
    selectedStorageRow,
    openStorageAttachModal,
    setOpenStorageAttachModal,
    selectedStorageAttachVpcNo,
    selectedStorageServerId,
    setSelectedStorageServerId,
    storageAttachError,
    setStorageAttachError,
    openStorageAttachControlModal,
    closeStorageAttachControlModal,
    handleStorageVpcChange,
  } = useNcpStorageAttachModal({
    isStorageAttachSubmitting,
    showRouteMessage,
  });
  const hasSelectedAccount = Boolean(accountId);

  const accountAlias = state.accountAlias || activeAccount?.alias || "NCP 계정";
  const queryText = q.trim().toLowerCase();

  const availableRegionOptions = useMemo(() => {
    return [...REGION_OPTIONS];
  }, []);
  const {
    vpcList,
    vpcName,
    ncpVpcsQuery,
    ncpAclQuery,
    ncpSubnetQuery,
    ncpServerQuery,
    ncpCloudInsightServerOptionsQuery,
    ncpNasAttachServerQuery,
    ncpStorageAttachServerQuery,
    ncpNatQuery,
    ncpLoadBalancerQuery,
    ncpTargetGroupQuery,
    ncpPublicIpQuery,
    ncpAcgQuery,
    ncpAcgInboundRulesQuery,
    ncpAcgOutboundRulesQuery,
    ncpCdbMysqlQuery,
    ncpCloudInsightMysqlOptionsQuery,
    ncpCdbPostgresQuery,
    ncpCloudInsightPostgresOptionsQuery,
    ncpCdbCacheQuery,
    ncpCloudInsightCacheOptionsQuery,
    ncpCdbBackupQuery,
    ncpStorageQuery,
    ncpNasQuery,
    ncpObjectStorageQuery,
    ncpNksQuery,
    ncpSubaccountQuery,
    ncpCertificateQuery,
    ncpCloudInsightQuery,
    cancelCloudInsightQuery,
    createVpc,
    createAcl,
    createSubnet,
    createNat,
    createAcg,
    createServer,
    createCertificate,
    startNcpServers,
    stopNcpServers,
    addNatRoute,
    addAcgInboundRule,
    addAcgOutboundRule,
    addNcpTargetGroupServer,
    isCreatingObjectStorage,
    setIsCreatingObjectStorage,
    objectStorageSubmitError,
    setObjectStorageSubmitError,
    isCreatingCertificate,
    setIsCreatingCertificate,
    certificateSubmitError,
    setCertificateSubmitError,
    acgRuleFeedback,
    setAcgRuleFeedback,
    selectedAcgMeta,
    selectedAcgRuleRows,
    isSelectedAcgRuleLoading,
    modeConfig,
    activeImportMode,
  } = useNcpResourcePageController({
    mode,
    cdbEngine,
    regionCode,
    vpcNo,
    accountId,
    hasSelectedAccount,
    isDashboardView,
    selectedNasAttachVpcNo,
    openNasAccessModal,
    selectedStorageAttachVpcNo,
    openStorageAttachModal,
    activeAcgNoForRules,
    activeAcgRuleDirection,
    selectedAcgRuleAcgNo,
    setSelectedAcgRuleAcgNo,
    insightIncludeVm,
    insightIncludeCdb,
    insightQueryParams,
    insightDate,
    onCloudInsightProgressChange: setCloudInsightProgressText,
  });

  const cloudInsightServerOptions = useMemo(() => {
    const optionMap = new Map<string, { id: string; name: string; resourceType: string; ip: string }>();
    const upsertOption = (name: string, option: { id: string; name: string; resourceType: string; ip: string }) => {
      const normalizedName = toText(name, "").trim();
      if (!normalizedName || optionMap.has(normalizedName)) return;
      optionMap.set(normalizedName, option);
    };

    for (const server of ncpCloudInsightServerOptionsQuery.data ?? []) {
      const name = toText(server.serverName, "").trim();
      upsertOption(name, {
        id: toText(server.serverInstanceNo, name),
        name,
        resourceType: "VM",
        ip: toText(server.privateIp || server.publicIp, "-"),
      });
    }

    for (const item of ncpCloudInsightMysqlOptionsQuery.data ?? []) {
      for (const server of item.cloudMysqlServerInstanceList ?? []) {
        const roleCode = toText(server.cloudMysqlServerRole && typeof server.cloudMysqlServerRole === "object"
          ? server.cloudMysqlServerRole.code
          : "", "").toUpperCase();
        if (roleCode && !["M", "A"].includes(roleCode)) continue;
        const name = toText(server.cloudMysqlServerName, "").trim();
        upsertOption(name, {
          id: toText(server.cloudMysqlServerInstanceNo, name),
          name,
          resourceType: "CDB(MySQL)",
          ip: toText(server.privateIp, "-"),
        });
      }
    }

    for (const item of ncpCloudInsightPostgresOptionsQuery.data ?? []) {
      for (const server of item.cloudPostgresqlServerInstanceList ?? []) {
        const roleCode = toText(server.cloudPostgresqlServerRole && typeof server.cloudPostgresqlServerRole === "object"
          ? server.cloudPostgresqlServerRole.code
          : "", "").toUpperCase();
        if (roleCode && !["M", "A"].includes(roleCode)) continue;
        const name = toText(server.cloudPostgresqlServerName, "").trim();
        upsertOption(name, {
          id: toText(server.cloudPostgresqlServerInstanceNo, name),
          name,
          resourceType: "CDB(PostgreSQL)",
          ip: toText(server.privateIp, "-"),
        });
      }
    }

    for (const item of ncpCloudInsightCacheOptionsQuery.data ?? []) {
      for (const server of item.cloudCacheServerInstanceList ?? []) {
        const roleCode = toText(server.cloudCacheServerRole && typeof server.cloudCacheServerRole === "object"
          ? server.cloudCacheServerRole.code
          : "", "").toUpperCase();
        if (roleCode && !["M", "A"].includes(roleCode)) continue;
        const name = toText(server.cloudCacheServerName, "").trim();
        upsertOption(name, {
          id: toText(server.cloudCacheServerInstanceNo, name),
          name,
          resourceType: "CDB(Redis)",
          ip: toText(server.privateIp, "-"),
        });
      }
    }

    return Array.from(optionMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [
    ncpCloudInsightCacheOptionsQuery.data,
    ncpCloudInsightMysqlOptionsQuery.data,
    ncpCloudInsightPostgresOptionsQuery.data,
    ncpCloudInsightServerOptionsQuery.data,
  ]);

  const cloudInsightAllServerNames = useMemo(() => {
    return cloudInsightServerOptions
      .filter((option) => {
        if (insightIncludeVm && insightIncludeCdb) return true;
        if (insightIncludeVm) return option.resourceType === "VM";
        if (insightIncludeCdb) return option.resourceType !== "VM";
        return false;
      })
      .map((option) => option.name);
  }, [cloudInsightServerOptions, insightIncludeCdb, insightIncludeVm]);

  const isCloudInsightServerOptionsLoading =
    ncpCloudInsightServerOptionsQuery.isLoading ||
    ncpCloudInsightServerOptionsQuery.isFetching ||
    ncpCloudInsightMysqlOptionsQuery.isLoading ||
    ncpCloudInsightMysqlOptionsQuery.isFetching ||
    ncpCloudInsightPostgresOptionsQuery.isLoading ||
    ncpCloudInsightPostgresOptionsQuery.isFetching ||
    ncpCloudInsightCacheOptionsQuery.isLoading ||
    ncpCloudInsightCacheOptionsQuery.isFetching;

  const acgPolicyVpcName = selectedAcgMeta?.vpcName || vpcName || "";

  useNcpResourcePageSync({
    mode,
    parsedMode,
    setMode,
    q,
    setQ,
    searchScope,
    setSearchScope,
    setSort,
    currentPage,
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
    savedRegionCode: savedState.regionCode,
    activeAccountRegion: activeAccount?.region,
    availableRegionOptions,
    vpcNo,
    setVpcNo,
    parsedVpcNo,
    savedVpcNo: savedState.vpcNo,
    vpcList,
    selectedServerIds,
    setSelectedServerIds,
    serverRows: ncpServerQuery.data ?? [],
    accountId,
    setManualConnectedNatIds,
  });

  const filteredVpcRows: NcpVpcRow[] = useMemo(
    () =>
      vpcList
        .map((vpc) => ({
          id: vpc.vpcNo,
          name: vpc.vpcName || "-",
          cidr: vpc.ipv4CidrBlock || "-",
          region: vpc.regionCode || regionCode,
          status: statusText(vpc.vpcStatus),
          createdAt: formatDateTime(vpc.createDate),
          raw: vpc,
        }))
        .filter(() => true),
    [regionCode, vpcList],
  );

  const filteredAclRows: NcpAclRow[] = useMemo(
    () =>
      (ncpAclQuery.data ?? []).map((acl) => ({
        id: acl.networkAclNo,
        name: acl.networkAclName || "-",
        vpcName: acl.vpcName || "-",
        status: statusText(acl.networkAclStatus),
        isDefault: acl.isDefault ? "기본" : "일반",
        raw: acl,
      }))
        .filter(() => true),
    [ncpAclQuery.data],
  );

  const filteredSubnetRows: NcpSubnetRow[] = useMemo(
    () =>
      (ncpSubnetQuery.data ?? []).map((subnet) => ({
        id: subnet.subnetNo,
        name: subnet.subnetName || "-",
        subnet: subnet.subnet || "-",
        zone: String((subnet as Record<string, unknown>).zoneCode || subnet.subnet || "-"),
        vpcName: subnet.vpcName || "-",
        acl: subnet.networkAclName || "-",
        type: statusText(subnet.subnetType),
        usage: statusText(subnet.usageType),
        status: statusText(subnet.subnetStatus),
        raw: subnet,
      }))
        .filter(() => true),
    [ncpSubnetQuery.data],
  );

  const filteredServerRows: NcpServerRow[] = useMemo(
    () =>
      (ncpServerQuery.data ?? []).map((server) => mapNcpServerToRow(server as unknown as Record<string, unknown>))
        .filter(() => true),
    [ncpServerQuery.data],
  );
  const nasAttachServerRows: NcpServerRow[] = useMemo(
    () =>
      (ncpNasAttachServerQuery.data ?? []).map((server) => mapNcpServerToRow(server as unknown as Record<string, unknown>))
        .filter(() => true),
    [ncpNasAttachServerQuery.data],
  );
  const storageAttachServerRows: NcpServerRow[] = useMemo(
    () =>
      (ncpStorageAttachServerQuery.data ?? []).map((server) => mapNcpServerToRow(server as unknown as Record<string, unknown>))
        .filter(() => true),
    [ncpStorageAttachServerQuery.data],
  );
  const { allVpcAttachServerRows, isAllVpcAttachServerLoading, allVpcAttachServerError } = useNcpAllVpcAttachServerRows({
    hasSelectedAccount,
    openNasAccessModal,
    openStorageAttachModal,
    selectedNasAttachVpcNo,
    selectedStorageAttachVpcNo,
    regionCode,
    vpcList,
    mapServerRow: mapNcpServerToRow,
  });
  const nasAttachServerRowsForModal = selectedNasAttachVpcNo === "__all__" ? allVpcAttachServerRows : nasAttachServerRows;
  const storageAttachServerRowsForModal =
    selectedStorageAttachVpcNo === "__all__" ? allVpcAttachServerRows : storageAttachServerRows;
  const isNasAttachServerLoading =
    selectedNasAttachVpcNo === "__all__"
      ? isAllVpcAttachServerLoading
      : (ncpNasAttachServerQuery.isLoading || ncpNasAttachServerQuery.isFetching);
  const isStorageAttachServerLoading =
    selectedStorageAttachVpcNo === "__all__"
      ? isAllVpcAttachServerLoading
      : (ncpStorageAttachServerQuery.isLoading || ncpStorageAttachServerQuery.isFetching);
  const nasAttachServerStatusMessage =
    selectedNasAttachVpcNo === "__all__"
      ? allVpcAttachServerError
      : (ncpNasAttachServerQuery.error ? "서버 조회에 실패했습니다." : "");
  const storageAttachServerStatusMessage =
    selectedStorageAttachVpcNo === "__all__"
      ? allVpcAttachServerError
      : (ncpStorageAttachServerQuery.error ? "서버 조회에 실패했습니다." : "");

  const filteredNatRows: NcpNatRow[] = useMemo(
    () =>
      (ncpNatQuery.data ?? []).map((item) => ({
        id: item.natGatewayInstanceNo,
        name: item.natGatewayName || "-",
        zone: item.zoneCode || "-",
        vpcName: item.vpcName || "-",
        subnetName: item.subnetName || "-",
        publicIp: item.publicIp || "-",
        type: statusText(item.natGatewayType),
        status: statusText(item.natGatewayInstanceStatus),
        routeConnected:
          hasRouteConnectionInRecord(item) || manualConnectedNatIds.has(item.natGatewayInstanceNo),
        raw: item,
      }))
        .filter(() => true),
    [manualConnectedNatIds, ncpNatQuery.data],
  );

  const filteredPublicIpRows: NcpPublicIpRow[] = useMemo(
    () => buildFilteredPublicIpRows(ncpPublicIpQuery.data ?? [], vpcName),
    [ncpPublicIpQuery.data, vpcName],
  );

  const filteredNksRows: NcpNksRow[] = useMemo(
    () =>
      (ncpNksQuery.data ?? []).map((cluster) => {
        const raw = asRecord(cluster) ?? {};
        const statusRaw = toText(raw.status, "-");
        const status =
          statusRaw === "RUNNING"
            ? "운영중"
            : statusRaw === "WORKING"
              ? "작업중"
              : statusRaw === "CREATING"
                ? "생성중"
                : statusRaw === "DELETING"
                  ? "삭제중"
                  : statusRaw;
        const nodePools = Array.isArray(raw.nodePool)
          ? (raw.nodePool as Array<Record<string, unknown>>)
            .map((pool) => toText(pool.name, "-"))
            .filter((name) => name !== "-")
            .join(", ")
          : "-";
        return {
          id: toText(raw.uuid, toText(raw.name, "nks")),
          name: toText(raw.name, "-"),
          clusterName: toText(raw.name, "-"),
          hypervisor: toText(raw.hypervisorCode, "-"),
          k8sVersion: toText(raw.k8sVersion, "-"),
          nodeCount: toText(raw.nodeCount, "-"),
          capacity: toText(raw.capacity, "-"),
          vpcName: toText(raw.vpcName, "-"),
          nodePools: nodePools || "-",
          status,
          raw: cluster,
        };
      }),
    [ncpNksQuery.data],
  );

  const filteredSubaccountRows: NcpSubaccountRow[] = useMemo(
    () =>
      (ncpSubaccountQuery.data ?? []).map((account) => {
        const raw = asRecord(account) ?? {};
        const policyNames = Array.isArray(raw.policies)
          ? (raw.policies as Array<Record<string, unknown>>)
            .map((policy) => toText(policy.policyName, "-"))
            .filter((name) => name !== "-")
          : [];
        const policies = policyNames.length > 0 ? policyNames.join(", ") : "-";
        const status = raw.active === true ? "사용 중" : "정지";
        return {
          id: toText(raw.subAccountNo ?? raw.subAccountId ?? raw.loginId, "subaccount"),
          name: toText(raw.loginId ?? raw.name, "-"),
          no: toText(raw.subAccountNo ?? raw.subAccountId, "-"),
          loginId: toText(raw.loginId, "-"),
          userName: toText(raw.name, "-"),
          email: toText(raw.email, "-"),
          consoleAccess: raw.canConsoleAccess ? "✔︎" : "✘",
          apiGatewayAccess: raw.canAPIGatewayAccess ? "✔︎" : "✘",
          accountState: status,
          policies: policies || "-",
          policyNames,
          createdAt: toText(raw.createTime, "-"),
          status,
          raw: account,
        };
      }),
    [ncpSubaccountQuery.data],
  );

  const filteredCertificateRows: NcpCertificateRow[] = useMemo(
    () =>
      (ncpCertificateQuery.data ?? []).map((certificate) => {
        const raw = asRecord(certificate) ?? {};
        const status = toText(raw.statusName, "-");
        return {
          id: toText(raw.certificateNo, toText(raw.certificateName, "certificate")),
          name: toText(raw.certificateName, "-"),
          certificateNo: toText(raw.certificateNo, "-"),
          certificateName: toText(raw.certificateName, "-"),
          domainAddress: toText(raw.domainAddress, "-"),
          validStartDate: toText(raw.validStartDate, "-"),
          validEndDate: toText(raw.validEndDate, "-"),
          statusName: status,
          status,
          raw: certificate,
        };
      }),
    [ncpCertificateQuery.data],
  );

  const filteredCloudInsightRows: NcpCloudInsightRow[] = useMemo(
    () =>
      (ncpCloudInsightQuery.data ?? []).map((item, index) => {
        const raw = asRecord(item) ?? {};
        const diskText = Array.isArray(raw.diskList)
          ? (raw.diskList as Array<Record<string, unknown>>)
            .map((disk) => `${toText(disk.mount, "-")} ${toText(disk.usage, "-")}`)
            .join(", ")
          : "-";
        return {
          id: toText(raw.serverName, `insight-${index}`),
          name: toText(raw.serverName, "-"),
          resourceType: toText(raw.resourceType, "-"),
          serverName: toText(raw.serverName, "-"),
          cpuMax: toText(raw.cpuMax, "0"),
          memoryMax: toText(raw.memoryMax, "0"),
          diskMax: diskText || "-",
          cpuMaxTimeKst: toText(raw.cpuMaxTimeKst, "-"),
          memoryMaxTimeKst: toText(raw.memoryMaxTimeKst, "-"),
          status: "조회완료",
          raw: item,
        };
      }),
    [ncpCloudInsightQuery.data],
  );

  const displayCloudInsightRows = useMemo(() => {
    return filteredCloudInsightRows.filter((row) => {
      const isVmRow = row.resourceType === "VM";
      if (insightIncludeVm && insightIncludeCdb) return true;
      if (insightIncludeVm) return isVmRow;
      if (insightIncludeCdb) return !isVmRow;
      return false;
    });
  }, [filteredCloudInsightRows, insightIncludeCdb, insightIncludeVm]);

  const filteredStorageRows: NcpStorageRow[] = useMemo(
    () => buildFilteredStorageRows(ncpStorageQuery.data ?? []),
    [ncpStorageQuery.data],
  );

  const filteredNasRows: NcpNasRow[] = useMemo(
    () => buildFilteredNasRows(ncpNasQuery.data ?? []),
    [ncpNasQuery.data],
  );

  const filteredObjectStorageRows: NcpObjectBucketRow[] = useMemo(
    () => buildFilteredObjectStorageRows(ncpObjectStorageQuery.data ?? []),
    [ncpObjectStorageQuery.data],
  );

  const filteredLoadBalancerRows: NcpLoadBalancerRow[] = useMemo(
    () => buildFilteredLoadBalancerRows(ncpLoadBalancerQuery.data ?? []),
    [ncpLoadBalancerQuery.data],
  );

  const filteredTargetGroupRows: NcpTargetGroupRow[] = useMemo(
    () => buildFilteredTargetGroupRows(ncpTargetGroupQuery.data ?? [], regionCode),
    [ncpTargetGroupQuery.data, regionCode],
  );
  const {
    openTargetGroupConnectRow,
    selectedTargetGroupServerIds,
    targetGroupConnectError,
    targetGroupAttachableServerRows,
    canSubmitTargetGroupConnect,
    openTargetGroupConnect,
    closeTargetGroupConnectModal,
    toggleTargetGroupServerSelection,
    setTargetGroupConnectError,
  } = useTargetGroupConnection({
    mode,
    filteredServerRows,
    isSubmitPending: addNcpTargetGroupServer.isPending,
  });

  const { openLoadBalancerPopup, closeLoadBalancerPopup } = useLoadBalancerPopup({
    mode,
    onEscapeFallback: closeTargetGroupConnectModal,
  });

  const {
    openImport,
    openAcgRuleImport,
    openCreateObjectStorage,
    openCreateCertificate,
    openImportModal,
    openAcgRuleImportModal,
    openCreateObjectStorageModal,
    openCreateCertificateModal,
    closeImportModal,
    closeAcgRuleImportModal,
    closeCreateObjectStorageModal,
    closeCreateCertificateModal,
  } = useResourcePageOverlays({
    mode,
    onModeChangeCloseTargetGroupConnect: closeTargetGroupConnectModal,
    onModeChangeCloseLoadBalancerPopup: closeLoadBalancerPopup,
  });

  useEffect(() => {
    if (state.openImport) {
      openImportModal();
      window.history.replaceState({}, "");
    }
  // openImportModal은 마운트 시 한 번만 실행
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredAcgRows: NcpAcgRow[] = useMemo(
    () =>
      (ncpAcgQuery.data ?? []).map((acg) => ({
        id: acg.accessControlGroupNo,
        name: acg.accessControlGroupName || "-",
        acgNo: acg.accessControlGroupNo,
        vpcName: acg.vpcName || "-",
        status: statusText(acg.accessControlGroupStatus),
        isDefault: acg.isDefault ? "기본" : "일반",
        linkedResources:
          Array.isArray(acg.attachedResources) && acg.attachedResources.length > 0
            ? acg.attachedResources
              .map((item) => `${item.type || "Resource"} ${item.name || ""}`.trim())
              .filter(Boolean)
              .join(", ")
            : "-",
        raw: acg,
      }))
        .filter(() => true),
    [ncpAcgQuery.data],
  );

  const acgNameByNo = useMemo(() => {
    const next = new Map<string, string>();
    for (const acg of ncpAcgQuery.data ?? []) {
      const no = toText(acg.accessControlGroupNo, "");
      const name = toText(acg.accessControlGroupName, "");
      if (no && name) {
        next.set(no, name);
      }
    }
    return next;
  }, [ncpAcgQuery.data]);

  const filteredCdbMysqlRows: NcpCdbRow[] = useMemo(
    () => buildFilteredCdbMysqlRows(ncpCdbMysqlQuery.data ?? []),
    [ncpCdbMysqlQuery.data],
  );
  const filteredCdbPostgresRows: NcpCdbRow[] = useMemo(
    () => buildFilteredCdbPostgresRows(ncpCdbPostgresQuery.data ?? []),
    [ncpCdbPostgresQuery.data],
  );
  const filteredCdbCacheRows: NcpCdbRow[] = useMemo(
    () => buildFilteredCdbCacheRows(ncpCdbCacheQuery.data ?? []),
    [ncpCdbCacheQuery.data],
  );

  const filteredCdbBackupRows: NcpCdbBackupRow[] = useMemo(
    () => buildFilteredCdbBackupRows(ncpCdbBackupQuery.data ?? []),
    [ncpCdbBackupQuery.data],
  );

  const activeCdbRows = useMemo(
    () =>
      cdbEngine === "postgres"
        ? filteredCdbPostgresRows
        : cdbEngine === "redis"
          ? filteredCdbCacheRows
          : cdbEngine === "mysql"
            ? filteredCdbMysqlRows
            : cdbEngine === "backup"
              ? filteredCdbBackupRows
              : [],
    [cdbEngine, filteredCdbMysqlRows, filteredCdbPostgresRows, filteredCdbCacheRows, filteredCdbBackupRows],
  );

  const filteredAcgRuleRows = useMemo(
    () =>
      selectedAcgRuleRows.map((rule, idx) => {
        const record = rule as Record<string, unknown>;
        const sourceRaw = toText(record.sourceValue || record.ipBlock || record.source || "-");
        const source = acgNameByNo.get(sourceRaw) || sourceRaw;
        return {
          id: `${activeAcgNoForRules || "rule"}-${idx}`,
          name: activeAcgNoForRules || "ACG Rule",
          protocol: toText(record.protocolTypeName || record.protocolTypeCode),
          source,
          port: toText(record.portRange, "-"),
          description: toText(record.accessControlGroupRuleDescription, "-"),
          acgNo: activeAcgNoForRules || toText(record.accessControlGroupNo, "-"),
          direction: activeAcgRuleDirection,
          status: "규칙",
          raw: rule,
        };
      }),
    [acgNameByNo, activeAcgNoForRules, activeAcgRuleDirection, selectedAcgRuleRows],
  );

  const selectedAcgRuleDisplayRows = useMemo(
    () =>
      selectedAcgRuleRows.map((rule) => {
        const record = rule as Record<string, unknown>;
        const sourceRaw = toText(record.sourceValue || record.ipBlock || record.source || "-");
        const sourceDisplay = acgNameByNo.get(sourceRaw);
        if (!sourceDisplay) return rule;
        return {
          ...record,
          sourceValue: sourceDisplay,
        };
      }),
    [acgNameByNo, selectedAcgRuleRows],
  );

  const selectedServerCount = selectedServerIds.size;
  const selectedServerNameMap = useMemo(() => {
    const next = new Map<string, string>();
    for (const server of filteredServerRows) {
      const id = String(server.id || "").trim();
      if (!id) continue;
      next.set(id, String(server.name || id));
    }
    return next;
  }, [filteredServerRows]);
  const selectableServerIds = useMemo(
    () =>
      filteredServerRows
        .map((row) => String(row.id || "").trim())
        .filter((id): id is string => id.length > 0),
    [filteredServerRows],
  );
  const isAllServerSelected = useMemo(
    () =>
      selectableServerIds.length > 0 &&
      selectableServerIds.every((serverId) => selectedServerIds.has(serverId)),
    [selectableServerIds, selectedServerIds],
  );
  const pendingServerActionMessage = useMemo(() => {
    if (!pendingServerAction) return "";
    const actionLabel = pendingServerAction.kind === "start" ? "시작" : "정지";
    const total = pendingServerAction.serverNames.length;
    const preview = pendingServerAction.serverNames.slice(0, 10).join(", ");
    const tail = total > 10 ? ` 외 ${total - 10}개` : "";
    return `선택한 ${total}개 서버를 ${actionLabel}합니다.\n대상: ${preview}${tail}\n계속하시겠습니까?`;
  }, [pendingServerAction]);
  const isServerActionPending = startNcpServers.isPending || stopNcpServers.isPending;
  const serverActionDisabled =
    !selectedServerCount ||
    isServerActionPending ||
    !modeConfig.ready ||
    (modeConfig.requiresVpc && !vpcNo);
  const showCreateButton = mode === "server" || mode === "object-storage" || modeConfig.supportsImportCreate;
  const showCmCreateButton = mode === "cm";
  const {
    handleCreateObjectStorageSubmit,
    handleNatRouteConnect,
    handleTargetGroupConnectSubmit,
    handleCloudInsightExcelExport,
    handleTargetGroupExcelExport,
    handleImportSubmit,
  } = useAccountResourceHandlers({
    showRouteMessage: (kind, message) => {
      showRouteMessage(kind, message);
    },
    refetchObjectStorage: () => ncpObjectStorageQuery.refetch(),
    setObjectStorageSubmitting: setIsCreatingObjectStorage,
    setObjectStorageSubmitError,
    addNatRoute: (payload) => addNatRoute.mutateAsync(payload),
    regionCode,
    openTargetGroupConnectRow,
    selectedTargetGroupServerIds,
    addTargetGroupServer: (payload) => addNcpTargetGroupServer.mutateAsync(payload),
    refetchTargetGroup: () => ncpTargetGroupQuery.refetch(),
    setTargetGroupConnectError,
    closeTargetGroupConnectModal,
    cloudInsightRows: ncpCloudInsightQuery.data ?? [],
    insightDate,
    vpcNo,
    createVpc: (payload) => createVpc.mutateAsync(payload),
    createAcl: (payload) => createAcl.mutateAsync(payload),
    createSubnet: (payload) => createSubnet.mutateAsync(payload),
    createAcg: (payload) => createAcg.mutateAsync(payload),
    addAcgInboundRule: (payload) => addAcgInboundRule.mutateAsync(payload),
    addAcgOutboundRule: (payload) => addAcgOutboundRule.mutateAsync(payload),
    createNat: (payload) => createNat.mutateAsync(payload),
    createServer: (payload) => createServer.mutateAsync(payload),
    markNatRouteConnected: (row) => {
      setManualConnectedNatIds((prev) => {
        if (!row.id || prev.has(row.id)) return prev;
        const next = new Set(prev);
        next.add(row.id);
        return next;
      });
    },
    selectedAcgMeta,
    mode,
    selectedAcgRuleDirection,
    selectedAcgRuleType,
    cdbEngine,
  });
  const { submitObjectStorageCreate } = useNcpObjectStorageCreateAction({
    handleCreateObjectStorageSubmit,
    closeCreateObjectStorageModal,
  });
  const { handleCreateCertificateSubmit } = useNcpCertificateCreateAction({
    createCertificate: (payload) => createCertificate.mutateAsync(payload),
    refetchCertificate: () => ncpCertificateQuery.refetch(),
    setIsCreatingCertificate,
    setCertificateSubmitError,
    closeCreateCertificateModal,
    showRouteMessage,
  });
  const {
    handleOpenNasAccessControlModal,
    handleOpenStorageAttachControlModal,
    handleToggleAllNasAccess,
    handleCloudInsightFetch,
  } = useNcpResourceInteractionHandlers({
    vpcList,
    openNasAccessControlModal,
    openStorageAttachControlModal,
    toggleAllNasAccess,
    nasAttachServerRowsForModal,
    requestCloudInsightFetch,
    cloudInsightAllServerNames,
    regionCode,
    vpcNo,
    showRouteMessage,
    setCurrentPage,
    clearRouteActionMessage,
  });

  const tableData = useMemo(() => {
    return createNcpResourceTableData({
      mode,
      cdbEngine,
      supportsList: modeConfig.supportsList,
      onNatRouteConnect: handleNatRouteConnect,
      isNatRouteConnecting: addNatRoute.isPending,
      openTargetGroupConnect,
      filteredVpcRows,
      filteredAclRows,
      filteredServerRows,
      filteredSubnetRows,
      filteredAcgRows,
      filteredAcgRuleRows,
      activeCdbRows,
      filteredPublicIpRows,
      filteredStorageRows,
      filteredNasRows,
      filteredObjectStorageRows,
      filteredNksRows,
      filteredCloudInsightRows: displayCloudInsightRows,
      filteredSubaccountRows,
      onOpenSubaccountPolicies: mode === "subaccount" ? (row) => setSubaccountPolicyPopup(row) : undefined,
      filteredCertificateRows,
      filteredLoadBalancerRows,
      filteredTargetGroupRows,
      filteredNatRows,
      selectedServerIds: mode === "server" ? selectedServerIds : undefined,
      onToggleServerSelection: mode === "server" ? toggleServerSelection : undefined,
      isAllServerSelected: mode === "server" ? isAllServerSelected : undefined,
      onToggleAllServerSelection: mode === "server" ? toggleAllServerSelection : undefined,
      isServerActionPending: isServerActionPending,
    });
  }, [
    mode,
    cdbEngine,
    modeConfig.supportsList,
    handleNatRouteConnect,
    addNatRoute.isPending,
    openTargetGroupConnect,
    filteredVpcRows,
    filteredAclRows,
    filteredServerRows,
    filteredSubnetRows,
    filteredAcgRows,
    filteredAcgRuleRows,
    activeCdbRows,
    filteredPublicIpRows,
    filteredStorageRows,
    filteredNasRows,
    filteredObjectStorageRows,
    filteredNksRows,
      displayCloudInsightRows,
      filteredSubaccountRows,
      filteredCertificateRows,
    filteredLoadBalancerRows,
    filteredTargetGroupRows,
    filteredNatRows,
    mode,
    selectedServerIds,
    isAllServerSelected,
    isServerActionPending,
  ]);

  const activeRows = useMemo(() => {
    return resolveActiveRows(mode, tableData.rows, cdbEngine);
  }, [cdbEngine, mode, tableData.rows]);

  const searchScopeOptions = useMemo(() => {
    const optionMap = new Map<string, string>([["all", "전체"]]);
    for (const column of tableData.columns) {
      const key = String(column.key);
      if (!key || key === "__select" || key === "id") continue;
      if (optionMap.has(key)) continue;
      const headerText =
        typeof column.header === "string" && column.header.trim().length > 0 ? column.header.trim() : `#${key}`;
      optionMap.set(key, headerText);
    }
    const uniqueKeys = Array.from(optionMap.keys());
    return uniqueKeys
      .filter((key) => key && key !== "__select")
      .map((key) => ({ value: key, label: optionMap.get(key) || key }));
  }, [tableData.columns]);

  useEffect(() => {
    setSearchScope((prevScope) => {
      const hasScope = searchScopeOptions.some((option) => option.value === prevScope);
      return hasScope ? prevScope : "all";
    });
  }, [searchScopeOptions]);

  const hasAcgPolicyContext = Boolean(
    hasSelectedAccount &&
      selectedAcgMeta?.accessControlGroupName &&
      acgPolicyVpcName.trim(),
  );

  const canSubmitAcgRule = Boolean(
    hasAcgPolicyContext &&
      ruleForm.protocolTypeCode.trim() &&
      ruleForm.sourceData.trim() &&
      !addAcgInboundRule.isPending &&
      !addAcgOutboundRule.isPending,
  );

  function clearSelectedServerIds() {
    setSelectedServerIds(new Set());
  }

  function toggleServerSelection(serverId: string, checked: boolean) {
    setSelectedServerIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(serverId);
      } else {
        next.delete(serverId);
      }
      return next;
    });
  }

  function toggleAllServerSelection(checked: boolean) {
    setSelectedServerIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const serverId of selectableServerIds) {
          next.add(serverId);
        }
        return next;
      }

      for (const serverId of selectableServerIds) {
        next.delete(serverId);
      }
      return next;
    });
  }

  function handleServerRowToggle(row: AnyResourceRow) {
    if (mode !== "server" || isServerActionPending) {
      return;
    }
    const serverId = String(row.id);
    if (!serverId) {
      return;
    }

    toggleServerSelection(serverId, !selectedServerIds.has(serverId));
  }

  const { handleServerStart, handleServerStop, handleConfirmServerAction } = useNcpServerActions({
    mode,
    regionCode,
    isServerActionPending,
    selectedServerIds,
    selectedServerNameMap,
    pendingServerAction,
    setPendingServerAction,
    clearSelectedServerIds,
    startServers: (payload) => startNcpServers.mutateAsync(payload),
    stopServers: (payload) => stopNcpServers.mutateAsync(payload),
    showRouteMessage,
  });

  const { handleAcgRowClick, closeAcgPolicyPopup, handleAcgRuleSubmit } = useNcpAcgRuleActions({
    mode,
    expandedAcgNo,
    regionCode,
    acgPolicyVpcName,
    ruleForm,
    selectedAcgRuleType,
    hasAcgPolicyContext,
    canSubmitAcgRule,
    isSubmitting: addAcgInboundRule.isPending || addAcgOutboundRule.isPending,
    selectedAcgMeta,
    setExpandedAcgNo,
    clearRouteActionMessage,
    setAcgRuleFeedback,
    setSelectedAcgRuleType,
    setRuleForm,
    addAcgInboundRule: (payload) => addAcgInboundRule.mutateAsync(payload),
    addAcgOutboundRule: (payload) => addAcgOutboundRule.mutateAsync(payload),
    refetchInboundRules: () => ncpAcgInboundRulesQuery.refetch(),
    refetchOutboundRules: () => ncpAcgOutboundRulesQuery.refetch(),
  });

  function onServerCredentialFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (!file) {
      event.currentTarget.value = "";
      return;
    }
    void handleServerCredentialExportWithKeyFile(file);
    event.currentTarget.value = "";
  }

  const statusFilteredRows = useMemo(() => {
    if (statusFilter === "all") return activeRows;
    return activeRows.filter((row) => {
      const rec = asRecord(row);
      return (
        classifyStatus(statusText(rec?.status ?? rec?.statusLabel ?? rec?.statusName ?? rec?.state)) ===
        statusFilter
      );
    });
  }, [activeRows, statusFilter]);

  const searchableRows = useMemo(() => {
    if (!queryText) return statusFilteredRows;
    return statusFilteredRows.filter((row) => rowMatchesSearch(row, searchScope, mode, queryText));
  }, [statusFilteredRows, mode, queryText, searchScope]);

  const sortedRows = useMemo(() => {
    if (!sort) return searchableRows;
    const { key, dir } = sort;
    const column = tableData.columns.find((item) => item.key === key);
    const getValue = column?.sortValue ?? ((row: AnyResourceRow) => row[key]);
    const sign = dir === "asc" ? 1 : -1;

    return [...searchableRows].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      const an = Number(av);
      const bn = Number(bv);
      if (!Number.isNaN(an) && !Number.isNaN(bn)) return (an - bn) * sign;
      return String(av ?? "").localeCompare(String(bv ?? "")) * sign;
    });
  }, [searchableRows, sort, tableData.columns]);

  const pageSizeCount = pageSize === "all" ? sortedRows.length : pageSize;
  const totalRows = sortedRows.length;
  const pageStride = pageSize === "all" ? Math.max(1, totalRows) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageStride));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedRows = useMemo(() => {
    if (pageSize === "all") return sortedRows;
    const start = (safeCurrentPage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [pageSize, safeCurrentPage, sortedRows]);

  useEffect(() => {
    if (safeCurrentPage !== currentPage) {
      setCurrentPage(safeCurrentPage);
    }
  }, [safeCurrentPage, currentPage]);

  useEffect(() => {
    if (mode !== "cloud-insight") return;
    if (vpcNo) return;
    if (!vpcList.length) return;
    setVpcNo(vpcList[0].vpcNo);
  }, [mode, vpcList, vpcNo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [mode, q, searchScope, queryText, sort]);

  const { isResourceLoading } = useNcpResourceQueryState({
    mode,
    cdbEngine,
    hasSelectedAccount,
    activeAcgRuleDirection,
    supportsList: modeConfig.supportsList,
    vpc: ncpVpcsQuery,
    nacl: ncpAclQuery,
    subnet: ncpSubnetQuery,
    server: ncpServerQuery,
    natgw: ncpNatQuery,
    acg: ncpAcgQuery,
    acgInboundRule: ncpAcgInboundRulesQuery,
    acgOutboundRule: ncpAcgOutboundRulesQuery,
    cdbMysql: ncpCdbMysqlQuery,
    cdbPostgres: ncpCdbPostgresQuery,
    cdbCache: ncpCdbCacheQuery,
    cdbBackup: ncpCdbBackupQuery,
    publicIp: ncpPublicIpQuery,
    storage: ncpStorageQuery,
    nas: ncpNasQuery,
    objectStorage: ncpObjectStorageQuery,
    loadBalancer: ncpLoadBalancerQuery,
    targetGroup: ncpTargetGroupQuery,
    nks: ncpNksQuery,
    subaccount: ncpSubaccountQuery,
    certificate: ncpCertificateQuery,
    cloudInsight: ncpCloudInsightQuery,
  });

  const emptyText = useMemo(() => {
    return resolveNcpListEmptyText({
      mode,
      cdbEngine,
      modeLabel: createModeLabel(mode),
      modeReady: modeConfig.ready,
      requiresVpc: modeConfig.requiresVpc,
      vpcNo,
      queryText,
      rawQuery: q,
      isResourceLoading,
      loadingTextNode,
      activeAcgNoForRules,
      selectedAcgRuleRowsLength: selectedAcgRuleRows.length,
      activeAcgRuleDirection,
      acgInboundRulesLoaded: ncpAcgInboundRulesQuery.isSuccess,
      acgOutboundRulesLoaded: ncpAcgOutboundRulesQuery.isSuccess,
      vpc: { isSuccess: ncpVpcsQuery.isSuccess, length: ncpVpcsQuery.data?.length ?? 0 },
      nacl: { isSuccess: ncpAclQuery.isSuccess, length: ncpAclQuery.data?.length ?? 0 },
      subnet: { isSuccess: ncpSubnetQuery.isSuccess, length: ncpSubnetQuery.data?.length ?? 0 },
      natgw: { isSuccess: ncpNatQuery.isSuccess, length: ncpNatQuery.data?.length ?? 0 },
      publicIp: { isSuccess: ncpPublicIpQuery.isSuccess, length: ncpPublicIpQuery.data?.length ?? 0 },
      server: { isSuccess: ncpServerQuery.isSuccess, length: ncpServerQuery.data?.length ?? 0 },
      acg: { isSuccess: ncpAcgQuery.isSuccess, length: ncpAcgQuery.data?.length ?? 0 },
      storage: { isSuccess: ncpStorageQuery.isSuccess, length: ncpStorageQuery.data?.length ?? 0 },
      nas: { isSuccess: ncpNasQuery.isSuccess, length: ncpNasQuery.data?.length ?? 0 },
      loadBalancer: { isSuccess: ncpLoadBalancerQuery.isSuccess, length: ncpLoadBalancerQuery.data?.length ?? 0 },
      targetGroup: { isSuccess: ncpTargetGroupQuery.isSuccess, length: ncpTargetGroupQuery.data?.length ?? 0 },
      objectStorage: { isSuccess: ncpObjectStorageQuery.isSuccess, length: ncpObjectStorageQuery.data?.length ?? 0 },
      cdbMysql: { isSuccess: ncpCdbMysqlQuery.isSuccess, length: ncpCdbMysqlQuery.data?.length ?? 0 },
      cdbPostgres: { isSuccess: ncpCdbPostgresQuery.isSuccess, length: ncpCdbPostgresQuery.data?.length ?? 0 },
      cdbCache: { isSuccess: ncpCdbCacheQuery.isSuccess, length: ncpCdbCacheQuery.data?.length ?? 0 },
      cdbBackup: { isSuccess: ncpCdbBackupQuery.isSuccess, length: ncpCdbBackupQuery.data?.length ?? 0 },
      nks: { isSuccess: ncpNksQuery.isSuccess, length: ncpNksQuery.data?.length ?? 0 },
      subaccount: { isSuccess: ncpSubaccountQuery.isSuccess, length: ncpSubaccountQuery.data?.length ?? 0 },
      cloudInsight: { isSuccess: ncpCloudInsightQuery.isSuccess, length: ncpCloudInsightQuery.data?.length ?? 0 },
      certificate: { isSuccess: ncpCertificateQuery.isSuccess, length: ncpCertificateQuery.data?.length ?? 0 },
    });
  }, [
    cdbEngine,
    mode,
    ncpVpcsQuery.isSuccess,
    ncpVpcsQuery.data?.length,
    ncpAclQuery.data?.length,
    ncpPublicIpQuery.data?.length,
    ncpObjectStorageQuery.data?.length,
    ncpNksQuery.data?.length,
    ncpCloudInsightQuery.data?.length,
    insightRequested,
    ncpSubaccountQuery.data?.length,
    ncpCertificateQuery.data?.length,
    ncpNasQuery.data?.length,
    ncpStorageQuery.data?.length,
    ncpNatQuery.data?.length,
    ncpSubnetQuery.data?.length,
    ncpServerQuery.data?.length,
    ncpAcgQuery.data?.length,
    ncpCdbMysqlQuery.data?.length,
    ncpCdbPostgresQuery.data?.length,
    ncpCdbCacheQuery.data?.length,
    ncpCdbBackupQuery.data?.length,
    ncpLoadBalancerQuery.data?.length,
    ncpTargetGroupQuery.data?.length,
    selectedAcgRuleRows.length,
    activeAcgNoForRules,
    activeAcgRuleDirection,
    ncpAcgInboundRulesQuery.isSuccess,
    ncpAcgOutboundRulesQuery.isSuccess,
    q,
    queryText,
    modeConfig.ready,
    modeConfig.requiresVpc,
    vpcNo,
  ]);

  const { handleServerCredentialExportWithKeyFile } = useNcpServerCredentialExport({
    mode,
    regionCode,
    vpcNo,
    isAllServerSelected,
    selectedServerIds,
    filteredServerRows,
    setIsServerCredentialExporting,
    showRouteMessage,
  });
  const { handleCreateSubaccountSubmit } = useNcpSubaccountActions({
    subaccountAlias,
    setSubaccountAlias,
    setIsCreatingSubaccount,
    setSubaccountCreateError,
    setOpenCreateSubaccount,
    showRouteMessage,
    defaultPolicyNos: DEFAULT_SUBACCOUNT_POLICY_NO,
  });
  const { submitStorageAttachControl } = useNcpStorageAttachAction({
    regionCode,
    selectedStorageRow,
    selectedStorageServerId,
    storageAttachServerRowsForModal,
    setIsStorageAttachSubmitting,
    setStorageAttachError,
    setOpenStorageAttachModal,
    setSelectedStorageServerId,
    refetchStorage: () => ncpStorageQuery.refetch(),
    showRouteMessage,
  });
  const { submitNasAccessControl } = useNcpNasAccessAction({
    regionCode,
    selectedNasRow,
    nasAccessByServerId,
    setIsNasAccessSubmitting,
    setNasAccessError,
    setOpenNasAccessModal,
    setNasAccessByServerId,
    refetchNas: () => ncpNasQuery.refetch(),
    showRouteMessage,
  });
  const { onRefreshResources } = useNcpResourceRefresh({
    mode,
    cdbEngine,
    selectedAcgRuleDirection,
    isManualRefreshing,
    setIsManualRefreshing,
    setCurrentPage,
    refetchVpc: () => ncpVpcsQuery.refetch(),
    refetchNacl: () => ncpAclQuery.refetch(),
    refetchSubnet: () => ncpSubnetQuery.refetch(),
    refetchServer: () => ncpServerQuery.refetch(),
    refetchNatGateway: () => ncpNatQuery.refetch(),
    refetchAcg: () => ncpAcgQuery.refetch(),
    refetchAcgInboundRule: () => ncpAcgInboundRulesQuery.refetch(),
    refetchAcgOutboundRule: () => ncpAcgOutboundRulesQuery.refetch(),
    refetchCdbMysql: () => ncpCdbMysqlQuery.refetch(),
    refetchCdbPostgres: () => ncpCdbPostgresQuery.refetch(),
    refetchCdbCache: () => ncpCdbCacheQuery.refetch(),
    refetchCdbBackup: () => ncpCdbBackupQuery.refetch(),
    refetchPublicIp: () => ncpPublicIpQuery.refetch(),
    refetchStorage: () => ncpStorageQuery.refetch(),
    refetchNas: () => ncpNasQuery.refetch(),
    refetchObjectStorage: () => ncpObjectStorageQuery.refetch(),
    refetchLoadBalancer: () => ncpLoadBalancerQuery.refetch(),
    refetchTargetGroup: () => ncpTargetGroupQuery.refetch(),
    refetchNks: () => ncpNksQuery.refetch(),
    refetchSubaccount: () => ncpSubaccountQuery.refetch(),
    refetchCertificate: () => ncpCertificateQuery.refetch(),
    refetchCloudInsight: () => ncpCloudInsightQuery.refetch(),
  });
  const handleTableRowClick = (row: AnyResourceRow, idx: number, event: React.MouseEvent<HTMLElement>) => {
    handleNcpTableRowClick(
      {
        mode,
        cdbEngine,
        expandedCdbNo,
        onAcgRowClick: handleAcgRowClick,
        onOpenTargetGroupConnect: openTargetGroupConnect,
        onServerRowToggle: handleServerRowToggle,
        onToggleLoadBalancerRow: (rowId) => {
          setExpandedLoadBalancerNo((prev) => (prev === rowId ? "" : rowId));
        },
        onToggleNksRow: (rowId) => {
          setExpandedNksNo((prev) => (prev === rowId ? "" : rowId));
        },
        onOpenNasAccessControl: handleOpenNasAccessControlModal,
        onOpenStorageAttachControl: handleOpenStorageAttachControlModal,
        onToggleCdbRow: (rowId) => {
          setSelectedCdbNo(rowId);
          setExpandedCdbNo(expandedCdbNo === rowId ? "" : rowId);
        },
      },
      row,
      idx,
      event,
    );
  };
  const getTableRowClassName = (row: AnyResourceRow) => {
    const base = getNcpTableRowClassName(
      {
        mode,
        expandedAcgNo,
        selectedServerIds,
        selectedCdbNo,
        expandedCdbNo,
        expandedLoadBalancerNo,
        expandedNksNo,
        selectedNasRowId: selectedNasRow?.id,
      },
      row,
    );
    const rec = asRecord(row);
    const bucket = classifyStatus(statusText(rec?.status ?? rec?.statusLabel ?? rec?.statusName ?? rec?.state));
    return bucket === "other" ? base : `${base} status-row--${bucket}`;
  };
  const renderExpandedTableRow = (row: AnyResourceRow) => (
    <NcpExpandedRowContent
      mode={mode}
      cdbEngine={cdbEngine}
      row={row}
      expandedLoadBalancerNo={expandedLoadBalancerNo}
      expandedNksNo={expandedNksNo}
      expandedCdbNo={expandedCdbNo}
      nksDetailTab={nksDetailTab}
      onChangeNksDetailTab={setNksDetailTab}
      isAcgLoadingForCdb={ncpServerQuery.isLoading || ncpServerQuery.isFetching}
    />
  );
  const dashboardSummary = useMemo(
    () => ({
      region: regionCode,
      accountAlias: accountAlias || "미지정 계정",
      provider: activeAccount?.provider || "NCP",
    }),
    [
      activeAccount?.provider,
      regionCode,
      accountAlias,
    ],
  );
  const resourceCategoryLabel = getResourceCategoryLabel(mode);
  const resourceTitle = createModeLabel(mode, cdbEngine);
  const createButtonDisabled =
    !modeConfig.ready ||
    (modeConfig.requiresVpc && !vpcNo) ||
    (mode === "acg-rule" && !selectedAcgRuleAcgNo) ||
    (mode === "cdb" && cdbEngine === "backup") ||
    !modeConfig.supportsImportCreate;
  const createButtonLabel =
    mode === "cdb" && cdbEngine === "backup"
      ? "Backup 조회 전용"
      : mode === "subaccount"
        ? "SubAccount 생성"
      : modeConfig.ready && modeConfig.supportsImportCreate
        ? "Create Resource"
        : `${resourceTitle} 준비중`;
  const acgOptions = (ncpAcgQuery.data ?? []).map((acg) => ({
    value: acg.accessControlGroupNo,
    label: acg.accessControlGroupName || acg.accessControlGroupNo,
  }));
  const nasVpcOptions = [
    { value: "__all__", label: "전체" },
    ...vpcList.map((vpc) => ({ value: vpc.vpcNo, label: toText(vpc.vpcName, vpc.vpcNo) })),
  ];
  const storageVpcOptions = [
    { value: "__all__", label: "전체" },
    ...vpcList.map((vpc) => ({ value: vpc.vpcNo, label: toText(vpc.vpcName, vpc.vpcNo) })),
  ];

  // early return은 모든 hook 호출 뒤에 위치해야 조건부 hook 호출로 인한
  // "Rendered fewer hooks than expected" 크래시가 발생하지 않는다.
  if (!hasSelectedAccount) {
    return (
      <div className="network-resource-page">
        <header className="network-resource-page__header">
          <div>
            <p className="network-resource-page__breadcrumb">리소스 화면</p>
            <h1 className="network-resource-page__title">계정 선택 필요</h1>
            <p className="network-resource-page__desc">리소스 조회를 하려면 먼저 계정을 선택해 주세요.</p>
          </div>
        </header>
        <section className="network-resource-page__toolbar">
          <Link to="/accounts">
            <Button type="button">계정 선택으로 이동</Button>
          </Link>
        </section>
      </div>
    );
  }

  if (isDashboardView) {
    return (
      <NcpDashboard
        accountAlias={dashboardSummary.accountAlias}
        provider={dashboardSummary.provider}
        region={dashboardSummary.region}
      />
    );
  }

  return (
    <div className="network-resource-page">
      <NcpResourceHeader
        categoryLabel={resourceCategoryLabel}
        title={resourceTitle}
        showCmCreateButton={showCmCreateButton}
        disableCreateCertificate={!modeConfig.ready || isCreatingCertificate}
        onCreateCertificate={() => {
          setCertificateSubmitError("");
          openCreateCertificateModal();
        }}
        showCreateButton={showCreateButton}
        createButtonDisabled={createButtonDisabled}
        createButtonLabel={createButtonLabel}
        onCreateResource={() => {
          if (mode === "object-storage") {
            setObjectStorageSubmitError("");
            openCreateObjectStorageModal();
            return;
          }
          if (mode === "subaccount") {
            openCreateSubaccountModal();
            return;
          }
          if (modeConfig.ready && modeConfig.supportsImportCreate) {
            openImportModal();
          }
        }}
        showTargetGroupExcelButton={mode === "target-group"}
        targetGroupExcelDisabled={!modeConfig.ready || (modeConfig.requiresVpc && !vpcNo)}
        onTargetGroupExcelExport={() => {
          void handleTargetGroupExcelExport();
        }}
        showAcgRuleImportButton={mode === "acg"}
        acgRuleImportDisabled={!modeConfig.ready || (modeConfig.requiresVpc && !vpcNo)}
        onOpenAcgRuleImport={openAcgRuleImportModal}
        showServerActions={mode === "server"}
        serverActionDisabled={serverActionDisabled}
        isServerActionPending={isServerActionPending}
        isServerCredentialExporting={isServerCredentialExporting}
        disableServerCredentialExport={isServerCredentialExporting || isServerActionPending || !vpcNo}
        disableServerLoginKeyManage={isServerActionPending}
        onServerStart={() => {
          void handleServerStart();
        }}
        onServerStop={() => {
          void handleServerStop();
        }}
        onOpenServerLoginKeyManager={() => setIsServerLoginKeyManagerOpen(true)}
        onExportServerCredential={() => {
          serverCredentialFileInputRef.current?.click();
        }}
        fileInputRef={serverCredentialFileInputRef}
        onServerCredentialFileChange={onServerCredentialFileChange}
      />

      <ResourceNavBar
        mode={mode}
        cdbEngine={cdbEngine}
        regionCode={regionCode}
        vpcNo={vpcNo}
        vpcName={vpcList.find((vpc) => vpc.vpcNo === vpcNo)?.vpcName}
      />

      <ResourceStatusRollup
        rows={activeRows as Array<Record<string, unknown>>}
        meta={regionCode}
        activeFilter={statusFilter}
        onSelect={(bucket) => {
          setStatusFilter(bucket);
          setCurrentPage(1);
        }}
      />

      <NcpResourceToolbar
        mode={mode}
        requiresVpc={modeConfig.requiresVpc}
        regionCode={regionCode}
        availableRegionOptions={availableRegionOptions}
        onChangeRegion={(nextRegionCode) => {
          setRegionCode(nextRegionCode);
          setVpcNo("");
          setCurrentPage(1);
        }}
        vpcNo={vpcNo}
        vpcList={vpcList}
        onChangeVpcNo={(nextVpcNo) => {
          setVpcNo(nextVpcNo);
          setCurrentPage(1);
        }}
        acgOptions={acgOptions}
        selectedAcgRuleAcgNo={selectedAcgRuleAcgNo}
        onChangeSelectedAcgRuleAcgNo={setSelectedAcgRuleAcgNo}
        selectedAcgRuleDirection={selectedAcgRuleDirection}
        onChangeSelectedAcgRuleDirection={setSelectedAcgRuleDirection}
        onRefresh={() => {
          void onRefreshResources();
        }}
        isRefreshing={isManualRefreshing}
        searchScope={searchScope}
        searchScopeOptions={searchScopeOptions}
        onChangeSearchScope={(value) => {
          setSearchScope(value as SearchScope);
          setCurrentPage(1);
        }}
        query={q}
        searchPlaceholder={`검색 (${resourceTitle})`}
        onChangeQuery={(value) => {
          setQ(value);
          setCurrentPage(1);
        }}
        insightDate={insightDate}
        onChangeInsightDate={setInsightDate}
        insightStartTime={insightStartTime}
        insightEndTime={insightEndTime}
        onChangeInsightStartTime={setInsightStartTime}
        onChangeInsightEndTime={setInsightEndTime}
        insightIncludeVm={insightIncludeVm}
        insightIncludeCdb={insightIncludeCdb}
        onChangeInsightIncludeVm={setInsightIncludeVm}
        onChangeInsightIncludeCdb={setInsightIncludeCdb}
        selectedInsightServerCount={selectedInsightServerNames.length}
        cloudInsightServerOptionsCount={cloudInsightAllServerNames.length}
        isCloudInsightServerLoading={isCloudInsightServerOptionsLoading}
        isCloudInsightQueryRunning={
          ncpCloudInsightQuery.isFetching || cloudInsightProgressText.trim().length > 0
        }
        cloudInsightProgressText={cloudInsightProgressText}
        onOpenCloudInsightServerSelect={() => setIsInsightServerSelectModalOpen(true)}
        canOpenCloudInsightServerSelect={Boolean(vpcNo)}
        onCloudInsightFetch={handleCloudInsightFetch}
        canCloudInsightFetch={hasSelectedAccount}
        onCancelCloudInsightFetch={() => {
          void cancelCloudInsightQuery();
        }}
        onClearCloudInsightSelection={() => setSelectedInsightServerNames([])}
        onCloudInsightExcelExport={() => {
          void handleCloudInsightExcelExport();
        }}
        canCloudInsightExcelExport={(ncpCloudInsightQuery.data?.length ?? 0) > 0}
      />

      <NcpCloudInsightServerSelectModal
        open={isInsightServerSelectModalOpen}
        options={cloudInsightServerOptions}
        selectedNames={selectedInsightServerNames}
        isLoading={isCloudInsightServerOptionsLoading}
        onApply={(names) => {
          setSelectedInsightServerNames(names);
        }}
        onClose={() => setIsInsightServerSelectModalOpen(false)}
      />

      <AccountResourceOverlays
        activeAccountId={accountId}
        mode={mode}
        openLoadBalancerPopup={openLoadBalancerPopup}
        onCloseLoadBalancerPopup={closeLoadBalancerPopup}
        openImport={openImport}
        openTargetGroupConnectRow={openTargetGroupConnectRow}
        targetGroupAttachableServerRows={targetGroupAttachableServerRows}
        selectedTargetGroupServerIds={selectedTargetGroupServerIds}
        isTargetGroupSubmitting={addNcpTargetGroupServer.isPending}
        canSubmitTargetGroupConnect={canSubmitTargetGroupConnect}
        targetGroupConnectError={targetGroupConnectError}
        closeTargetGroupConnectModal={closeTargetGroupConnectModal}
        toggleTargetGroupServerSelection={toggleTargetGroupServerSelection}
        onTargetGroupConnectSubmit={handleTargetGroupConnectSubmit}
        showResourceImportModal={modeConfig.supportsImportCreate && mode !== "object-storage"}
        activeImportMode={activeImportMode}
        regionCode={regionCode}
        vpcNo={vpcNo}
        vpcList={vpcList}
        cdbEngine={cdbEngine}
        onCloseImportModal={closeImportModal}
        onImportCreate={async (payloadMode, payload) => {
          return handleImportSubmit(payloadMode, payload);
        }}
        openCreateObjectStorage={openCreateObjectStorage}
        isCreatingObjectStorage={isCreatingObjectStorage}
        objectStorageSubmitError={objectStorageSubmitError}
        onCreateObjectStorageSubmit={submitObjectStorageCreate}
        onCloseCreateObjectStorageModal={() => {
          setObjectStorageSubmitError("");
          closeCreateObjectStorageModal();
        }}
        openCreateCertificate={openCreateCertificate}
        isCreatingCertificate={isCreatingCertificate}
        certificateSubmitError={certificateSubmitError}
        onCloseCreateCertificateModal={() => {
          setCertificateSubmitError("");
          closeCreateCertificateModal();
        }}
        onCreateCertificateSubmit={handleCreateCertificateSubmit}
        openAcgRuleImport={openAcgRuleImport}
        selectedAcgRuleName={selectedAcgMeta?.accessControlGroupName}
        onCloseAcgRuleImportModal={closeAcgRuleImportModal}
      />

      <NcpResourceListSection
        mode={mode}
        pendingServerAction={pendingServerAction}
        pendingServerActionMessage={pendingServerActionMessage}
        onClosePendingServerAction={() => setPendingServerAction(null)}
        onConfirmServerAction={() => {
          void handleConfirmServerAction();
        }}
        routeActionMessage={routeActionMessage}
        routeActionKind={routeActionKind}
        onCloseRouteActionMessage={clearRouteActionMessage}
        pagedRows={pagedRows}
        columns={tableData.columns as Column<Record<string, unknown>>[]}
        dense={dense}
        onSetDense={setDense}
        tableLayout="auto"
        onRowClick={handleTableRowClick}
        rowClassName={getTableRowClassName}
        expandedRow={renderExpandedTableRow}
        sort={sort}
        onSortChange={setSort}
        emptyText={emptyText}
        openNasAccessModal={openNasAccessModal}
        selectedNasRow={selectedNasRow}
        selectedNasAttachVpcNo={selectedNasAttachVpcNo}
        nasVpcOptions={nasVpcOptions}
        isNasAttachServerLoading={isNasAttachServerLoading}
        nasAttachServerStatusMessage={nasAttachServerStatusMessage}
        nasAttachServerRows={nasAttachServerRowsForModal}
        nasAccessByServerId={nasAccessByServerId}
        isNasAccessSubmitting={isNasAccessSubmitting}
        nasAccessError={nasAccessError}
        onChangeNasVpcNo={handleNasVpcChange}
        onCloseNasAccessModal={closeNasAccessControlModal}
        onToggleNasAccess={toggleNasAccess}
        onToggleAllNasAccess={handleToggleAllNasAccess}
        onSubmitNasAccess={() => {
          void submitNasAccessControl();
        }}
        openStorageAttachModal={openStorageAttachModal}
        selectedStorageRow={selectedStorageRow}
        storageAttachError={storageAttachError}
        selectedStorageAttachVpcNo={selectedStorageAttachVpcNo}
        storageVpcOptions={storageVpcOptions}
        isStorageAttachSubmitting={isStorageAttachSubmitting}
        isStorageAttachServerLoading={isStorageAttachServerLoading}
        storageAttachServerStatusMessage={storageAttachServerStatusMessage}
        storageAttachServerRows={storageAttachServerRowsForModal}
        selectedStorageServerId={selectedStorageServerId}
        onChangeStorageVpcNo={handleStorageVpcChange}
        onChangeStorageServerId={setSelectedStorageServerId}
        onCloseStorageAttachModal={closeStorageAttachControlModal}
        onSubmitStorageAttach={() => {
          void submitStorageAttachControl();
        }}
        pageSize={pageSize}
        totalRows={totalRows}
        safeCurrentPage={safeCurrentPage}
        pageSizeCount={pageSizeCount}
        totalPages={totalPages}
        onChangePageSize={(nextValue) => {
          setCurrentPage(1);
          if (nextValue === "all") {
            setPageSize("all");
          } else {
            setPageSize(Number(nextValue) as 10 | 30 | 50);
          }
        }}
        onPrevPage={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
        onNextPage={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
      />

      <NcpAcgRulePopup
        open={mode === "acg" && Boolean(expandedAcgNo)}
        acgName={toText(selectedAcgMeta?.accessControlGroupName, "-")}
        vpcName={toText(acgPolicyVpcName, "VPC")}
        missingSelection={!selectedAcgMeta}
        selectedRuleType={selectedAcgRuleType}
        onChangeRuleType={setSelectedAcgRuleType}
        ruleForm={ruleForm}
        onChangeRuleForm={setRuleForm}
        canSubmit={canSubmitAcgRule}
        addInProgress={addAcgInboundRule.isPending || addAcgOutboundRule.isPending}
        feedbackKind={acgRuleFeedback?.kind}
        feedbackMessage={acgRuleFeedback?.message}
        onSubmit={handleAcgRuleSubmit}
        isLoadingRules={isSelectedAcgRuleLoading}
        selectedRuleRows={selectedAcgRuleDisplayRows}
        loadingTextNode={loadingTextNode}
        onClose={closeAcgPolicyPopup}
      />

      <NcpSubaccountPolicyPopup
        row={mode === "subaccount" ? subaccountPolicyPopup : null}
        onClose={() => setSubaccountPolicyPopup(null)}
      />

      <ServerLoginKeyManagerModal
        open={mode === "server" && isServerLoginKeyManagerOpen}
        onClose={() => setIsServerLoginKeyManagerOpen(false)}
      />

      {mode === "subaccount" ? (
        <SubaccountCreateModal
          open={openCreateSubaccount}
          isSubmitting={isCreatingSubaccount}
          isAliasLoading={isSubaccountAliasLoading}
          existingAlias={subaccountAlias}
          errorMessage={subaccountCreateError}
          onClose={closeCreateSubaccountModal}
          onSubmit={handleCreateSubaccountSubmit}
        />
      ) : null}

    </div>
  );
}
