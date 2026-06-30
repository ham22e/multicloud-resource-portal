import { useEffect, useState } from "react";
import { ApiError } from "../../../shared/api/client";
import { getNcpSubaccountLoginAlias } from "../../../features/network/api/management";
import { normalizeApiError } from "../../../features/network/api/shared";

type Params = {
  mode: string;
};

export default function useNcpSubaccountCreateState({ mode }: Params) {
  const [openCreateSubaccount, setOpenCreateSubaccount] = useState(false);
  const [isCreatingSubaccount, setIsCreatingSubaccount] = useState(false);
  const [isSubaccountAliasLoading, setIsSubaccountAliasLoading] = useState(false);
  const [subaccountAlias, setSubaccountAlias] = useState("");
  const [subaccountCreateError, setSubaccountCreateError] = useState("");

  useEffect(() => {
    if (mode !== "subaccount") {
      setOpenCreateSubaccount(false);
    }
  }, [mode]);

  useEffect(() => {
    if (!openCreateSubaccount || mode !== "subaccount") return;
    let cancelled = false;
    setIsSubaccountAliasLoading(true);
    setSubaccountCreateError("");
    setSubaccountAlias("");

    void (async () => {
      try {
        const alias = await getNcpSubaccountLoginAlias();
        if (cancelled) return;
        setSubaccountAlias(alias.trim());
      } catch (error) {
        if (cancelled) return;
        let message = "로그인 접속키 조회에 실패했습니다.";
        if (error instanceof ApiError) {
          message = normalizeApiError(error) || error.message || message;
        } else if (error instanceof Error) {
          message = error.message;
        }
        setSubaccountCreateError(message);
      } finally {
        if (!cancelled) {
          setIsSubaccountAliasLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, openCreateSubaccount]);

  function openCreateSubaccountModal() {
    setSubaccountCreateError("");
    setOpenCreateSubaccount(true);
  }

  function closeCreateSubaccountModal() {
    if (isCreatingSubaccount) return;
    setOpenCreateSubaccount(false);
    setSubaccountCreateError("");
  }

  return {
    openCreateSubaccount,
    setOpenCreateSubaccount,
    isCreatingSubaccount,
    setIsCreatingSubaccount,
    isSubaccountAliasLoading,
    subaccountAlias,
    setSubaccountAlias,
    subaccountCreateError,
    setSubaccountCreateError,
    openCreateSubaccountModal,
    closeCreateSubaccountModal,
  };
}
