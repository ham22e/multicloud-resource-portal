import type { Column } from "../../shared/components/table/DataTable";
import type {
  NcpAclRow,
  NcpAcgRow,
  NcpAcgRuleRow,
  NcpCdbBackupRow,
  NcpCdbRow,
  NcpCloudInsightRow,
  NcpCertificateRow,
  NcpLoadBalancerRow,
  NcpNasRow,
  NcpNatRow,
  NcpNksRow,
  NcpObjectBucketRow,
  NcpPublicIpRow,
  NcpServerRow,
  NcpStorageRow,
  NcpSubaccountRow,
  NcpSubnetRow,
  NcpTargetGroupRow,
  NcpVpcRow,
  AnyResourceRow,
} from "./accountResourcesTypes";
import type { CdbEngine, ResourceMode } from "../../shared/constants/resourceConfig";
import { tooltipColumn } from "./accountResourcesUtils";

export type ResourceTableData = {
  rows: AnyResourceRow[];
  columns: Column<AnyResourceRow>[];
};

export type ResourceTableConfig = {
  mode: ResourceMode;
  cdbEngine?: CdbEngine;
  supportsList: boolean;
  onNatRouteConnect: (row: NcpNatRow) => Promise<void>;
  isNatRouteConnecting: boolean;
  openTargetGroupConnect: (row: NcpTargetGroupRow, event: React.MouseEvent<HTMLElement>) => void;
  filteredVpcRows: NcpVpcRow[];
  filteredAclRows: NcpAclRow[];
  filteredServerRows: NcpServerRow[];
  filteredSubnetRows: NcpSubnetRow[];
  filteredAcgRows: NcpAcgRow[];
  filteredAcgRuleRows: NcpAcgRuleRow[];
  activeCdbRows: Array<NcpCdbRow | NcpCdbBackupRow>;
  filteredPublicIpRows: NcpPublicIpRow[];
  filteredStorageRows: NcpStorageRow[];
  filteredNasRows: NcpNasRow[];
  filteredObjectStorageRows: NcpObjectBucketRow[];
  filteredNksRows: NcpNksRow[];
  filteredCloudInsightRows: NcpCloudInsightRow[];
  filteredSubaccountRows: NcpSubaccountRow[];
  onOpenSubaccountPolicies?: (row: NcpSubaccountRow) => void;
  filteredCertificateRows: NcpCertificateRow[];
  filteredLoadBalancerRows: NcpLoadBalancerRow[];
  filteredTargetGroupRows: NcpTargetGroupRow[];
  filteredNatRows: NcpNatRow[];
  selectedServerIds?: Set<string>;
  onToggleServerSelection?: (serverId: string, checked: boolean) => void;
  isAllServerSelected?: boolean;
  onToggleAllServerSelection?: (checked: boolean) => void;
  isServerActionPending?: boolean;
};

type NcpRowsByMode =
  | NcpVpcRow[]
  | NcpAclRow[]
  | NcpServerRow[]
  | NcpSubnetRow[]
  | NcpAcgRow[]
  | NcpAcgRuleRow[]
  | NcpCdbRow[]
  | NcpCdbBackupRow[]
  | NcpPublicIpRow[]
  | NcpStorageRow[]
  | NcpNasRow[]
  | NcpObjectBucketRow[]
  | NcpNksRow[]
  | NcpCloudInsightRow[]
  | NcpSubaccountRow[]
  | NcpCertificateRow[]
  | NcpLoadBalancerRow[]
  | NcpTargetGroupRow[]
  | NcpNatRow[];

