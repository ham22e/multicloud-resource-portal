import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import type { NcpAcgRuleDirection } from "../../../features/network/types";

type Params = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  selectedAcgRuleDirection: NcpAcgRuleDirection;
  isManualRefreshing: boolean;
  setIsManualRefreshing: (value: boolean) => void;
  setCurrentPage: (value: number) => void;
  refetchVpc: () => Promise<unknown>;
  refetchNacl: () => Promise<unknown>;
  refetchSubnet: () => Promise<unknown>;
  refetchServer: () => Promise<unknown>;
  refetchNatGateway: () => Promise<unknown>;
  refetchAcg: () => Promise<unknown>;
  refetchAcgInboundRule: () => Promise<unknown>;
  refetchAcgOutboundRule: () => Promise<unknown>;
  refetchCdbMysql: () => Promise<unknown>;
  refetchCdbPostgres: () => Promise<unknown>;
  refetchCdbCache: () => Promise<unknown>;
  refetchCdbBackup: () => Promise<unknown>;
  refetchPublicIp: () => Promise<unknown>;
  refetchStorage: () => Promise<unknown>;
  refetchNas: () => Promise<unknown>;
  refetchObjectStorage: () => Promise<unknown>;
  refetchLoadBalancer: () => Promise<unknown>;
  refetchTargetGroup: () => Promise<unknown>;
  refetchNks: () => Promise<unknown>;
  refetchSubaccount: () => Promise<unknown>;
  refetchCertificate: () => Promise<unknown>;
  refetchCloudInsight: () => Promise<unknown>;
};

export default function useNcpResourceRefresh({
  mode,
  cdbEngine,
  selectedAcgRuleDirection,
  isManualRefreshing,
  setIsManualRefreshing,
  setCurrentPage,
  refetchVpc,
  refetchNacl,
  refetchSubnet,
  refetchServer,
  refetchNatGateway,
  refetchAcg,
  refetchAcgInboundRule,
  refetchAcgOutboundRule,
  refetchCdbMysql,
  refetchCdbPostgres,
  refetchCdbCache,
  refetchCdbBackup,
  refetchPublicIp,
  refetchStorage,
  refetchNas,
  refetchObjectStorage,
  refetchLoadBalancer,
  refetchTargetGroup,
  refetchNks,
  refetchSubaccount,
  refetchCertificate,
  refetchCloudInsight,
}: Params) {
  async function onRefreshResources(): Promise<void> {
    if (isManualRefreshing) return;

    try {
      setIsManualRefreshing(true);
      setCurrentPage(1);

      switch (mode) {
        case "vpc":
          await refetchVpc();
          return;
        case "nacl":
          await refetchNacl();
          return;
        case "subnet":
          await refetchSubnet();
          return;
        case "server":
          await refetchServer();
          return;
        case "natgw":
          await refetchNatGateway();
          return;
        case "acg":
          await refetchAcg();
          return;
        case "acg-rule":
          await refetchAcg();
          if (selectedAcgRuleDirection === "INBND") {
            await refetchAcgInboundRule();
          } else {
            await refetchAcgOutboundRule();
          }
          return;
        case "cdb":
          if (cdbEngine === "mysql") await refetchCdbMysql();
          if (cdbEngine === "postgres") await refetchCdbPostgres();
          if (cdbEngine === "redis") await refetchCdbCache();
          if (cdbEngine === "backup") await refetchCdbBackup();
          return;
        case "public-ip":
          await refetchPublicIp();
          return;
        case "storage":
          await refetchStorage();
          return;
        case "nas":
          await refetchNas();
          return;
        case "object-storage":
          await refetchObjectStorage();
          return;
        case "load-balancer":
          await refetchLoadBalancer();
          return;
        case "target-group":
          await refetchTargetGroup();
          return;
        case "nks":
          await refetchNks();
          return;
        case "subaccount":
          await refetchSubaccount();
          return;
        case "cm":
          await refetchCertificate();
          return;
        case "cloud-insight":
          await refetchCloudInsight();
          return;
        default:
          return;
      }
    } finally {
      setIsManualRefreshing(false);
    }
  }

  return {
    onRefreshResources,
  };
}
