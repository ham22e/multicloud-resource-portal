import { useEffect, useMemo, useState } from "react";
import { getActiveAccount } from "../../../features/accounts/api";
import { CREDENTIAL_ZONES } from "../../../features/accounts/credentialZones";
import KtExcelCreateModal, { type KtCreateRow } from "./KtExcelCreateModal";
import { attachKtLoadBalancer, createKtLoadBalancer } from "../api";

type Props = {
  activeAccountId: string;
  open: boolean;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
};

const SERVICE_TYPE_OPTIONS = ["HTTP", "HTTPS", "SSLBRIDGE", "TCP", "FTP"] as const;
const LOAD_BALANCER_OPTION_OPTIONS = [
  "ROUNDROBIN",
  "LEASTCONNECTION",
  "LEASTRESPONSE",
  "SOURCEIPHASH",
  "SRCIPSRCPORTHASH",
] as const;
const HEALTH_CHECK_TYPE_OPTIONS = ["TCP", "HTTP", "HTTPS"] as const;
const CIPHER_GROUP_OPTIONS = [
  "Default",
  "Recommend-2016-12",
  "PCI-DSS-3.2-2016-12",
  "2018-2Q-Cisco-REC-B",
  "Recommend-2025-05",
] as const;
const TLS_OPTIONS = ["DISABLED", "ENABLED"] as const;
const CONNECT_TYPE_OPTIONS = ["HTTP", "HTTPS"] as const;

const SERVICE_TYPE_OPTION_SET = new Set<string>(SERVICE_TYPE_OPTIONS);
const LOAD_BALANCER_OPTION_SET = new Set<string>(LOAD_BALANCER_OPTION_OPTIONS);
const HEALTH_CHECK_TYPE_SET = new Set<string>(HEALTH_CHECK_TYPE_OPTIONS);
const CIPHER_GROUP_OPTION_SET = new Set<string>(CIPHER_GROUP_OPTIONS);
const TLS_OPTION_SET = new Set<string>(TLS_OPTIONS);
const CONNECT_TYPE_OPTION_SET = new Set<string>(CONNECT_TYPE_OPTIONS);

function normalizeLookupKey(value: string) {
  return value.trim().replace(/[\s_-]/g, "").toUpperCase();
}

function createLookup<T extends readonly string[]>(options: T) {
  return Object.fromEntries(options.map((value) => [normalizeLookupKey(value), value])) as Record<string, T[number]>;
}

const SERVICE_TYPE_LOOKUP = createLookup(SERVICE_TYPE_OPTIONS);
const LOAD_BALANCER_OPTION_LOOKUP = createLookup(LOAD_BALANCER_OPTION_OPTIONS);
const HEALTH_CHECK_TYPE_LOOKUP = createLookup(HEALTH_CHECK_TYPE_OPTIONS);
const CIPHER_GROUP_LOOKUP = createLookup(CIPHER_GROUP_OPTIONS);
const TLS_LOOKUP = createLookup(TLS_OPTIONS);
const CONNECT_TYPE_LOOKUP = createLookup(CONNECT_TYPE_OPTIONS);

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((item) => toText(item)).filter(Boolean).join("\n");
  return "";
}

function normalizeMultiline(value: string) {
  return value.replace(/<br\s*\/?>/gi, "\n");
}

function normalizeByLookup<T extends string>(value: string, lookup: Record<string, T>) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return lookup[normalizeLookupKey(trimmed)] ?? trimmed;
}

function normalizeServiceType(value: string) {
  return normalizeByLookup(value, SERVICE_TYPE_LOOKUP);
}

function normalizeLoadBalancerOption(value: string) {
  return normalizeByLookup(value, LOAD_BALANCER_OPTION_LOOKUP);
}

function normalizeHealthCheckType(value: string) {
  return normalizeByLookup(value, HEALTH_CHECK_TYPE_LOOKUP);
}

function normalizeCipherGroup(value: string) {
  return normalizeByLookup(value, CIPHER_GROUP_LOOKUP);
}

function normalizeTlsValue(value: string) {
  return normalizeByLookup(value, TLS_LOOKUP);
}

function normalizeConnectType(value: string) {
  return normalizeByLookup(value, CONNECT_TYPE_LOOKUP);
}

function normalizeConnectTypes(value: string) {
  return normalizeMultiline(value)
    .split(/\n+/)
    .map((item) => normalizeConnectType(item))
    .filter(Boolean)
    .join("\n");
}

