import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

function joinTextList(value: unknown): string {
  const list = asArray(value)
    .map((item) => toText(item, "").trim())
    .filter(Boolean);

  return list.length > 0 ? list.join(", ") : "-";
}

export function getKtLoadBalancerResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["data", "items", "list"]),
    pickArray(root, ["data", "items", "list"]),
    pickArray(asRecord(root.listloadbalancersresponse), ["loadbalancer"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    return {
      id: toText(rec.loadbalancerId ?? rec.loadbalancerid ?? rec.id, `lb-${index + 1}`),
      name: toText(rec.loadbalancerName ?? rec.name),
      state: toText(rec.state ?? rec.status),
      zonename: toText(rec.zoneName ?? rec.zonename),
      loadbalanceroption: toText(rec.loadbalancerOption ?? rec.loadbalanceroption ?? rec.option),
      servicetype: toText(rec.serviceType ?? rec.servicetype ?? rec.type),
      serviceip: toText(rec.serviceIp ?? rec.serviceip ?? rec.ipaddress),
      serviceport: toText(rec.servicePort ?? rec.serviceport ?? rec.publicport),
      connected_servers: joinTextList(rec.connected_servers ?? rec.connectedServers),
      public_ports: joinTextList(rec.public_ports ?? rec.publicPorts),
    };
  });

  return {
    title: "Load Balancer",
    rows,
    emptyMessage: "조회된 KT Load Balancer 리소스가 없습니다.",
  };
}
