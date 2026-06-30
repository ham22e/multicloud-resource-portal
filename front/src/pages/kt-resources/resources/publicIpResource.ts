import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtPublicIpResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["data", "items", "publicIps", "list"]),
    pickArray(payload, ["data", "items", "publicIps", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).flatMap((item, index) => {
    const rec = asRecord(item);
    const baseId = toText(rec.id ?? rec.publicIpId, `ip-${index + 1}`);
    const ip = toText(rec.publicIp ?? rec.ip ?? rec.address);
    const zoneid = toText(rec.portalZoneId ?? rec.zoneid ?? rec.zoneId ?? rec.zoneName);
    const type = toText(rec.type);
    const status = toText(rec.status ?? rec.state);
    const portForwardings = asArray(rec.portForwardings);
    const staticNats = asArray(rec.staticNats);

    if (portForwardings.length > 0) {
      return portForwardings.map((forwarding, forwardingIndex) => {
        const detail = asRecord(forwarding);
        return {
          id: `${baseId}-${forwardingIndex + 1}`,
          ip,
          zoneid,
          type,
          vmName: toText(detail.vmName ?? rec.vmName),
          privateendport: toText(detail.startPrivatePort ?? detail.privateendport ?? detail.privatePort),
          publicport: toText(detail.startPublicPort ?? detail.publicport ?? detail.publicPort),
          protocol: toText(detail.protocol),
          status,
        };
      });
    }

    if (type === "STATICNAT" || staticNats.length === 0) {
      return [
        {
          id: baseId,
          ip,
          zoneid,
          type,
          vmName: toText(rec.vmName),
          privateendport: "-",
          publicport: "-",
          protocol: "-",
          status,
        },
      ];
    }

    const firstStaticNat = asRecord(staticNats[0]);
    return [
      {
        id: baseId,
        ip,
        zoneid,
        type,
        vmName: toText(rec.vmName ?? firstStaticNat.vmName),
        privateendport: toText(
          firstStaticNat.startPrivatePort ?? firstStaticNat.privateendport ?? firstStaticNat.privatePort,
        ),
        publicport: toText(firstStaticNat.startPublicPort ?? firstStaticNat.publicport ?? firstStaticNat.publicPort),
        protocol: toText(firstStaticNat.protocol),
        status,
      },
    ];
  });

  return {
    title: "IP",
    rows,
    emptyMessage: "조회된 KT IP 리소스가 없습니다.",
  };
}