function normalizeOptional(value: string) {
  const trimmed = value.trim();
  return !trimmed || trimmed === "-" ? null : trimmed;
}

function normalizeOptionalWith(value: string, normalizer: (value: string) => string) {
  const trimmed = value.trim();
  return !trimmed || trimmed === "-" ? null : normalizer(trimmed);
}

function hasMeaningfulValue(value: string) {
  const trimmed = value.trim();
  return Boolean(trimmed && trimmed !== "-");
}

function isIpv4(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const parts = trimmed.split(".");
  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d+$/.test(part)) return false;
    const numeric = Number(part);
    return numeric >= 0 && numeric <= 255;
  });
}

function isValidPort(value: string) {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const numeric = Number(trimmed);
  return numeric >= 1 && numeric <= 65535;
}

function splitItems(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "-") return [] as string[];

  return trimmed
    .split(/<br\s*\/?>|\n|,/gi)
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => item !== "-");
}

function isHttpsServiceType(value: string) {
  return normalizeServiceType(value) === "HTTPS";
}

function usesHttpHealthCheck(value: string) {
  const normalized = normalizeHealthCheckType(value);
  return normalized === "HTTP" || normalized === "HTTPS";
}

function validateCreateFields(row: KtCreateRow): string[] {
  const errors: string[] = [];

  for (const [key, label] of [
    ["tier", "Tier"],
    ["name", "이름"],
    ["serviceport", "Service Port"],
    ["servicetype", "Service Type"],
    ["loadbalanceroption", "LB Option"],
    ["healthchecktype", "Health Check"],
  ] as const) {
    if (!row[key]?.trim()) {
      errors.push(`${label} 값이 필요합니다.`);
    }
  }

  const normalizedServiceType = normalizeServiceType(row.servicetype);
  const normalizedLoadBalancerOption = normalizeLoadBalancerOption(row.loadbalanceroption);
  const normalizedHealthCheckType = normalizeHealthCheckType(row.healthchecktype);

  if (row.servicetype.trim() && !SERVICE_TYPE_OPTION_SET.has(normalizedServiceType)) {
    errors.push(`Service Type 허용값은 ${SERVICE_TYPE_OPTIONS.join(", ")} 입니다.`);
  }

  if (row.loadbalanceroption.trim() && !LOAD_BALANCER_OPTION_SET.has(normalizedLoadBalancerOption)) {
    errors.push(`LB Option 허용값은 ${LOAD_BALANCER_OPTION_OPTIONS.join(", ")} 입니다.`);
  }

  if (row.healthchecktype.trim() && !HEALTH_CHECK_TYPE_SET.has(normalizedHealthCheckType)) {
    errors.push(`Health Check 허용값은 ${HEALTH_CHECK_TYPE_OPTIONS.join(", ")} 입니다.`);
  }

  if (row.serviceport.trim() && !isValidPort(row.serviceport)) {
    errors.push("Service Port는 1-65535 범위의 숫자여야 합니다.");
  }

  if (hasMeaningfulValue(row.serviceip) && isIpv4(row.serviceip)) {
    errors.push("Service IP에는 직접 IPv4를 넣지 말고 '-' 또는 기존 Load Balancer 이름을 입력해 주세요.");
  }

  if (usesHttpHealthCheck(normalizedHealthCheckType) && !hasMeaningfulValue(row.healthcheckurl)) {
    errors.push("HTTP/HTTPS Health Check를 사용할 때는 Health Check URL이 필요합니다.");
  }

  if (isHttpsServiceType(normalizedServiceType)) {
    if (!hasMeaningfulValue(row.ciphergroupname)) {
      errors.push("HTTPS Service Type에서는 Cipher Group이 필요합니다.");
    } else if (!CIPHER_GROUP_OPTION_SET.has(normalizeCipherGroup(row.ciphergroupname))) {
      errors.push(`Cipher Group 허용값은 ${CIPHER_GROUP_OPTIONS.join(", ")} 입니다.`);
    }

    for (const [value, label] of [
      [row.tlsv1, "TLSv1"],
      [row.tlsv11, "TLSv1.1"],
      [row.tlsv12, "TLSv1.2"],
    ] as const) {
      if (!hasMeaningfulValue(value)) {
        errors.push(`HTTPS Service Type에서는 ${label} 값이 필요합니다.`);
        continue;
      }
      if (!TLS_OPTION_SET.has(normalizeTlsValue(value))) {
        errors.push(`${label} 허용값은 ${TLS_OPTIONS.join(", ")} 입니다.`);
      }
    }
  }

  return errors;
}

