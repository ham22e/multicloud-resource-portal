import ResourceImportModal from "../../../features/network/components/ResourceImportModal";
import CertificateCreateModal from "../../../features/network/components/CertificateCreateModal";
import ObjectStorageCreateModal from "../../../features/network/components/ObjectStorageCreateModal";
import type { NcpImportMode } from "../../../features/network/types";
import type { CreateNcpCertificatePayload } from "../../../features/network/types";
import type {
  NcpVpc,
} from "../../../features/accounts/types";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import AccountResourcePopupLayer from "../accountResourcesPopups";
import type { LoadBalancerIpPopup, NcpTargetGroupRow } from "../accountResourcesTypes";
import type { TargetGroupServerRow } from "../accountResourcesRowAdapters";
import TargetGroupConnectModal from "./TargetGroupConnectModal";

type AccountResourceOverlaysProps = {
  activeAccountId: string | null;
  mode: ResourceMode;
  openLoadBalancerPopup: LoadBalancerIpPopup | null;
  onCloseLoadBalancerPopup: () => void;
  openImport: boolean;
  onCloseImportModal: () => void;
  openAcgRuleImport: boolean;
  onCloseAcgRuleImportModal: () => void;
  openCreateObjectStorage: boolean;
  isCreatingObjectStorage: boolean;
  objectStorageSubmitError: string;
  openCreateCertificate: boolean;
  isCreatingCertificate: boolean;
  certificateSubmitError: string;
  onCloseCreateObjectStorageModal: () => void;
  onCreateObjectStorageSubmit: (bucketName: string) => Promise<void>;
  onCloseCreateCertificateModal: () => void;
  onCreateCertificateSubmit: (payload: CreateNcpCertificatePayload) => Promise<unknown>;
  activeImportMode: NcpImportMode | null;
  showResourceImportModal: boolean;
  regionCode: string;
  vpcNo: string;
  vpcList: NcpVpc[];
  cdbEngine?: CdbEngine;
  onImportCreate: (payloadMode: NcpImportMode, payload: Record<string, unknown>) => Promise<unknown>;
  selectedAcgRuleName?: string;
  openTargetGroupConnectRow: NcpTargetGroupRow | null;
  targetGroupAttachableServerRows: TargetGroupServerRow[];
  selectedTargetGroupServerIds: Set<string>;
  isTargetGroupSubmitting: boolean;
  canSubmitTargetGroupConnect: boolean;
  targetGroupConnectError: string;
  closeTargetGroupConnectModal: () => void;
  toggleTargetGroupServerSelection: (serverId: string, checked: boolean) => void;
  onTargetGroupConnectSubmit: () => Promise<void> | void;
};

export default function AccountResourceOverlays({
  activeAccountId,
  mode,
  openLoadBalancerPopup,
  onCloseLoadBalancerPopup,
  openImport,
  onCloseImportModal,
  openAcgRuleImport,
  onCloseAcgRuleImportModal,
  openCreateObjectStorage,
  isCreatingObjectStorage,
  objectStorageSubmitError,
  openCreateCertificate,
  isCreatingCertificate,
  certificateSubmitError,
  onCloseCreateObjectStorageModal,
  onCreateObjectStorageSubmit,
  onCloseCreateCertificateModal,
  onCreateCertificateSubmit,
  activeImportMode,
  showResourceImportModal,
  regionCode,
  vpcNo,
  vpcList,
  cdbEngine,
  onImportCreate,
  selectedAcgRuleName,
  openTargetGroupConnectRow,
  targetGroupAttachableServerRows,
  selectedTargetGroupServerIds,
  isTargetGroupSubmitting,
  canSubmitTargetGroupConnect,
  targetGroupConnectError,
  closeTargetGroupConnectModal,
  toggleTargetGroupServerSelection,
  onTargetGroupConnectSubmit,
}: AccountResourceOverlaysProps) {
  return (
    <>
      {mode === "load-balancer" ? (
        <AccountResourcePopupLayer
          openLoadBalancerPopup={openLoadBalancerPopup}
          onCloseLoadBalancerPopup={onCloseLoadBalancerPopup}
        />
      ) : null}

      <TargetGroupConnectModal
        open={Boolean(openTargetGroupConnectRow)}
        targetGroup={
          openTargetGroupConnectRow
            ? { name: openTargetGroupConnectRow.name, no: openTargetGroupConnectRow.no }
            : null
        }
        rows={targetGroupAttachableServerRows}
        selectedServerIds={selectedTargetGroupServerIds}
        isSubmitting={isTargetGroupSubmitting}
        submitEnabled={canSubmitTargetGroupConnect}
        errorMessage={targetGroupConnectError}
        onClose={closeTargetGroupConnectModal}
        onToggleServer={toggleTargetGroupServerSelection}
        onSubmit={() => {
          void onTargetGroupConnectSubmit();
        }}
      />

      {showResourceImportModal && activeImportMode && openImport ? (
        <ResourceImportModal
          open={openImport}
          activeAccountId={activeAccountId}
          mode={activeImportMode}
          cdbEngine={cdbEngine}
          regionCode={regionCode}
          vpcNo={vpcNo}
          vpcList={vpcList}
          onClose={onCloseImportModal}
          onCreate={async (payloadMode, payload) => {
            return onImportCreate(payloadMode, payload);
          }}
        />
      ) : null}

      <ObjectStorageCreateModal
        open={openCreateObjectStorage}
        isSubmitting={isCreatingObjectStorage}
        errorMessage={objectStorageSubmitError}
        onSubmit={onCreateObjectStorageSubmit}
        onClose={onCloseCreateObjectStorageModal}
      />

      {mode === "cm" ? (
        <CertificateCreateModal
          open={openCreateCertificate}
          isSubmitting={isCreatingCertificate}
          errorMessage={certificateSubmitError}
          onSubmit={onCreateCertificateSubmit}
          onClose={onCloseCreateCertificateModal}
        />
      ) : null}

      {mode === "acg" ? (
        <ResourceImportModal
          open={openAcgRuleImport}
          activeAccountId={activeAccountId}
          mode="acg-rule"
          regionCode={regionCode}
          vpcNo={vpcNo}
          vpcList={vpcList}
          importContext={{ acgName: selectedAcgRuleName }}
          nestedContextLabel={selectedAcgRuleName ? `ACG 정책: ${selectedAcgRuleName}` : "ACG 규칙 일괄 등록"}
          onClose={onCloseAcgRuleImportModal}
          onCreate={async (payloadMode, payload) => {
            return onImportCreate(payloadMode, payload);
          }}
        />
      ) : null}

    </>
  );
}
