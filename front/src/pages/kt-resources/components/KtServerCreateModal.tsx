import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import KtExcelCreateModal, { type KtCreateRow } from "./KtExcelCreateModal";
import { createKtServer, getKtImageMap, listKtServers } from "../api";
import { getActiveAccount } from "../../../features/accounts/api";
import { CREDENTIAL_ZONES } from "../../../features/accounts/credentialZones";

type Props = {
  activeAccountId: string;
  open: boolean;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
};

const COLUMNS = [
  { key: "tier", header: "Tier" },
  { key: "name", header: "서버명" },
  { key: "os", header: "OS" },
  { key: "vcpu", header: "vCPU" },
  { key: "memory", header: "Memory" },
  { key: "os_type", header: "OS 디스크 타입" },
  { key: "os_size", header: "OS 디스크 크기" },
  { key: "private_ip", header: "사설 IP" },
  { key: "key_name", header: "SSH Keypair" },
] as const;

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map((item) => asRecord(item)) : [];
}

function normalizeLookupKey(value: string) {
  return value.trim().toLowerCase();
}

function extractServerRows(payload: unknown): Record<string, unknown>[] {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    asArray(wrapped.servers),
    asArray(wrapped.data),
    asArray(root.servers),
    asArray(root.data),
  ];

  return candidates.find((candidate) => candidate.length > 0) ?? [];
}