function validateAttachmentFields(row: KtCreateRow): string[] {
  const errors: string[] = [];
  const servers = splitItems(row.connected_servers);
  const ports = splitItems(row.connected_ports);
  const rawConnectTypes = splitItems(row.connect_types);
  const hasAttachmentData = servers.length > 0 || ports.length > 0 || rawConnectTypes.length > 0;

  if (!hasAttachmentData) {
    return errors;
  }

  if (!row.name.trim()) {
    errors.push("Server 연결을 위해 이름 값이 필요합니다.");
  }

  const normalizedServiceType = normalizeServiceType(row.servicetype);
  if (!row.servicetype.trim()) {
    errors.push("Server 연결을 위해 Service Type 값이 필요합니다.");
  } else if (!SERVICE_TYPE_OPTION_SET.has(normalizedServiceType)) {
    errors.push(`Server 연결용 Service Type 허용값은 ${SERVICE_TYPE_OPTIONS.join(", ")} 입니다.`);
  }

  if (servers.length === 0) {
    errors.push("Server 연결을 위해 Connected Servers 값이 필요합니다.");
  }
  if (ports.length === 0) {
    errors.push("Server 연결을 위해 Connected Ports 값이 필요합니다.");
  }

  if (servers.length !== ports.length) {
    errors.push("연결 서버 수와 연결 Port 수가 일치해야 합니다.");
  }

  if (ports.some((port) => !isValidPort(port))) {
    errors.push("Connected Ports는 1-65535 범위의 숫자여야 합니다.");
  }

  if (isHttpsServiceType(normalizedServiceType)) {
    if (rawConnectTypes.length === 0) {
      errors.push("HTTPS Load Balancer는 Connected Types 값이 필요합니다.");
    } else if (servers.length !== rawConnectTypes.length) {
      errors.push("HTTPS Load Balancer는 연결 서버 수와 연결 Type 수가 일치해야 합니다.");
    }

    const invalidConnectTypes = rawConnectTypes.filter(
      (value) => !CONNECT_TYPE_OPTION_SET.has(normalizeConnectType(value)),
    );
    if (invalidConnectTypes.length > 0) {
      errors.push(`Connected Types 허용값은 ${CONNECT_TYPE_OPTIONS.join(", ")} 입니다.`);
    }
  }

  return errors;
}

function validateRow(row: KtCreateRow) {
  return [...validateCreateFields(row), ...validateAttachmentFields(row)];
}

function getWarnings(rows: KtCreateRow[]) {
  const warnings = [
    "신규 Load Balancer 생성은 Service IP에 '-'를 입력하고, 기존 LB에 포트를 추가할 때는 기존 Load Balancer 이름을 입력합니다.",
  ];

  if (rows.some((row) => isHttpsServiceType(row.servicetype))) {
    warnings.push(`HTTPS 행은 Cipher Group과 TLSv1/TLSv1.1/TLSv1.2를 모두 ${TLS_OPTIONS.join("/")}로 입력해야 합니다.`);
  }

  if (rows.some((row) => usesHttpHealthCheck(row.healthchecktype))) {
    warnings.push("Health Check가 HTTP/HTTPS인 행은 Health Check URL이 필요합니다.");
  }

  if (
    rows.some(
      (row) =>
        !isHttpsServiceType(row.servicetype) &&
        (hasMeaningfulValue(row.connect_types) ||
          hasMeaningfulValue(row.ciphergroupname) ||
          hasMeaningfulValue(row.tlsv1) ||
          hasMeaningfulValue(row.tlsv11) ||
          hasMeaningfulValue(row.tlsv12)),
    )
  ) {
    warnings.push("HTTPS가 아닌 행에서는 Connected Types, Cipher Group, TLS 값이 무시됩니다.");
  }

  if (rows.some((row) => !usesHttpHealthCheck(row.healthchecktype) && hasMeaningfulValue(row.healthcheckurl))) {
    warnings.push("HTTP/HTTPS가 아닌 Health Check에서는 URL 값이 무시됩니다.");
  }

  return warnings;
}

