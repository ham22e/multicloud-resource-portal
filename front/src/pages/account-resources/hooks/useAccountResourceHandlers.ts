import { ApiError } from "../../../shared/api/client";
import {
  createNcpLoadBalancer,
  createNcpTargetGroup,
  downloadNcpLoadBalancerExcel,
} from "../../../features/network/api/network";
import {
  createNcpCache,
  createNcpMysql,
  createNcpPostgres,
} from "../../../features/network/api/database";
import {
  createNcpNks,
  createNcpSubaccount,
  downloadNcpCloudInsightExcel,
} from "../../../features/network/api/management";
import {
  attachNcpStorage,
  createNcpNas,
  createNcpObjectStorage,
  createNcpStorage,
} from "../../../features/network/api/storage";
import { getApiErrorInfo, normalizeApiError } from "../../../features/network/api/shared";
import type {
  AddNcpAcgRulePayload,
  CreateNcpAclPayload,
  CreateNcpAcgPayload,
  CreateNcpNatGatewayPayload,
  CreateNcpServerPayload,
  CreateNcpSubnetPayload,
  CreateNcpVpcPayload,
  NcpAcgRuleDirection,
  NcpImportMode,
} from "../../../features/network/types";
import type { ResourceCreatePayloadByMode } from "../../../features/network/components/utils";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import {
  normalizeObjectStorageErrorMessage,
} from "../accountResourcesUtils";
import type { NcpNatRow, NcpTargetGroupRow } from "../accountResourcesTypes";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
  refetchObjectStorage: () => Promise<unknown>;
  setObjectStorageSubmitting: (submitting: boolean) => void;
  setObjectStorageSubmitError: (message: string) => void;
  addNatRoute: (payload: { vpcName: string; natGatewayInstanceNo: string; natGatewayName: string }) => Promise<unknown>;
  regionCode: string;
  vpcNo: string;
  openTargetGroupConnectRow: NcpTargetGroupRow | null;
  selectedTargetGroupServerIds: Set<string>;
  addTargetGroupServer: (payload: { regionCode: string; targetGroupNo: string; serverInstances: string[] }) => Promise<unknown>;
  refetchTargetGroup: () => Promise<unknown>;
  setTargetGroupConnectError: (message: string) => void;
  closeTargetGroupConnectModal: () => void;
  cloudInsightRows: unknown[];
  insightDate: string;
  createVpc: (payload: CreateNcpVpcPayload) => Promise<unknown>;
  createAcl: (payload: CreateNcpAclPayload) => Promise<unknown>;
  createSubnet: (payload: CreateNcpSubnetPayload) => Promise<unknown>;
  createAcg: (payload: CreateNcpAcgPayload) => Promise<unknown>;
  addAcgInboundRule: (payload: AddNcpAcgRulePayload | AddNcpAcgRulePayload[]) => Promise<unknown>;
  addAcgOutboundRule: (payload: AddNcpAcgRulePayload | AddNcpAcgRulePayload[]) => Promise<unknown>;
  createNat: (payload: CreateNcpNatGatewayPayload) => Promise<unknown>;
  createServer: (payload: CreateNcpServerPayload) => Promise<unknown>;
  markNatRouteConnected: (row: NcpNatRow) => void;
  selectedAcgMeta: { accessControlGroupName?: string; vpcName?: string } | null;
  mode: ResourceMode;
  selectedAcgRuleDirection: NcpAcgRuleDirection;
  selectedAcgRuleType: NcpAcgRuleDirection;
  cdbEngine: CdbEngine;
};

