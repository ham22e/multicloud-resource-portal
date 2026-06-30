import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import {
  NcpCdbExpandedPanel,
  NcpLoadBalancerDetailPanel,
  NcpNksDetailPanel,
  type NksDetailTab,
} from "./NcpExpandedPanels";

type Props = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  row: AnyResourceRow;
  expandedLoadBalancerNo: string;
  expandedNksNo: string;
  expandedCdbNo: string;
  nksDetailTab: NksDetailTab;
  onChangeNksDetailTab: (tab: NksDetailTab) => void;
  isAcgLoadingForCdb: boolean;
};

export default function NcpExpandedRowContent({
  mode,
  cdbEngine,
  row,
  expandedLoadBalancerNo,
  expandedNksNo,
  expandedCdbNo,
  nksDetailTab,
  onChangeNksDetailTab,
  isAcgLoadingForCdb,
}: Props) {
  if (mode === "load-balancer" && row.id === expandedLoadBalancerNo) {
    return <NcpLoadBalancerDetailPanel row={row} />;
  }

  if (mode === "nks" && row.id === expandedNksNo) {
    return (
      <NcpNksDetailPanel
        row={row}
        nksDetailTab={nksDetailTab}
        onChangeNksDetailTab={onChangeNksDetailTab}
      />
    );
  }

  if (mode === "cdb" && cdbEngine !== "backup" && row.id === expandedCdbNo) {
    return (
      <NcpCdbExpandedPanel
        row={row}
        cdbEngine={cdbEngine}
        isAcgLoadingForCdb={isAcgLoadingForCdb}
      />
    );
  }

  return null;
}
