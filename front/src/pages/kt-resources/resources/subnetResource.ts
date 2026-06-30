import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtSubnetResource(payload: unknown): KtResourceBundle {
  const list = pickArray(payload, ["data"]);
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    const detail = asRecord(rec.detail);
    const id = toText(rec.id ?? rec.networkId ?? rec.refId ?? rec.refName, `subnet-${index + 1}`);
    return {
      id,
      status: toText(rec.status ?? rec.state),
      name: toText(rec.refName ?? rec.name),
      cidr: toText(detail.cidr ?? rec.cidr),
      startIp: toText(detail.startIp ?? rec.startIp),
      endIp: toText(detail.endIp ?? rec.endIp),
      gateway: toText(detail.gatewayIp ?? rec.gatewayIp),
      lbRange: `${toText(detail.lbStartIp ?? rec.lbStartIp, "-")} ~ ${toText(detail.lbEndIp ?? rec.lbEndIp, "-")}`,
    };
  });

  return {
    title: "Subnet",
    rows,
    emptyMessage: "조회된 KT Subnet 리소스가 없습니다.",
  };
}