export default function useAccountResourceHandlers(params: Params) {
  const {
    showRouteMessage,
    refetchObjectStorage,
    setObjectStorageSubmitting,
    setObjectStorageSubmitError,
    addNatRoute,
    regionCode,
    vpcNo,
    openTargetGroupConnectRow,
    selectedTargetGroupServerIds,
    addTargetGroupServer,
    refetchTargetGroup,
    setTargetGroupConnectError,
    closeTargetGroupConnectModal,
    cloudInsightRows,
    insightDate,
    createVpc,
    createAcl,
    createSubnet,
    createAcg,
    addAcgInboundRule,
    addAcgOutboundRule,
    createNat,
    createServer,
    markNatRouteConnected,
    selectedAcgMeta,
    mode,
    selectedAcgRuleDirection,
    selectedAcgRuleType,
    cdbEngine,
  } = params;

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const isRetryableStorageAttachError = (message: string) => {
    const normalized = message.toLowerCase();
    return (
      normalized.includes("previous attempt is still in progress") ||
      normalized.includes("still in progress") ||
      normalized.includes("잠시 후 다시")
    );
  };

  async function handleCreateObjectStorageSubmit(bucketName: string): Promise<boolean> {
    const normalizedBucketName = bucketName.trim().toLowerCase();
    if (!normalizedBucketName) {
      setObjectStorageSubmitError("버킷명을 입력해 주세요.");
      return false;
    }

    try {
      setObjectStorageSubmitting(true);
      await createNcpObjectStorage({ bucketName: normalizedBucketName });
      await refetchObjectStorage();
      setObjectStorageSubmitError("");
      return true;
    } catch (error) {
      const apiErrorInfo = getApiErrorInfo(error);
      const message =
        normalizeObjectStorageErrorMessage(
          apiErrorInfo?.message || normalizeApiError(error) || "Object Storage 생성에 실패했습니다.",
        );
      setObjectStorageSubmitError(message);
      return false;
    } finally {
      setObjectStorageSubmitting(false);
    }
  }

  async function handleNatRouteConnect(row: NcpNatRow): Promise<void> {
    if (row.routeConnected) {
      showRouteMessage("error", "이미 연결된 상태입니다.");
      return;
    }
    if (!row.id || !row.name || row.name === "-" || !row.vpcName || row.vpcName === "-") {
      showRouteMessage("error", "라우트 연결에 필요한 NAT Gateway 정보가 부족합니다.");
      return;
    }

    try {
      await addNatRoute({
        vpcName: row.vpcName,
        natGatewayInstanceNo: row.id,
        natGatewayName: row.name,
      });
      markNatRouteConnected(row);
      showRouteMessage("success", `${row.name} 라우트 연결 요청이 완료되었습니다.`);
    } catch (error) {
      const apiErrorInfo = getApiErrorInfo(error);
      let message = "라우트 연결 요청에 실패했습니다.";
      if (error instanceof ApiError) {
        message = normalizeApiError(error) || apiErrorInfo?.message || error.message || message;
      } else if (error instanceof Error && error.message) {
        message = error.message;
      }
      showRouteMessage("error", message);
    }
  }

  async function handleTargetGroupConnectSubmit(): Promise<void> {
    if (!openTargetGroupConnectRow) return;

    const targetGroupNo = openTargetGroupConnectRow.id.trim();
    if (!targetGroupNo) {
      showRouteMessage("error", "Target Group 정보를 찾을 수 없습니다.");
      return;
    }

    const existingConnectedServerIds = new Set(openTargetGroupConnectRow.targetNoList ?? []);
    const serverInstances = Array.from(selectedTargetGroupServerIds).filter(
      (value) => value.trim().length > 0 && !existingConnectedServerIds.has(value),
    );
    if (serverInstances.length === 0) {
      setTargetGroupConnectError("연결할 서버를 최소 1개 이상 선택해 주세요.");
      return;
    }

    try {
      setTargetGroupConnectError("");
      await addTargetGroupServer({
        regionCode,
        targetGroupNo,
        serverInstances,
      });
      showRouteMessage("success", `[${openTargetGroupConnectRow.name}]에 서버 연결 요청을 보냈습니다.`);
      await refetchTargetGroup();
      closeTargetGroupConnectModal();
    } catch (error) {
      const apiErrorInfo = getApiErrorInfo(error);
      let message = "Target Group에 서버 연결을 실패했습니다.";
      if (error instanceof ApiError) {
        message = normalizeApiError(error) || apiErrorInfo?.message || error.message || message;
      } else if (error instanceof Error && error.message) {
        message = error.message;
      }
      setTargetGroupConnectError(message);
      showRouteMessage("error", message);
    }
  }

  async function handleCloudInsightExcelExport(): Promise<void> {
    const rows = cloudInsightRows ?? [];
    if (!rows.length) {
      showRouteMessage("error", "엑셀로 저장할 Cloud Insight 데이터가 없습니다.");
      return;
    }

    try {
      const blob = await downloadNcpCloudInsightExcel({
        date: insightDate || null,
        items: rows,
      });
      const dateSuffix = insightDate || new Date().toISOString().slice(0, 10);
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = `cloudinsight_${dateSuffix}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(href);
      showRouteMessage("success", "Cloud Insight 엑셀 저장이 완료되었습니다.");
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Cloud Insight 엑셀 저장 중 오류가 발생했습니다.";
      showRouteMessage("error", message);
    }
  }

  async function handleTargetGroupExcelExport(): Promise<void> {
    if (!vpcNo) {
      showRouteMessage("error", "엑셀로 저장할 Target Group 데이터 조회를 위해 VPC를 선택해 주세요.");
      return;
    }

    try {
      const blob = await downloadNcpLoadBalancerExcel({
        regionCode,
        vpcNo,
      });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = "lb_list.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(href);
      showRouteMessage("success", "Target Group 엑셀 저장이 완료되었습니다.");
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Target Group 엑셀 저장 중 오류가 발생했습니다.";
      showRouteMessage("error", message);
    }
  }

  async function handleImportSubmit(
    payloadMode: NcpImportMode,
    payload: ResourceCreatePayloadByMode,
  ): Promise<unknown> {
    if (payloadMode === "vpc") {
      return createVpc(payload as CreateNcpVpcPayload);
    }
    if (payloadMode === "nacl") {
      return createAcl(payload as CreateNcpAclPayload);
    }
    if (payloadMode === "subnet") {
      return createSubnet(payload as CreateNcpSubnetPayload);
    }
    if (payloadMode === "acg") {
      return createAcg(payload as CreateNcpAcgPayload);
    }
    if (payloadMode === "acg-rule") {
      const isPayloadArray = Array.isArray(payload);
      const nextPayloads = isPayloadArray
        ? (payload as AddNcpAcgRulePayload[])
        : [payload as AddNcpAcgRulePayload];

      const rulePayloads = nextPayloads.map((nextPayload) => ({
        ...nextPayload,
        vpcName: nextPayload.vpcName || selectedAcgMeta?.vpcName || "",
        acgName: nextPayload.acgName || selectedAcgMeta?.accessControlGroupName || "",
      }));

      if (!rulePayloads.length || !rulePayloads[0].acgName || !rulePayloads[0].vpcName) {
        throw new Error("선택한 ACG 또는 엑셀의 ACG/VPC 정보를 확인해 주세요.");
      }

      const hasInvalidPayload = rulePayloads.some((item) => !item.acgName || !item.vpcName);
      if (hasInvalidPayload) {
        throw new Error("선택한 ACG 또는 엑셀의 ACG/VPC 정보를 확인해 주세요.");
      }

      const ruleDirection = mode === "acg-rule" ? selectedAcgRuleDirection : selectedAcgRuleType;
      if (ruleDirection === "INBND") {
        return addAcgInboundRule(isPayloadArray ? rulePayloads : rulePayloads[0]);
      }
      return addAcgOutboundRule(isPayloadArray ? rulePayloads : rulePayloads[0]);
    }
    if (payloadMode === "server") {
      return createServer(payload as CreateNcpServerPayload);
    }
    if (payloadMode === "natgw") {
      return createNat(payload as CreateNcpNatGatewayPayload);
    }
    if (payloadMode === "storage") {
      const storagePayload = payload as Record<string, unknown>;
      const importAction = String(storagePayload.__importAction ?? "create").trim().toLowerCase();
      const { __importAction: _ignoreImportAction, ...createStoragePayload } = storagePayload;
      const blockStorageName = String(createStoragePayload.blockStorageName ?? "").trim();
      const serverName = String(createStoragePayload.serverName ?? "").trim();

      const attachStorageServer = async () => {
        const attachPayload = {
          regionCode: String(createStoragePayload.regionCode ?? regionCode),
          blockStorageName,
          serverName,
        };
        let lastError: unknown = null;
        for (let attempt = 1; attempt <= 4; attempt += 1) {
          try {
            await attachNcpStorage(attachPayload);
            lastError = null;
            break;
          } catch (error) {
            lastError = error;
            const reason = getApiErrorInfo(error)?.message || normalizeApiError(error) || "";
            if (attempt < 4 && isRetryableStorageAttachError(reason)) {
              await sleep(3000);
              continue;
            }
            throw error;
          }
        }
        if (lastError) throw lastError;
      };

      if (importAction === "connect-server") {
        if (!blockStorageName || !serverName) {
          throw new Error("서버 연결에 필요한 스토리지명/서버명이 없습니다.");
        }
        await attachStorageServer();
        return {
          success: true,
          message: "Storage 서버 연결이 완료되었습니다.",
        };
      }

      const createResult = await createNcpStorage(createStoragePayload);
      return createResult;
    }
    if (payloadMode === "nas") {
      return createNcpNas(payload as Record<string, unknown>);
    }
    if (payloadMode === "object-storage") {
      return createNcpObjectStorage(payload as Record<string, unknown>);
    }
    if (payloadMode === "load-balancer") {
      return createNcpLoadBalancer(payload as Record<string, unknown>);
    }
    if (payloadMode === "target-group") {
      return createNcpTargetGroup(payload as Record<string, unknown>);
    }
    if (payloadMode === "nks") {
      return createNcpNks(payload as Record<string, unknown>);
    }
    if (payloadMode === "subaccount") {
      return createNcpSubaccount(payload as Record<string, unknown>);
    }
    if (payloadMode === "cdb") {
      if (cdbEngine === "mysql") {
        return createNcpMysql(payload as Record<string, unknown>);
      }
      if (cdbEngine === "postgres") {
        return createNcpPostgres(payload as Record<string, unknown>);
      }
      if (cdbEngine === "redis") {
        return createNcpCache(payload as Record<string, unknown>);
      }
      throw new Error("Backup 생성은 현재 지원되지 않습니다.");
    }
    throw new Error("지원하지 않는 임포트 모드입니다.");
  }

  return {
    handleCreateObjectStorageSubmit,
    handleNatRouteConnect,
    handleTargetGroupConnectSubmit,
    handleCloudInsightExcelExport,
    handleTargetGroupExcelExport,
    handleImportSubmit,
  };
}
