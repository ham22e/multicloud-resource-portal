import { useEffect, useMemo, useState } from "react";
import {
  type CdbEngine,
  type ResourceMode,
  isNcpImportMode,
  RESOURCE_MODE_CONFIG,
} from "../../../shared/constants/resourceConfig";
import {
  useAddNcpAcgInboundRule,
  useAddNcpAcgOutboundRule,
  useAddNcpNatGatewayRoute,
  useAddNcpTargetGroupServer,
  useCreateNcpAcl,
  useCreateNcpAcg,
  useCreateNcpCertificate,
  useCreateNcpNatGateway,
  useCreateNcpSubnet,
  useCreateNcpVpc,
  useNcpAclList,
  useNcpAcgList,
  useNcpAcgSimpleList,
  useNcpAcgRuleList,
  useNcpLoadBalancerList,
  useNcpNatGatewayList,
  useNcpPublicIpList,
  useNcpSubnetList,
  useNcpTargetGroupList,
  useNcpVpcList,
} from "../../../features/network/queries/network";
import {
  useCreateNcpServer,
  useNcpServerList,
  useStartNcpServers,
  useStopNcpServers,
} from "../../../features/network/queries/server";
import {
  useNcpNasList,
  useNcpObjectStorageList,
  useNcpStorageList,
} from "../../../features/network/queries/storage";
import {
  useNcpCdbBackupList,
  useNcpCdbCacheList,
  useNcpCdbMysqlList,
  useNcpCdbPostgresList,
} from "../../../features/network/queries/database";
import {
  useNcpCertificateList,
  useNcpCloudInsightDailyMax,
  useNcpNksList,
  useNcpSubaccountList,
} from "../../../features/network/queries/management";

type Params = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  regionCode: string;
  vpcNo: string;
  accountId: string | null;
  hasSelectedAccount: boolean;
  isDashboardView: boolean;
  selectedNasAttachVpcNo: string;
  openNasAccessModal: boolean;
  selectedStorageAttachVpcNo: string;
  openStorageAttachModal: boolean;
  activeAcgNoForRules: string;
  activeAcgRuleDirection: "INBND" | "OTBND";
  selectedAcgRuleAcgNo: string;
  setSelectedAcgRuleAcgNo: (value: string) => void;
  insightIncludeVm: boolean;
  insightIncludeCdb: boolean;
  insightQueryParams: {
    requestVersion?: number;
    regionCode?: string;
    vpcNo?: string;
    date?: string;
    resourceKinds?: { vm: boolean; mysql: boolean; postgres: boolean; redis: boolean };
    time?: { start: string; end: string } | null;
    serverName?: string;
    serverNames?: string[];
  } | null;
  insightDate: string;
  onCloudInsightProgressChange?: (text: string) => void;
};

