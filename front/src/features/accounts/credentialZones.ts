import type { ConnectAccountPayload } from "./accountStorage";
import type { NcpZoneCode, KtcZoneCode } from "./types";

export type NcpCredentialZoneCode = NonNullable<NcpZoneCode>;
export type KtcCredentialZoneCode = NonNullable<KtcZoneCode>;
export type CredentialZoneCode = NcpCredentialZoneCode | KtcCredentialZoneCode;

export type CredentialZoneItem = {
  value: CredentialZoneCode;
  label: string;
};

type CloudProvider = Extract<ConnectAccountPayload["provider"], "naver" | "kt">;

export const CREDENTIAL_ZONES: Record<CloudProvider, CredentialZoneItem[]> = {
  naver: [
    { value: "gov", label: "공공" },
    { value: "pub", label: "민간" },
  ],
  kt: [
    { value: "gd1", label: "DX-G" },
    { value: "d1", label: "DX-M1" },
    { value: "d2", label: "DX-Central" },
    { value: "d3", label: "DX-DCN-CJ" },
    { value: "gd4", label: "DX-G-YS" },
  ],
};

export function getDefaultCredentialZone(provider: CloudProvider): CredentialZoneCode {
  return CREDENTIAL_ZONES[provider]?.[0]?.value ?? "gov";
}
