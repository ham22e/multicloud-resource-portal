import type { ReactNode } from "react";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";

type QueryListState = {
  isSuccess: boolean;
  length: number;
};

export type ResolveNcpEmptyTextParams = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  modeLabel: string;
  modeReady: boolean;
  requiresVpc: boolean;
  vpcNo: string;
  queryText: string;
  rawQuery: string;
  isResourceLoading: boolean;
  loadingTextNode: ReactNode;
  activeAcgNoForRules: string;
  selectedAcgRuleRowsLength: number;
  activeAcgRuleDirection: "INBND" | "OTBND";
  acgInboundRulesLoaded: boolean;
  acgOutboundRulesLoaded: boolean;
  vpc: QueryListState;
  nacl: QueryListState;
  subnet: QueryListState;
  natgw: QueryListState;
  publicIp: QueryListState;
  server: QueryListState;
  acg: QueryListState;
  storage: QueryListState;
  nas: QueryListState;
  loadBalancer: QueryListState;
  targetGroup: QueryListState;
  objectStorage: QueryListState;
  cdbMysql: QueryListState;
  cdbPostgres: QueryListState;
  cdbCache: QueryListState;
  cdbBackup: QueryListState;
  nks: QueryListState;
  subaccount: QueryListState;
  cloudInsight: QueryListState;
  certificate: QueryListState;
};

export function resolveNcpListEmptyText(params: ResolveNcpEmptyTextParams): ReactNode {
  const {
    mode,
    cdbEngine,
    modeLabel,
    modeReady,
    requiresVpc,
    vpcNo,
    queryText,
    rawQuery,
    isResourceLoading,
    loadingTextNode,
    activeAcgNoForRules,
    selectedAcgRuleRowsLength,
    activeAcgRuleDirection,
    acgInboundRulesLoaded,
    acgOutboundRulesLoaded,
    vpc,
    nacl,
    subnet,
    natgw,
    publicIp,
    server,
    acg,
    storage,
    nas,
    loadBalancer,
    targetGroup,
    objectStorage,
    cdbMysql,
    cdbPostgres,
    cdbCache,
    cdbBackup,
    nks,
    subaccount,
    cloudInsight,
    certificate,
  } = params;

  if (!modeReady) {
    return `${modeLabel}는 준비중입니다.`;
  }

  if (mode === "vpc" && vpc.isSuccess && vpc.length === 0) return "조회된 VPC가 없습니다.";
  if (mode === "nacl" && nacl.isSuccess && nacl.length === 0) return "선택한 VPC의 Network ACL 데이터가 없습니다.";
  if (mode === "subnet" && subnet.isSuccess && subnet.length === 0) return "선택한 VPC의 Subnet 데이터가 없습니다.";
  if (mode === "natgw" && natgw.isSuccess && natgw.length === 0) return "선택한 VPC의 NAT Gateway 데이터가 없습니다.";
  if (mode === "public-ip" && publicIp.isSuccess && publicIp.length === 0) return "선택한 VPC의 Public IP 데이터가 없습니다.";
  if (mode === "server" && server.isSuccess && server.length === 0) return "선택한 VPC의 Server 데이터가 없습니다.";
  if (mode === "acg" && acg.isSuccess && acg.length === 0) return "선택한 VPC의 ACG 데이터가 없습니다.";
  if (
    mode === "acg-rule" &&
    activeAcgNoForRules &&
    selectedAcgRuleRowsLength === 0 &&
    (activeAcgRuleDirection === "INBND" ? acgInboundRulesLoaded : acgOutboundRulesLoaded)
  ) {
    return "선택한 ACG의 규칙이 없습니다.";
  }
  if (mode === "storage" && storage.isSuccess && storage.length === 0) return "조회된 Storage가 없습니다.";
  if (mode === "nas" && nas.isSuccess && nas.length === 0) return "조회된 NAS가 없습니다.";
  if (mode === "load-balancer" && loadBalancer.isSuccess && loadBalancer.length === 0) {
    return "선택한 VPC의 Load Balancer 데이터가 없습니다.";
  }
  if (mode === "target-group" && targetGroup.isSuccess && targetGroup.length === 0) {
    return "선택한 VPC의 Target Group 데이터가 없습니다.";
  }
  if (mode === "object-storage" && objectStorage.isSuccess && objectStorage.length === 0) return "조회된 버킷이 없습니다.";
  if (mode === "cdb" && cdbEngine === "mysql" && cdbMysql.isSuccess && cdbMysql.length === 0) {
    return "선택한 VPC의 MySQL CDB 데이터가 없습니다.";
  }
  if (mode === "cdb" && cdbEngine === "postgres" && cdbPostgres.isSuccess && cdbPostgres.length === 0) {
    return "선택한 VPC의 PostgreSQL CDB 데이터가 없습니다.";
  }
  if (mode === "cdb" && cdbEngine === "redis" && cdbCache.isSuccess && cdbCache.length === 0) {
    return "선택한 VPC의 Cache CDB 데이터가 없습니다.";
  }
  if (mode === "cdb" && cdbEngine === "backup" && cdbBackup.isSuccess && cdbBackup.length === 0) {
    return "조회된 CDB 백업이 없습니다.";
  }
  if (mode === "nks" && nks.isSuccess && nks.length === 0) return "조회된 NKS 클러스터가 없습니다.";
  if (mode === "subaccount" && subaccount.isSuccess && subaccount.length === 0) return "조회된 SubAccount가 없습니다.";
  if (mode === "cloud-insight" && cloudInsight.isSuccess && cloudInsight.length === 0) return "조회된 Cloud Insight 지표가 없습니다.";
  if (mode === "cm" && certificate.isSuccess && certificate.length === 0) return "조회된 Certificate가 없습니다.";

  if (isResourceLoading) {
    return loadingTextNode;
  }

  if (requiresVpc && !vpcNo && !(mode === "cdb" && cdbEngine === "backup")) {
    return "VPC를 먼저 선택해 주세요.";
  }
  if (mode === "cdb" && !vpcNo && cdbEngine !== "backup") {
    return "VPC를 먼저 선택해야 조회할 수 있습니다.";
  }
  if (queryText) {
    return `"${rawQuery.trim()}" 검색 조건에 맞는 데이터가 없습니다.`;
  }
  if (mode === "acg-rule" && !activeAcgNoForRules) {
    return "ACG 규칙을 조회할 ACG를 먼저 선택해 주세요.";
  }

  return "조회된 데이터가 없습니다.";
}
