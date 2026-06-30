import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtFirewallResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["firewalls", "data", "items", "list"]),
    pickArray(payload, ["firewalls", "data", "items", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    return {
      id: toText(rec.no ?? rec.id, `fw-${index + 1}`),
      no: toText(rec.no ?? index + 1),
      action: toText(rec.action),
      source_network: toText(rec.source_network),
      source_cidr: toText(rec.source_cidr),
      protocol: toText(rec.protocol),
      destination_network: toText(rec.destination_network),
      destination_cidr: toText(rec.destination_cidr),
      destination_port: toText(rec.destination_port),
      status: toText(rec.status),
      comments: toText(rec.comments),
    };
  });

  return {
    title: "방화벽",
    rows,
    emptyMessage: "조회된 KT 방화벽 리소스가 없습니다.",
  };
}
