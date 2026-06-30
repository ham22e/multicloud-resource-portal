import { useEffect, useMemo, useState } from "react";
import { getActiveAccount } from "../../../features/accounts/api";
import { CREDENTIAL_ZONES } from "../../../features/accounts/credentialZones";
import KtExcelCreateModal, { type KtCreateRow } from "./KtExcelCreateModal";
import { createKtTier } from "../api";

type Props = {
  activeAccountId: string;
  open: boolean;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
};

const COLUMNS = [
  { key: "name", header: "이름" },
  { key: "cidr", header: "CIDR" },
  { key: "startip", header: "Start IP" },
  { key: "endip", header: "End IP" },
  { key: "lbstartip", header: "LB Start IP" },
  { key: "lbendip", header: "LB End IP" },
  { key: "bmstartip", header: "BM Start IP" },
  { key: "bmendip", header: "BM End IP" },
  { key: "iscsistartip", header: "ISCSI Start IP" },
  { key: "iscsiendip", header: "ISCSI End IP" },
  { key: "gateway", header: "Gateway" },
] as const;

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function validateRow(row: KtCreateRow): string[] {
  const errors: string[] = [];
  for (const column of COLUMNS) {
    if (!row[column.key]?.trim()) {
      errors.push(`${column.header} 값이 필요합니다.`);
    }
  }
  return errors;
}

export default function KtTierCreateModal({ activeAccountId, open, onClose, onCreated }: Props) {
  const [activeKtcZone, setActiveKtcZone] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadActiveZone() {
      if (!open) {
        setActiveKtcZone("");
        return;
      }

      try {
        const account = await getActiveAccount();
        if (!cancelled && account?.provider === "KT Cloud" && account.ktcZone) {
          setActiveKtcZone(account.ktcZone);
          return;
        }
      } catch {}

      if (!cancelled) {
        setActiveKtcZone("");
      }
    }

    void loadActiveZone();

    return () => {
      cancelled = true;
    };
  }, [open]);

  const resolvedZoneLabel = useMemo(
    () => CREDENTIAL_ZONES.kt.find((option) => option.value === activeKtcZone)?.label ?? "",
    [activeKtcZone],
  );

  return (
    <KtExcelCreateModal
      activeAccountId={activeAccountId}
      open={open}
      onClose={onClose}
      onCreated={onCreated}
      title="TIER Create Resource"
      subtitle="기존 KT Tier 엑셀 시트 기준으로 Tier를 순차 생성합니다."
      previewTitle="Tier Preview"
      sheetName="Tier"
      columns={[...COLUMNS]}
      fromSheetRow={(row) => ({
        name: toText(row.name),
        cidr: toText(row.cidr),
        startip: toText(row.startip),
        endip: toText(row.endip),
        lbstartip: toText(row.lbstartip),
        lbendip: toText(row.lbendip),
        bmstartip: toText(row.bmstartip),
        bmendip: toText(row.bmendip),
        iscsistartip: toText(row.iscsistartip),
        iscsiendip: toText(row.iscsiendip),
        gateway: toText(row.gateway),
      })}
      validateRow={validateRow}
      primaryAction={{
        label: "Tier 생성",
        emptyMessage: "생성할 Tier 데이터가 없습니다.",
        build: (row) => {
          if (!resolvedZoneLabel) {
            return {
              payloads: [],
              error: "활성 KT 계정 Zone 정보를 확인할 수 없습니다.",
            };
          }

          return {
            payloads: [{
              zone: resolvedZoneLabel,
              name: row.name,
              cidr: row.cidr,
              startip: row.startip,
              endip: row.endip,
              lbstartip: row.lbstartip,
              lbendip: row.lbendip,
              bmstartip: row.bmstartip,
              bmendip: row.bmendip,
              iscsistartip: row.iscsistartip,
              iscsiendip: row.iscsiendip,
              gateway: row.gateway,
            }],
          };
        },
        run: createKtTier,
      }}
    />
  );
}
