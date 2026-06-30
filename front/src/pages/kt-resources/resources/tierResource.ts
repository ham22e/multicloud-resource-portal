import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtTierResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["data"]),
    pickArray(wrapped, ["tiers"]),
    pickArray(wrapped, ["networks"]),
    pickArray(wrapped, ["list"]),
    pickArray(payload, ["data"]),
    pickArray(payload, ["tiers"]),
    pickArray(payload, ["networks"]),
    pickArray(payload, ["list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    const detail = asRecord(rec.detail);
    const id = toText(rec.id ?? rec.networkId ?? rec.refId ?? rec.refName, `tier-${index + 1}`);
    return {
      id,
      name: toText(rec.refName ?? rec.name ?? rec.networkName),
      zoneid: toText(
        rec.portalZoneId ??
        detail.portalZoneId ??
        rec.zoneid ??
        rec.zoneId ??
        detail.zoneid ??
        detail.zoneId ??
        detail.zone ??
        rec.zone ??
        rec.zoneName,
      ),
      cidr: toText(detail.cidr ?? rec.cidr),
      vlan: toText(detail.vlan ?? detail.vlanId ?? rec.vlan ?? rec.vlanId ?? rec.vlanNo),
      gateway: toText(detail.gatewayIp ?? detail.gateway ?? rec.gatewayIp ?? rec.gateway),
      type: toText(
        rec.type ??
        rec.networkType ??
        rec.networktype ??
        rec.networkTypeName ??
        rec.refType ??
        rec.tierType ??
        detail.type ??
        detail.networkType ??
        detail.networktype ??
        detail.networkTypeName,
      ),
      status: toText(rec.status ?? rec.state ?? rec.lifecycleState ?? rec.networkStatus ?? rec.networkState),
    };
  });

  return {
    title: "Tier",
    rows,
    emptyMessage: "조회된 KT Tier 리소스가 없습니다.",
  };
}
