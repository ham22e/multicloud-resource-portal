import { useEffect, useState } from "react";

import type { ResourceMode } from "../../../shared/constants/resourceConfig";

type UseResourcePageOverlaysParams = {
  mode: ResourceMode;
  onModeChangeCloseTargetGroupConnect?: () => void;
  onModeChangeCloseLoadBalancerPopup?: () => void;
};

type UseResourcePageOverlaysResult = {
  openImport: boolean;
  openAcgRuleImport: boolean;
  openCreateObjectStorage: boolean;
  openCreateCertificate: boolean;
  openImportModal: () => void;
  openAcgRuleImportModal: () => void;
  openCreateObjectStorageModal: () => void;
  openCreateCertificateModal: () => void;
  closeImportModal: () => void;
  closeAcgRuleImportModal: () => void;
  closeCreateObjectStorageModal: () => void;
  closeCreateCertificateModal: () => void;
  closeAllOverlays: () => void;
};

export default function useResourcePageOverlays({
  mode,
  onModeChangeCloseTargetGroupConnect,
  onModeChangeCloseLoadBalancerPopup,
}: UseResourcePageOverlaysParams): UseResourcePageOverlaysResult {
  const [openImport, setOpenImport] = useState(false);
  const [openAcgRuleImport, setOpenAcgRuleImport] = useState(false);
  const [openCreateObjectStorage, setOpenCreateObjectStorage] = useState(false);
  const [openCreateCertificate, setOpenCreateCertificate] = useState(false);

  function closeAllOverlays() {
    setOpenImport(false);
    setOpenAcgRuleImport(false);
    setOpenCreateObjectStorage(false);
    setOpenCreateCertificate(false);
    onModeChangeCloseTargetGroupConnect?.();
    onModeChangeCloseLoadBalancerPopup?.();
  }

  useEffect(() => {
    closeAllOverlays();
  }, [mode]);

  return {
    openImport,
    openAcgRuleImport,
    openCreateObjectStorage,
    openCreateCertificate,
    openImportModal: () => {
      setOpenImport(true);
    },
    openAcgRuleImportModal: () => {
      setOpenAcgRuleImport(true);
    },
    openCreateObjectStorageModal: () => {
      setOpenCreateObjectStorage(true);
    },
    openCreateCertificateModal: () => {
      setOpenCreateCertificate(true);
    },
    closeImportModal: () => {
      setOpenImport(false);
    },
    closeAcgRuleImportModal: () => {
      setOpenAcgRuleImport(false);
    },
    closeCreateObjectStorageModal: () => {
      setOpenCreateObjectStorage(false);
    },
    closeCreateCertificateModal: () => {
      setOpenCreateCertificate(false);
    },
    closeAllOverlays,
  };
}
