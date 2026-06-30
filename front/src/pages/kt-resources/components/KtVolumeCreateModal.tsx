import { useEffect, useMemo, useState } from "react";
import { getActiveAccount } from "../../../features/accounts/api";
import { CREDENTIAL_ZONES } from "../../../features/accounts/credentialZones";
import KtExcelCreateModal, { type KtCreateRow } from "./KtExcelCreateModal";
import { attachKtVolume, createKtVolume } from "../api";

type Props = {
  activeAccountId: string;
  open: boolean;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
};

const COLUMNS = [
  { key: "volume_name", header: "Volume 이름" },
  { key: "volume_type", header: "Volume 타입" },
  { key: "volume_size", header: "Volume 크기" },
  { key: "server_name", header: "연결 서버" },
  { key: "device", header: "Device" },
] as const;

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function validateRow(row: KtCreateRow): string[] {
  const errors: string[] = [];
  for (const key of ["volume_name", "volume_type", "volume_size"] as const) {
    if (!row[key]?.trim()) {
      const header = COLUMNS.find((column) => column.key === key)?.header ?? key;
      errors.push(`${header} 값이 필요합니다.`);
    }
  }
  const size = row.volume_size.trim();
  if (size && !/^\d+(\.\d+)?$/.test(size)) {
    errors.push("Volume 크기는 숫자 형식이어야 합니다.");
  }
  return errors;
}

export default function KtVolumeCreateModal({ activeAccountId, open, onClose, onCreated }: Props) {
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
      title="VOLUME Create Resource"
      subtitle="기존 KT Disk 엑셀 시트 기준으로 Volume 생성과 연결을 처리합니다."
      previewTitle="Volume Preview"
      sheetName="Disk"
      columns={[...COLUMNS]}
      fromSheetRow={(row) => ({
        volume_name: toText(row.volume_name),
        volume_type: toText(row.volume_type),
        volume_size: toText(row.volume_size),
        server_name: toText(row.server_name),
        device: toText(row.device),
      })}
      validateRow={validateRow}
      primaryAction={{
        label: "Volume 생성",
        emptyMessage: "생성할 Volume 데이터가 없습니다.",
        build: (row) => {
          if (!resolvedZoneLabel) {
            return {
              payloads: [],
              error: "활성 KT 계정 Zone 정보를 확인할 수 없습니다.",
            };
          }

          return {
            payloads: row.volume_name && row.volume_type && row.volume_size
              ? [{
                  availability_zone: resolvedZoneLabel,
                  volume_name: row.volume_name,
                  volume_type: row.volume_type,
                  volume_size: row.volume_size,
                }]
              : [],
          };
        },
        run: createKtVolume,
      }}
      secondaryAction={{
        label: "Volume 연결",
        emptyMessage: "연결할 서버 또는 Volume 데이터가 없습니다.",
        build: (row) => ({
          payloads: row.volume_name && row.server_name && row.device
            ? [{
                volume_name: row.volume_name,
                server_name: row.server_name,
                device: row.device,
              }]
            : [],
        }),
        run: attachKtVolume,
        isDuplicateMessage: (message) => message.includes("이미 연결") || message.toLowerCase().includes("already"),
      }}
    />
  );
}