const COLUMNS = [
  { key: "tier", header: "Tier" },
  { key: "name", header: "이름" },
  {
    key: "serviceip",
    header: "Service IP",
    placeholder: "신규 생성: -, 포트 추가: 기존 LB 이름",
  },
  {
    key: "serviceport",
    header: "Service Port",
    placeholder: "1-65535",
  },
  {
    key: "servicetype",
    header: "Service Type",
    inputMode: "select",
    inputSuggestions: SERVICE_TYPE_OPTIONS,
    placeholder: "HTTP | HTTPS | SSLBRIDGE | TCP | FTP",
  },
  {
    key: "loadbalanceroption",
    header: "LB Option",
    inputMode: "select",
    inputSuggestions: LOAD_BALANCER_OPTION_OPTIONS,
    placeholder: "ROUNDROBIN 등",
  },
  {
    key: "healthchecktype",
    header: "Health Check",
    inputMode: "select",
    inputSuggestions: HEALTH_CHECK_TYPE_OPTIONS,
    placeholder: "TCP | HTTP | HTTPS",
  },
  {
    key: "healthcheckurl",
    header: "Health Check URL",
    placeholder: (row: KtCreateRow) =>
      usesHttpHealthCheck(row.healthchecktype) ? "예: /health" : "HTTP/HTTPS Health Check에서만 사용",
    isDisabled: (row: KtCreateRow) => !usesHttpHealthCheck(row.healthchecktype),
  },
  {
    key: "ciphergroupname",
    header: "Cipher Group",
    inputMode: "select",
    inputSuggestions: CIPHER_GROUP_OPTIONS,
    placeholder: (row: KtCreateRow) =>
      isHttpsServiceType(row.servicetype) ? "예: Recommend-2025-05" : "HTTPS Service Type에서만 사용",
    isDisabled: (row: KtCreateRow) => !isHttpsServiceType(row.servicetype),
  },
  {
    key: "tlsv1",
    header: "TLSv1",
    inputMode: "select",
    inputSuggestions: TLS_OPTIONS,
    placeholder: (row: KtCreateRow) =>
      isHttpsServiceType(row.servicetype) ? "DISABLED 또는 ENABLED" : "HTTPS Service Type에서만 사용",
    isDisabled: (row: KtCreateRow) => !isHttpsServiceType(row.servicetype),
  },
  {
    key: "tlsv11",
    header: "TLSv1.1",
    inputMode: "select",
    inputSuggestions: TLS_OPTIONS,
    placeholder: (row: KtCreateRow) =>
      isHttpsServiceType(row.servicetype) ? "DISABLED 또는 ENABLED" : "HTTPS Service Type에서만 사용",
    isDisabled: (row: KtCreateRow) => !isHttpsServiceType(row.servicetype),
  },
  {
    key: "tlsv12",
    header: "TLSv1.2",
    inputMode: "select",
    inputSuggestions: TLS_OPTIONS,
    placeholder: (row: KtCreateRow) =>
      isHttpsServiceType(row.servicetype) ? "DISABLED 또는 ENABLED" : "HTTPS Service Type에서만 사용",
    isDisabled: (row: KtCreateRow) => !isHttpsServiceType(row.servicetype),
  },
  {
    key: "connected_servers",
    header: "Connected Servers",
    multiline: true,
    placeholder: "연결할 VM 이름을 줄바꿈으로 입력",
  },
  {
    key: "connected_ports",
    header: "Connected Ports",
    multiline: true,
    placeholder: "연결할 Port를 줄바꿈으로 입력",
  },
  {
    key: "connect_types",
    header: "Connected Types",
    multiline: true,
    placeholder: (row: KtCreateRow) =>
      isHttpsServiceType(row.servicetype)
        ? "HTTP 또는 HTTPS를 줄바꿈으로 입력"
        : "HTTPS Load Balancer에서만 사용",
    isDisabled: (row: KtCreateRow) => !isHttpsServiceType(row.servicetype),
  },
] as const;

