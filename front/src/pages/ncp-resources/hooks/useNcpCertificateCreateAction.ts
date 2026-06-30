import { ApiError } from "../../../shared/api/client";
import { normalizeApiError } from "../../../features/network/api/shared";
import type { CreateNcpCertificatePayload } from "../../../features/network/types";

type RouteActionKind = "success" | "warning" | "error";

type Params = {
  createCertificate: (payload: {
    certificateName: string;
    privateKey: string;
    publicKeyCertificate: string;
    certificateChain: string;
  }) => Promise<unknown>;
  refetchCertificate: () => Promise<unknown>;
  setIsCreatingCertificate: (value: boolean) => void;
  setCertificateSubmitError: (value: string) => void;
  closeCreateCertificateModal: () => void;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
};

export default function useNcpCertificateCreateAction({
  createCertificate,
  refetchCertificate,
  setIsCreatingCertificate,
  setCertificateSubmitError,
  closeCreateCertificateModal,
  showRouteMessage,
}: Params) {
  async function handleCreateCertificateSubmit(payload: CreateNcpCertificatePayload): Promise<void> {
    const normalizedPayload = {
      certificateName: payload.certificateName.trim(),
      privateKey: payload.privateKey.trim(),
      publicKeyCertificate: payload.publicKeyCertificate.trim(),
      certificateChain: payload.certificateChain.trim(),
    };

    try {
      setIsCreatingCertificate(true);
      setCertificateSubmitError("");
      await createCertificate(normalizedPayload);
      await refetchCertificate();
      setCertificateSubmitError("");
      showRouteMessage("success", "Certificate 생성 요청이 완료되었습니다.");
      closeCreateCertificateModal();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? normalizeApiError(error) || error.message
          : error instanceof Error
            ? error.message
            : "Certificate 생성에 실패했습니다.";
      setCertificateSubmitError(message || "Certificate 생성에 실패했습니다.");
      showRouteMessage("error", message || "Certificate 생성에 실패했습니다.");
    } finally {
      setIsCreatingCertificate(false);
    }
  }

  return {
    handleCreateCertificateSubmit,
  };
}