function getFallbackRows(config: ResourceTableConfig): AnyResourceRow[] {
  const { mode } = config;

  if (mode === "vpc") return config.filteredVpcRows as AnyResourceRow[];
  if (mode === "nacl") return config.filteredAclRows as AnyResourceRow[];
  if (mode === "server") return config.filteredServerRows as AnyResourceRow[];
  if (mode === "subnet") return config.filteredSubnetRows as AnyResourceRow[];
  if (mode === "acg") return config.filteredAcgRows as AnyResourceRow[];
  if (mode === "acg-rule") return config.filteredAcgRuleRows as AnyResourceRow[];
  if (mode === "cdb") return config.activeCdbRows as AnyResourceRow[];
  if (mode === "public-ip") return config.filteredPublicIpRows as AnyResourceRow[];
  if (mode === "storage") return config.filteredStorageRows as AnyResourceRow[];
  if (mode === "nas") return config.filteredNasRows as AnyResourceRow[];
  if (mode === "object-storage") return config.filteredObjectStorageRows as AnyResourceRow[];
  if (mode === "nks") return config.filteredNksRows as AnyResourceRow[];
  if (mode === "cloud-insight") return config.filteredCloudInsightRows as AnyResourceRow[];
  if (mode === "subaccount") return config.filteredSubaccountRows as AnyResourceRow[];
  if (mode === "cm") return config.filteredCertificateRows as AnyResourceRow[];
  if (mode === "load-balancer") return config.filteredLoadBalancerRows as AnyResourceRow[];
  if (mode === "target-group") return config.filteredTargetGroupRows as AnyResourceRow[];
  return config.filteredNatRows as AnyResourceRow[];
}

function createFallbackColumns(rows: AnyResourceRow[]): Column<AnyResourceRow>[] {
  const firstRow = rows[0];

  if (!firstRow) {
    return [
      tooltipColumn("name", "리소스명"),
      tooltipColumn("status", "상태"),
      tooltipColumn("createdAt", "설명", false),
    ];
  }

  const preferredKeys: Array<keyof AnyResourceRow> = [
    "name",
    "status",
    "createdAt",
    "vpcName",
    "zone",
    "type",
    "publicIp",
  ];

  const discoveredKeys = Object.keys(firstRow).filter((key) => key !== "raw" && key !== "__select");
  const orderedKeys = [
    ...preferredKeys.filter((key) => discoveredKeys.includes(String(key))),
    ...discoveredKeys.filter((key) => !preferredKeys.includes(key as keyof AnyResourceRow)),
  ].slice(0, 8) as Array<keyof AnyResourceRow>;

  return orderedKeys.map((key) => tooltipColumn(key, String(key)));
}

export function createResourceTableData(config: ResourceTableConfig): ResourceTableData {
  if (!config.supportsList) {
    return {
      rows: [],
      columns: [
        tooltipColumn("name", "리소스명"),
        tooltipColumn("status", "상태"),
        tooltipColumn("createdAt", "설명", false),
      ],
    };
  }

  const rows = getFallbackRows(config);
  return {
    rows,
    columns: createFallbackColumns(rows),
  };
}

export function resolveActiveRows(
  mode: ResourceMode,
  rows: AnyResourceRow[],
  cdbEngine: CdbEngine = "mysql",
): NcpRowsByMode | [] {
  if (mode === "vpc") return rows as NcpVpcRow[];
  if (mode === "nacl") return rows as NcpAclRow[];
  if (mode === "server") return rows as NcpServerRow[];
  if (mode === "subnet") return rows as NcpSubnetRow[];
  if (mode === "public-ip") return rows as NcpPublicIpRow[];
  if (mode === "acg") return rows as NcpAcgRow[];
  if (mode === "acg-rule") return rows as NcpAcgRuleRow[];
  if (mode === "cdb") {
    return cdbEngine === "backup" ? (rows as NcpCdbBackupRow[]) : (rows as NcpCdbRow[]);
  }
  if (mode === "storage") return rows as NcpStorageRow[];
  if (mode === "nas") return rows as NcpNasRow[];
  if (mode === "object-storage") return rows as NcpObjectBucketRow[];
  if (mode === "nks") return rows as NcpNksRow[];
  if (mode === "cloud-insight") return rows as NcpCloudInsightRow[];
  if (mode === "subaccount") return rows as NcpSubaccountRow[];
  if (mode === "cm") return rows as NcpCertificateRow[];
  if (mode === "load-balancer") return rows as NcpLoadBalancerRow[];
  if (mode === "target-group") return rows as NcpTargetGroupRow[];
  return rows as NcpNatRow[];
}
