import { useMemo } from "react";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import type { NcpAcgRuleDirection } from "../../../features/network/types";

type QueryLike = {
  error: unknown;
  isLoading: boolean;
};

type Params = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  hasSelectedAccount: boolean;
  activeAcgRuleDirection: NcpAcgRuleDirection;
  supportsList: boolean;
  vpc: QueryLike;
  nacl: QueryLike;
  subnet: QueryLike;
  server: QueryLike;
  natgw: QueryLike;
  acg: QueryLike;
  acgInboundRule: QueryLike;
  acgOutboundRule: QueryLike;
  cdbMysql: QueryLike;
  cdbPostgres: QueryLike;
  cdbCache: QueryLike;
  cdbBackup: QueryLike;
  publicIp: QueryLike;
  storage: QueryLike;
  nas: QueryLike;
  objectStorage: QueryLike;
  loadBalancer: QueryLike;
  targetGroup: QueryLike;
  nks: QueryLike;
  subaccount: QueryLike;
  certificate: QueryLike;
  cloudInsight: QueryLike;
};

export default function useNcpResourceQueryState({
  mode,
  cdbEngine,
  hasSelectedAccount,
  activeAcgRuleDirection,
  supportsList,
  vpc,
  nacl,
  subnet,
  server,
  natgw,
  acg,
  acgInboundRule,
  acgOutboundRule,
  cdbMysql,
  cdbPostgres,
  cdbCache,
  cdbBackup,
  publicIp,
  storage,
  nas,
  objectStorage,
  loadBalancer,
  targetGroup,
  nks,
  subaccount,
  certificate,
  cloudInsight,
}: Params) {
  const activeError = useMemo(() => {
    switch (mode) {
      case "vpc":
        return vpc.error;
      case "nacl":
        return nacl.error;
      case "server":
        return server.error;
      case "subnet":
        return subnet.error;
      case "acg":
        return acg.error;
      case "load-balancer":
        return loadBalancer.error;
      case "target-group":
        return targetGroup.error;
      case "acg-rule":
        return activeAcgRuleDirection === "INBND" ? acgInboundRule.error : acgOutboundRule.error;
      case "public-ip":
        return publicIp.error;
      case "storage":
        return storage.error;
      case "nas":
        return nas.error;
      case "object-storage":
        return objectStorage.error;
      case "nks":
        return nks.error;
      case "cloud-insight":
        return cloudInsight.error;
      case "subaccount":
        return subaccount.error;
      case "cm":
        return certificate.error;
      case "cdb":
        if (cdbEngine === "postgres") return cdbPostgres.error;
        if (cdbEngine === "redis") return cdbCache.error;
        if (cdbEngine === "mysql") return cdbMysql.error;
        if (cdbEngine === "backup") return cdbBackup.error;
        return null;
      default:
        return supportsList ? natgw.error : null;
    }
  }, [
    mode,
    cdbEngine,
    activeAcgRuleDirection,
    supportsList,
    vpc.error,
    nacl.error,
    server.error,
    subnet.error,
    acg.error,
    loadBalancer.error,
    targetGroup.error,
    acgInboundRule.error,
    acgOutboundRule.error,
    publicIp.error,
    storage.error,
    nas.error,
    objectStorage.error,
    nks.error,
    cloudInsight.error,
    subaccount.error,
    certificate.error,
    natgw.error,
    cdbMysql.error,
    cdbPostgres.error,
    cdbCache.error,
    cdbBackup.error,
  ]);

  const isResourceLoading = useMemo(() => {
    if (!hasSelectedAccount) return false;

    switch (mode) {
      case "vpc":
        return vpc.isLoading;
      case "nacl":
        return nacl.isLoading;
      case "server":
        return server.isLoading;
      case "subnet":
        return subnet.isLoading;
      case "acg":
        return acg.isLoading;
      case "load-balancer":
        return loadBalancer.isLoading;
      case "target-group":
        return targetGroup.isLoading;
      case "acg-rule":
        return acg.isLoading || (activeAcgRuleDirection === "INBND" ? acgInboundRule.isLoading : acgOutboundRule.isLoading);
      case "public-ip":
        return publicIp.isLoading;
      case "storage":
        return storage.isLoading;
      case "nas":
        return nas.isLoading;
      case "object-storage":
        return objectStorage.isLoading;
      case "nks":
        return nks.isLoading;
      case "cloud-insight":
        return cloudInsight.isLoading;
      case "subaccount":
        return subaccount.isLoading;
      case "cm":
        return certificate.isLoading;
      case "natgw":
        return natgw.isLoading;
      case "cdb":
        if (cdbEngine === "mysql") return cdbMysql.isLoading;
        if (cdbEngine === "postgres") return cdbPostgres.isLoading;
        if (cdbEngine === "redis") return cdbCache.isLoading;
        if (cdbEngine === "backup") return cdbBackup.isLoading;
        return false;
      default:
        return false;
    }
  }, [
    mode,
    cdbEngine,
    hasSelectedAccount,
    activeAcgRuleDirection,
    vpc.isLoading,
    nacl.isLoading,
    server.isLoading,
    subnet.isLoading,
    acg.isLoading,
    loadBalancer.isLoading,
    targetGroup.isLoading,
    acgInboundRule.isLoading,
    acgOutboundRule.isLoading,
    publicIp.isLoading,
    storage.isLoading,
    nas.isLoading,
    objectStorage.isLoading,
    nks.isLoading,
    cloudInsight.isLoading,
    subaccount.isLoading,
    certificate.isLoading,
    natgw.isLoading,
    cdbMysql.isLoading,
    cdbPostgres.isLoading,
    cdbCache.isLoading,
    cdbBackup.isLoading,
  ]);

  return {
    activeError,
    isResourceLoading,
  };
}
