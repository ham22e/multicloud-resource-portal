import Button from "../../../shared/components/ui/Button";
import type { Column } from "../../../shared/components/table/DataTable";
import {
  actionColumn,
  networkValueColumn,
  shortTextColumn,
  statusBadgeColumn,
} from "../../../shared/components/table/columnPresets";
import type { ResourceTableConfig, ResourceTableData } from "../../account-resources/accountResourcesTable";
import type { AnyResourceRow, NcpNatRow } from "../../account-resources/accountResourcesTypes";
import type { NcpResourceDefinition } from "../types";

function createNatGatewayTableData(config: ResourceTableConfig): ResourceTableData {
  const { filteredNatRows, isNatRouteConnecting, onNatRouteConnect } = config;

  const columns: Column<AnyResourceRow>[] = [
    shortTextColumn("name", "NAT Gateway", { width: "18%" }),
    shortTextColumn("zone", "가용 Zone", { width: "10%" }),
    shortTextColumn("vpcName", "VPC", { width: "15%" }),
    shortTextColumn("subnetName", "Subnet", { width: "15%" }),
    networkValueColumn("publicIp", "Public IP", { width: "13%" }),
    shortTextColumn("type", "타입", { width: "9%" }),
    statusBadgeColumn("status", "상태", { width: "10%" }),
    actionColumn("raw", {
      header: "작업",
      width: "10%",
      render: (row) => {
        const natRow = row as NcpNatRow;
        const isConnected = natRow.routeConnected;
        const disabled =
          isNatRouteConnecting ||
          !natRow.id ||
          !natRow.name ||
          natRow.name === "-" ||
          !natRow.vpcName ||
          natRow.vpcName === "-" ||
          isConnected;
        const connectedTooltip = isConnected ? "이미 연결된 상태입니다." : undefined;
        return (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            title={connectedTooltip}
            onClick={() => {
              if (isConnected) return;
              void onNatRouteConnect(natRow);
            }}
          >
            {isConnected ? "연결됨" : isNatRouteConnecting ? "처리중..." : "라우트 연결"}
          </Button>
        );
      },
    }),
  ];

  return { rows: filteredNatRows as AnyResourceRow[], columns };
}

export const ncpNatGatewayResource: NcpResourceDefinition = {
  key: "natgw",
  mode: "natgw",
  title: "NAT Gateway",
  phase: "resource",
  createTableData: createNatGatewayTableData,
};