export default function useNcpResourcePageController({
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
  onCloudInsightProgressChange,
}: Params) {
  const ncpVpcsQuery = useNcpVpcList(regionCode, hasSelectedAccount, accountId);
  const vpcList = ncpVpcsQuery.data ?? [];
  const vpcName = useMemo(
    () => vpcList.find((vpc) => vpc.vpcNo === vpcNo)?.vpcName || "",
    [vpcList, vpcNo],
  );

  const ncpAclQuery = useNcpAclList(
    regionCode,
    vpcNo,
    hasSelectedAccount && vpcList.length > 0 && mode === "nacl" && Boolean(vpcNo),
    accountId,
  );
  const ncpSubnetQuery = useNcpSubnetList(
    regionCode,
    vpcNo,
    hasSelectedAccount && vpcList.length > 0 && mode === "subnet" && Boolean(vpcNo),
    accountId,
  );
  const shouldLoadTargetGroupServerList =
    (mode === "server" || mode === "target-group" || mode === "nas") && Boolean(vpcNo);
  const ncpServerQuery = useNcpServerList(
    regionCode,
    vpcNo,
    hasSelectedAccount && vpcList.length > 0 && !isDashboardView && shouldLoadTargetGroupServerList,
    accountId,
  );
  const shouldLoadCloudInsightServerOptions =
    hasSelectedAccount && mode === "cloud-insight" && Boolean(vpcNo) && !isDashboardView;
  const ncpCloudInsightServerOptionsQuery = useNcpServerList(
    regionCode,
    vpcNo,
    shouldLoadCloudInsightServerOptions && insightIncludeVm,
    accountId,
  );
  const ncpNasAttachServerQuery = useNcpServerList(
    regionCode,
    selectedNasAttachVpcNo === "__all__" ? "" : selectedNasAttachVpcNo,
    hasSelectedAccount &&
      mode === "nas" &&
      openNasAccessModal &&
      Boolean(selectedNasAttachVpcNo) &&
      selectedNasAttachVpcNo !== "__all__",
    accountId,
  );
  const ncpStorageAttachServerQuery = useNcpServerList(
    regionCode,
    selectedStorageAttachVpcNo === "__all__" ? "" : selectedStorageAttachVpcNo,
    hasSelectedAccount &&
      mode === "storage" &&
      openStorageAttachModal &&
      Boolean(selectedStorageAttachVpcNo) &&
      selectedStorageAttachVpcNo !== "__all__",
    accountId,
  );
  const shouldLoadNatList = mode === "natgw" && Boolean(vpcNo);
  const ncpNatQuery = useNcpNatGatewayList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadNatList,
    accountId,
  );
  const shouldLoadLoadBalancerList = mode === "load-balancer" && Boolean(vpcNo);
  const ncpLoadBalancerQuery = useNcpLoadBalancerList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadLoadBalancerList,
    accountId,
  );
  const shouldLoadTargetGroupList = mode === "target-group" && Boolean(vpcNo);
  const ncpTargetGroupQuery = useNcpTargetGroupList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadTargetGroupList,
    accountId,
  );
  const ncpPublicIpQuery = useNcpPublicIpList(
    regionCode,
    vpcNo,
    hasSelectedAccount && mode === "public-ip" && Boolean(vpcNo),
    accountId,
  );
  const shouldLoadAcgList =
    hasSelectedAccount &&
    vpcList.length > 0 &&
    (mode === "acg" || mode === "acg-rule") &&
    Boolean(vpcNo);
  const ncpAcgFullQuery = useNcpAcgList(
    regionCode,
    vpcNo,
    shouldLoadAcgList && mode === "acg",
    accountId,
  );
  const ncpAcgSimpleQuery = useNcpAcgSimpleList(
    regionCode,
    vpcNo,
    shouldLoadAcgList && mode === "acg-rule",
    accountId,
  );
  const ncpAcgQuery = mode === "acg-rule" ? ncpAcgSimpleQuery : ncpAcgFullQuery;
  const shouldLoadAcgRuleList =
    hasSelectedAccount && Boolean(activeAcgNoForRules) && (mode === "acg" || mode === "acg-rule");
  const ncpAcgInboundRulesQuery = useNcpAcgRuleList(
    regionCode,
    activeAcgNoForRules,
    "INBND",
    shouldLoadAcgRuleList && activeAcgRuleDirection === "INBND",
    accountId,
  );
  const ncpAcgOutboundRulesQuery = useNcpAcgRuleList(
    regionCode,
    activeAcgNoForRules,
    "OTBND",
    shouldLoadAcgRuleList && activeAcgRuleDirection === "OTBND",
    accountId,
  );
  const shouldLoadCdb = mode === "cdb" && (cdbEngine === "backup" || Boolean(vpcNo));
  const ncpCdbMysqlQuery = useNcpCdbMysqlList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadCdb && cdbEngine === "mysql",
    accountId,
  );
  const ncpCloudInsightMysqlOptionsQuery = useNcpCdbMysqlList(
    regionCode,
    vpcNo,
    shouldLoadCloudInsightServerOptions && insightIncludeCdb,
    accountId,
  );
  const ncpCdbPostgresQuery = useNcpCdbPostgresList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadCdb && cdbEngine === "postgres",
    accountId,
  );
  const ncpCloudInsightPostgresOptionsQuery = useNcpCdbPostgresList(
    regionCode,
    vpcNo,
    shouldLoadCloudInsightServerOptions && insightIncludeCdb,
    accountId,
  );
  const ncpCdbCacheQuery = useNcpCdbCacheList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadCdb && cdbEngine === "redis",
    accountId,
  );
  const ncpCloudInsightCacheOptionsQuery = useNcpCdbCacheList(
    regionCode,
    vpcNo,
    shouldLoadCloudInsightServerOptions && insightIncludeCdb,
    accountId,
  );
  const ncpCdbBackupQuery = useNcpCdbBackupList(
    regionCode,
    vpcNo,
    hasSelectedAccount && shouldLoadCdb && cdbEngine === "backup",
    accountId,
  );
  const ncpStorageQuery = useNcpStorageList(
    regionCode,
    hasSelectedAccount && mode === "storage",
    accountId,
  );
  const ncpNasQuery = useNcpNasList(
    regionCode,
    hasSelectedAccount && mode === "nas",
    accountId,
  );
  const ncpObjectStorageQuery = useNcpObjectStorageList(
    hasSelectedAccount && mode === "object-storage",
    accountId,
  );
  const ncpNksQuery = useNcpNksList(
    regionCode,
    vpcNo,
    hasSelectedAccount && mode === "nks",
    accountId,
  );
  const ncpSubaccountQuery = useNcpSubaccountList(
    hasSelectedAccount && mode === "subaccount",
    accountId,
  );
  const ncpCertificateQuery = useNcpCertificateList(
    hasSelectedAccount && mode === "cm",
    accountId,
  );
  const ncpCloudInsightQuery = useNcpCloudInsightDailyMax(
    insightQueryParams?.regionCode ?? regionCode,
    insightQueryParams?.vpcNo ?? vpcNo,
    insightQueryParams?.date ?? insightDate,
    insightQueryParams?.resourceKinds ?? { vm: false, mysql: false, postgres: false, redis: false },
    insightQueryParams?.time ?? null,
    insightQueryParams?.serverName ?? "",
    insightQueryParams?.serverNames ?? [],
    hasSelectedAccount && mode === "cloud-insight" && Boolean(insightQueryParams),
    accountId,
    onCloudInsightProgressChange,
    insightQueryParams?.requestVersion ?? 0,
  );

  async function cancelCloudInsightQuery() {
    ncpCloudInsightQuery.cancelCurrentFetch();
  }

  const createVpc = useCreateNcpVpc();
  const createAcl = useCreateNcpAcl();
  const createSubnet = useCreateNcpSubnet();
  const createNat = useCreateNcpNatGateway();
  const createAcg = useCreateNcpAcg();
  const createServer = useCreateNcpServer();
  const createCertificate = useCreateNcpCertificate();
  const startNcpServers = useStartNcpServers();
  const stopNcpServers = useStopNcpServers();
  const addNatRoute = useAddNcpNatGatewayRoute();
  const addAcgInboundRule = useAddNcpAcgInboundRule();
  const addAcgOutboundRule = useAddNcpAcgOutboundRule();
  const addNcpTargetGroupServer = useAddNcpTargetGroupServer();

  const [isCreatingObjectStorage, setIsCreatingObjectStorage] = useState(false);
  const [objectStorageSubmitError, setObjectStorageSubmitError] = useState("");
  const [isCreatingCertificate, setIsCreatingCertificate] = useState(false);
  const [certificateSubmitError, setCertificateSubmitError] = useState("");
  const [acgRuleFeedback, setAcgRuleFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const selectedAcgMeta = useMemo(() => {
    if (!activeAcgNoForRules || !hasSelectedAccount) return null;
    return (ncpAcgQuery.data ?? []).find((acg) => acg.accessControlGroupNo === activeAcgNoForRules) ?? null;
  }, [activeAcgNoForRules, hasSelectedAccount, ncpAcgQuery.data]);

  const selectedAcgRuleRows = useMemo(() => {
    return activeAcgRuleDirection === "INBND"
      ? (ncpAcgInboundRulesQuery.data ?? [])
      : (ncpAcgOutboundRulesQuery.data ?? []);
  }, [activeAcgRuleDirection, ncpAcgInboundRulesQuery.data, ncpAcgOutboundRulesQuery.data]);

  const isSelectedAcgRuleLoading = useMemo(() => {
    return activeAcgRuleDirection === "INBND"
      ? ncpAcgInboundRulesQuery.isLoading || ncpAcgInboundRulesQuery.isFetching
      : ncpAcgOutboundRulesQuery.isLoading || ncpAcgOutboundRulesQuery.isFetching;
  }, [
    activeAcgRuleDirection,
    ncpAcgInboundRulesQuery.isFetching,
    ncpAcgInboundRulesQuery.isLoading,
    ncpAcgOutboundRulesQuery.isFetching,
    ncpAcgOutboundRulesQuery.isLoading,
  ]);

  useEffect(() => {
    if (mode !== "acg-rule") return;

    const availableAcgList = ncpAcgQuery.data ?? [];
    if (!availableAcgList.length) {
      setSelectedAcgRuleAcgNo("");
      return;
    }

    const preferredAcgNo = availableAcgList.find((item) => item.accessControlGroupNo === selectedAcgRuleAcgNo);
    setSelectedAcgRuleAcgNo(preferredAcgNo?.accessControlGroupNo || availableAcgList[0].accessControlGroupNo);
  }, [mode, ncpAcgQuery.data, selectedAcgRuleAcgNo, setSelectedAcgRuleAcgNo]);

  const modeConfig = RESOURCE_MODE_CONFIG[mode];
  const activeImportMode = isNcpImportMode(mode) ? mode : null;

  return {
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
  };
}
