import { useEffect, useState } from "react";
import { listNcpServers } from "../../../features/network/api/server";
import type {
  NcpServerRow,
} from "../../account-resources/accountResourcesTypes";

type Params = {
  hasSelectedAccount: boolean;
  openNasAccessModal: boolean;
  openStorageAttachModal: boolean;
  selectedNasAttachVpcNo: string;
  selectedStorageAttachVpcNo: string;
  regionCode: string;
  vpcList: Array<{ vpcNo: string }>;
  mapServerRow: (server: Record<string, unknown>) => NcpServerRow;
};

export default function useNcpAllVpcAttachServerRows({
  hasSelectedAccount,
  openNasAccessModal,
  openStorageAttachModal,
  selectedNasAttachVpcNo,
  selectedStorageAttachVpcNo,
  regionCode,
  vpcList,
  mapServerRow,
}: Params) {
  const [allVpcAttachServerRows, setAllVpcAttachServerRows] = useState<NcpServerRow[]>([]);
  const [isAllVpcAttachServerLoading, setIsAllVpcAttachServerLoading] = useState(false);
  const [allVpcAttachServerError, setAllVpcAttachServerError] = useState("");

  useEffect(() => {
    const shouldFetchAllVpcServers = hasSelectedAccount && (
      (openNasAccessModal && selectedNasAttachVpcNo === "__all__") ||
      (openStorageAttachModal && selectedStorageAttachVpcNo === "__all__")
    );
    if (!shouldFetchAllVpcServers) return;

    let cancelled = false;

    void (async () => {
      try {
        setIsAllVpcAttachServerLoading(true);
        setAllVpcAttachServerError("");
        const responseList = await Promise.allSettled(
          (vpcList ?? []).map((vpc) => listNcpServers(regionCode, vpc.vpcNo)),
        );
        if (cancelled) return;

        const dedup = new Map<string, NcpServerRow>();
        let rejectedCount = 0;
        for (const result of responseList) {
          if (result.status === "rejected") {
            rejectedCount += 1;
            continue;
          }
          const servers = result.value;
          for (const server of servers) {
            const row = mapServerRow(server as Record<string, unknown>);
            if (!row.id) continue;
            dedup.set(row.id, row);
          }
        }
        setAllVpcAttachServerRows(Array.from(dedup.values()));
        if (rejectedCount > 0) {
          setAllVpcAttachServerError(
            rejectedCount === responseList.length
              ? "전체 VPC 서버 조회에 실패했습니다."
              : "일부 VPC 서버 조회에 실패했습니다.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsAllVpcAttachServerLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    hasSelectedAccount,
    openNasAccessModal,
    openStorageAttachModal,
    regionCode,
    selectedNasAttachVpcNo,
    selectedStorageAttachVpcNo,
    vpcList,
    mapServerRow,
  ]);

  return {
    allVpcAttachServerRows,
    isAllVpcAttachServerLoading,
    allVpcAttachServerError,
  };
}