function downloadPemFile(privateKey: string, keyName: string) {
  const normalizedKey = privateKey.endsWith("\n") ? privateKey : `${privateKey}\n`;
  const blob = new Blob([normalizedKey], { type: "application/x-pem-file" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${keyName || "ktc-login-key"}.pem`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function KtServerCreateModal({ activeAccountId, open, onClose, onCreated }: Props) {
  const downloadedKeyNamesRef = useRef<Set<string>>(new Set());
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const [isImageMapLoading, setIsImageMapLoading] = useState(false);
  const [imageMapError, setImageMapError] = useState("");
  const [activeKtcZone, setActiveKtcZone] = useState("");
  const [activeKtcZoneError, setActiveKtcZoneError] = useState("");

  const normalizedOsNameMap = useMemo(() => {
    return new Map(
      Object.keys(imageMap)
        .map((key) => [normalizeLookupKey(key), key] as const)
        .filter(([key]) => Boolean(key)),
    );
  }, [imageMap]);

  const ktZoneLabelMap = useMemo(() => {
    return new Map(CREDENTIAL_ZONES.kt.map((item) => [item.value, item.label]));
  }, []);

  const osSuggestions = useMemo(
    () => Object.keys(imageMap).sort((a, b) => a.localeCompare(b)),
    [imageMap],
  );

  const canSelectOs = osSuggestions.length > 0 && !isImageMapLoading && !imageMapError;

  const normalizeOsValue = useCallback((value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "";
    return normalizedOsNameMap.get(normalizeLookupKey(trimmed)) ?? trimmed;
  }, [normalizedOsNameMap]);

  const validateOsValue = useCallback((value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    if (isImageMapLoading) {
      return "OS 이미지 목록을 불러오는 중입니다. 로딩 완료 후 다시 시도해 주세요.";
    }

    if (imageMapError) {
      return imageMapError || "OS 이미지 목록을 불러오지 못했습니다.";
    }

    if (osSuggestions.length === 0) {
      return "선택 가능한 OS 이미지가 없습니다.";
    }

    const normalized = normalizeOsValue(trimmed);
    if (!imageMap[normalized]) {
      return `KT 이미지 목록에 없는 OS 입니다: ${trimmed}`;
    }

    return null;
  }, [imageMap, imageMapError, isImageMapLoading, normalizeOsValue, osSuggestions.length]);

  useEffect(() => {
    if (!open) {
      setImageMap({});
      setIsImageMapLoading(false);
      setImageMapError("");
      setActiveKtcZone("");
      setActiveKtcZoneError("");
      return;
    }

    downloadedKeyNamesRef.current = new Set();
    setIsImageMapLoading(true);
    setImageMapError("");
    setActiveKtcZone("");
    setActiveKtcZoneError("");

    void getActiveAccount()
      .then((account) => {
        if (account?.provider === "KT Cloud" && account.ktcZone) {
          setActiveKtcZone(account.ktcZone);
          return;
        }

        setActiveKtcZoneError("활성 KT 계정의 Zone 정보를 확인할 수 없습니다. 계정을 다시 선택해 주세요.");
      })
      .catch(() => {
        setActiveKtcZoneError("활성 KT 계정의 Zone 정보를 확인할 수 없습니다. 계정을 다시 선택해 주세요.");
      });

    void getKtImageMap()
      .then((payload) => {
        setImageMap(payload);
      })
      .catch((error) => {
        setImageMap({});
        setImageMapError(error instanceof Error ? error.message : "OS 이미지 목록을 불러오지 못했습니다.");
      })
      .finally(() => {
        setIsImageMapLoading(false);
      });
  }, [open]);

  const validateRow = useCallback((row: KtCreateRow): string[] => {
    const errors: string[] = [];
    for (const column of COLUMNS) {
      if (!row[column.key]?.trim()) {
        errors.push(`${column.header} 값이 필요합니다.`);
      }
    }
    for (const key of ["vcpu", "memory", "os_size"] as const) {
      const value = row[key].trim();
      if (value && !/^\d+(\.\d+)?$/.test(value)) {
        const header = COLUMNS.find((column) => column.key === key)?.header ?? key;
        errors.push(`${header}은(는) 숫자 형식이어야 합니다.`);
      }
    }
    const osError = validateOsValue(row.os);
    if (osError) {
      errors.push(osError);
    }
    return errors;
  }, [validateOsValue]);

  const columnsWithSuggestions = useMemo(
    () => COLUMNS.map((column) => (
      column.key === "os"
        ? {
            ...column,
            inputMode: "select" as const,
            inputSuggestions: osSuggestions,
            selectMenuMinWidth: 420,
            selectWrapOptions: true,
            placeholder: isImageMapLoading
              ? "OS 이미지 로딩 중..."
              : imageMapError
                ? "OS 이미지 목록 로드 실패"
                : osSuggestions.length > 0
                  ? "OS 선택"
                  : "선택 가능한 OS 없음",
            isDisabled: () => !canSelectOs,
          }
        : column
    )),
    [canSelectOs, imageMapError, isImageMapLoading, osSuggestions],
  );

  const getWarnings = useCallback((rows: KtCreateRow[]): string[] => {
    const warnings: string[] = [];

    if (isImageMapLoading) {
      warnings.push("KT 이미지 목록을 불러오는 중입니다. 로딩 완료 전에는 OS를 선택할 수 없습니다.");
      return warnings;
    }

    if (imageMapError) {
      warnings.push("KT 이미지 목록을 불러오지 못했습니다. OS를 선택할 수 없어 서버 생성을 진행할 수 없습니다.");
      return warnings;
    }

    if (osSuggestions.length === 0) {
      warnings.push("선택 가능한 KT OS 이미지가 없습니다.");
      return warnings;
    }

    const unmatched = Array.from(new Set(rows
      .map((row) => row.os.trim())
      .filter(Boolean)
      .filter((value) => !imageMap[normalizeOsValue(value)])));

    if (unmatched.length > 0) {
      const preview = unmatched.slice(0, 3).join(", ");
      const suffix = unmatched.length > 3 ? ` 외 ${unmatched.length - 3}개` : "";
      warnings.push(`KT 이미지 목록에 없는 OS 값이 있습니다: ${preview}${suffix}. 편집 모드에서 다시 선택해 주세요.`);
    } else {
      warnings.push("OS는 KT 이미지 목록에서 선택해야 하며, 생성 시 exact image name으로 전송됩니다.");
    }

    return warnings;
  }, [imageMap, imageMapError, isImageMapLoading, normalizeOsValue, osSuggestions.length]);

  return (
    <KtExcelCreateModal
      activeAccountId={activeAccountId}
      open={open}
      onClose={onClose}
      onCreated={onCreated}
      title="SERVER Create Resource"
      subtitle="기존 KT VM 엑셀 시트 기준으로 서버를 순차 생성합니다. Zone은 활성 KT 계정 값을 자동 사용하며, 키 파일이 다운로드되어도 서버는 반영까지 시간이 걸릴 수 있습니다."
      previewTitle="VM Preview"
      sheetName="VM"
      columns={columnsWithSuggestions}
      successStatusText="요청 완료"
      fromSheetRow={(row) => ({
        tier: toText(row.tier),
        name: toText(row.name),
        os: normalizeOsValue(toText(row.os)),
        vcpu: toText(row.vcpu),
        memory: toText(row.memory),
        os_type: toText(row.os_type),
        os_size: toText(row.os_size),
        private_ip: toText(row.private_ip),
        key_name: toText(row.key_name),
      })}
      validateRow={validateRow}
      getWarnings={getWarnings}
      primaryAction={{
        label: "Server 생성",
        emptyMessage: "생성할 Server 데이터가 없습니다.",
        build: (row) => {
          const rowErrors = validateRow({
            ...row,
            os: normalizeOsValue(row.os),
          });
          if (rowErrors.length > 0) {
            return {
              payloads: [],
              error: rowErrors[0],
            };
          }

          if (!activeKtcZone) {
            return {
              payloads: [],
              error: activeKtcZoneError || "활성 KT 계정의 Zone 정보를 확인할 수 없습니다.",
            };
          }

          const resolvedZoneLabel = ktZoneLabelMap.get(activeKtcZone as typeof CREDENTIAL_ZONES.kt[number]["value"]);
          if (!resolvedZoneLabel) {
            return {
              payloads: [],
              error: `활성 KT 계정 Zone(${activeKtcZone})에 대한 VM Zone 라벨을 확인할 수 없습니다.`,
            };
          }

          return {
            payloads: [{
              zone: resolvedZoneLabel,
              tier: row.tier,
              name: row.name,
              os: normalizeOsValue(row.os),
              vcpu: row.vcpu,
              memory: row.memory,
              os_type: row.os_type,
              os_size: row.os_size,
              private_ip: row.private_ip,
              key_name: row.key_name,
            }],
          };
        },
        run: createKtServer,
        resolveSuccessMessage: async (_result, _payload, row) => {
          try {
            const payload = await listKtServers();
            const serverRows = extractServerRows(payload);
            return serverRows.some((server) => toText(server.name) === row.name) ? "목록 확인됨" : "반영 대기";
          } catch {
            return "반영 대기";
          }
        },
        onSuccess: (result, _payload, row) => {
          const root = asRecord(result);
          const data = asRecord(root.data);
          const privateKey = toText(data.privateKey);
          const keyName = toText(data.keyName || row.key_name);

          if (!privateKey || privateKey === "-") return;
          if (!keyName || keyName === "-") return;
          if (downloadedKeyNamesRef.current.has(keyName)) return;

          downloadedKeyNamesRef.current.add(keyName);
          downloadPemFile(privateKey, keyName);
        },
      }}
    />
  );
}
