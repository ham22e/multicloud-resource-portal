import type { KtResourceBundle, KtRow } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtTargetGroupResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const lbList = pickArray(root.listloadbalancersresponse, ["loadbalancer"]);
  const rows: KtRow[] = [];

  asArray(lbList).forEach((lbItem, lbIndex) => {
    const lb = asRecord(lbItem);
    const lbName = toText(lb.name, `lb-${lbIndex + 1}`);
    const lbId = toText(lb.loadbalancerid ?? lb.id, `lb-${lbIndex + 1}`);
    const servers = asArray(lb.connected_servers);
    const ports = asArray(lb.public_ports);

    if (servers.length === 0) {
      rows.push({
        id: `${lbId}-none`,
        loadBalancer: lbName,
        targetServer: "-",
        port: "-",
      });
      return;
    }

    servers.forEach((server, index) => {
      rows.push({
        id: `${lbId}-${index + 1}`,
        loadBalancer: lbName,
        targetServer: toText(server),
        port: toText(ports[index], "-"),
      });
    });
  });

  return {
    title: "Target Group",
    rows,
    emptyMessage: "조회된 KT Target Group 리소스가 없습니다.",
  };
}
