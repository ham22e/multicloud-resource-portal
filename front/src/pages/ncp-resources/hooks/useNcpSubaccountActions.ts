import { ApiError } from "../../../shared/api/client";
import {
  createNcpSubaccount,
  createNcpSubaccountLoginAlias,
} from "../../../features/network/api/management";
import { normalizeApiError } from "../../../features/network/api/shared";

type RouteActionKind = "success" | "warning" | "error";

type CreateSubaccountPayload = {
  loginId: string;
  name: string;
  email: string;
  aliasId: string;
};

type Params = {
  subaccountAlias: string;
  setSubaccountAlias: (value: string) => void;
  setIsCreatingSubaccount: (value: boolean) => void;
  setSubaccountCreateError: (value: string) => void;
  setOpenCreateSubaccount: (value: boolean) => void;
  showRouteMessage: (kind: RouteActionKind, message: string) => void;
  defaultPolicyNos: readonly string[];
};

export default function useNcpSubaccountActions({
  subaccountAlias,
  setSubaccountAlias,
  setIsCreatingSubaccount,
  setSubaccountCreateError,
  setOpenCreateSubaccount,
  showRouteMessage,
  defaultPolicyNos,
}: Params) {
  async function handleCreateSubaccountSubmit(payload: CreateSubaccountPayload) {
    setIsCreatingSubaccount(true);
    setSubaccountCreateError("");

    try {
      if (!subaccountAlias.trim()) {
        const aliasInput = payload.aliasId.trim();
        if (!aliasInput) {
          throw new Error("로그인 접속키를 입력해 주세요.");
        }
        await createNcpSubaccountLoginAlias(aliasInput);
        setSubaccountAlias(aliasInput);
      }

      const created = await createNcpSubaccount({
        account: {
          loginId: payload.loginId,
          name: payload.name,
          email: payload.email,
          canConsoleAccess: true,
          canAPIGatewayAccess: false,
        },
        policyNo: [...defaultPolicyNos],
      }) as Record<string, unknown>;

      const password =
        (typeof created.password === "string" ? created.password : "") ||
        (typeof (created.data as Record<string, unknown> | undefined)?.password === "string"
          ? ((created.data as Record<string, unknown>).password as string)
          : "");

      setOpenCreateSubaccount(false);
      showRouteMessage(
        "success",
        password
          ? `SubAccount 생성 완료. ID: ${payload.loginId}, Password: ${password}`
          : `SubAccount 생성 완료. ID: ${payload.loginId}`,
      );
    } catch (error) {
      let message = "SubAccount 생성에 실패했습니다.";
      if (error instanceof ApiError) {
        message = normalizeApiError(error) || error.message || message;
      } else if (error instanceof Error) {
        message = error.message;
      }
      setSubaccountCreateError(message);
    } finally {
      setIsCreatingSubaccount(false);
    }
  }

  return {
    handleCreateSubaccountSubmit,
  };
}