export default function KtLoadBalancerCreateModal({ activeAccountId, open, onClose, onCreated }: Props) {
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
      title="LOAD BALANCER Create Resource"
      subtitle="KT LoadBalancer 엑셀 시트 메모 규칙을 반영해 LB 생성과 서버 연결을 처리합니다."
      previewTitle="LoadBalancer Preview"
      sheetName="LoadBalancer"
      columns={[...COLUMNS]}
      fromSheetRow={(row) => ({
        tier: toText(row.tier),
        name: toText(row.name),
        serviceip: toText(row.serviceip),
        serviceport: toText(row.serviceport),
        servicetype: normalizeServiceType(toText(row.servicetype)),
        loadbalanceroption: normalizeLoadBalancerOption(toText(row.loadbalanceroption)),
        healthchecktype: normalizeHealthCheckType(toText(row.healthchecktype)),
        healthcheckurl: toText(row.healthcheckurl),
        ciphergroupname: normalizeCipherGroup(toText(row.ciphergroupname)),
        tlsv1: normalizeTlsValue(toText(row.tlsv1)),
        tlsv11: normalizeTlsValue(toText(row.tlsv11)),
        tlsv12: normalizeTlsValue(toText(row.tlsv12)),
        connected_servers: normalizeMultiline(toText(row.connected_servers)),
        connected_ports: normalizeMultiline(toText(row.connected_ports)),
        connect_types: normalizeConnectTypes(toText(row.connect_types)),
      })}
      validateRow={validateRow}
      getWarnings={getWarnings}
      primaryAction={{
        label: "Load Balancer 생성",
        emptyMessage: "생성할 Load Balancer 데이터가 없습니다.",
        build: (row) => {
          if (!resolvedZoneLabel) {
            return {
              payloads: [],
              error: "활성 KT 계정 Zone 정보를 확인할 수 없습니다.",
            };
          }

          const createErrors = validateCreateFields(row);
          if (createErrors.length > 0) {
            return {
              payloads: [],
              error: createErrors[0],
            };
          }

          const normalizedServiceType = normalizeServiceType(row.servicetype);
          const normalizedHealthCheckType = normalizeHealthCheckType(row.healthchecktype);

          return {
            payloads: row.tier.trim() &&
                row.name.trim() &&
                row.serviceport.trim() &&
                normalizedServiceType &&
                row.loadbalanceroption.trim() &&
                normalizedHealthCheckType
              ? [{
                  zone: resolvedZoneLabel,
                  tier: row.tier.trim(),
                  name: row.name.trim(),
                  serviceip: normalizeOptional(row.serviceip),
                  serviceport: row.serviceport.trim(),
                  servicetype: normalizedServiceType,
                  loadbalanceroption: normalizeLoadBalancerOption(row.loadbalanceroption),
                  healthchecktype: normalizedHealthCheckType,
                  healthcheckurl: usesHttpHealthCheck(normalizedHealthCheckType)
                    ? normalizeOptional(row.healthcheckurl)
                    : null,
                  ciphergroupname: isHttpsServiceType(normalizedServiceType)
                    ? normalizeOptionalWith(row.ciphergroupname, normalizeCipherGroup)
                    : null,
                  tlsv1: isHttpsServiceType(normalizedServiceType)
                    ? normalizeOptionalWith(row.tlsv1, normalizeTlsValue)
                    : null,
                  tlsv11: isHttpsServiceType(normalizedServiceType)
                    ? normalizeOptionalWith(row.tlsv11, normalizeTlsValue)
                    : null,
                  tlsv12: isHttpsServiceType(normalizedServiceType)
                    ? normalizeOptionalWith(row.tlsv12, normalizeTlsValue)
                    : null,
                }]
              : [],
          };
        },
        run: createKtLoadBalancer,
      }}
      secondaryAction={{
        label: "Server 연결",
        emptyMessage: "연결할 Load Balancer 서버 정보가 없습니다.",
        build: (row) => {
          const attachmentErrors = validateAttachmentFields(row);
          if (attachmentErrors.length > 0) {
            return {
              payloads: [],
              error: attachmentErrors[0],
            };
          }

          const servers = splitItems(row.connected_servers);
          const ports = splitItems(row.connected_ports);
          if (servers.length === 0 || ports.length === 0) {
            return { payloads: [] };
          }

          const normalizedServiceType = normalizeServiceType(row.servicetype);
          const requiresConnectType = isHttpsServiceType(normalizedServiceType);
          const connectTypes = splitItems(row.connect_types).map((item) => normalizeConnectType(item));

          return {
            payloads: servers.map((server, index) => ({
              loadbalancername: row.name.trim(),
              server,
              port: ports[index],
              servicetype: normalizedServiceType,
              ...(requiresConnectType ? { type: connectTypes[index] } : {}),
            })),
          };
        },
        run: attachKtLoadBalancer,
        isDuplicateMessage: (message) => message.includes("이미 연결") || message.toLowerCase().includes("already"),
      }}
    />
  );
}
