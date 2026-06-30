import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

export function getKtMonitoringResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["items", "data", "list"]),
    pickArray(payload, ["items", "data", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    const id = toText(rec.vmName ?? rec.serverName, `metric-${index + 1}`);
    return {
      id,
      zone: toText(rec.zoneName ?? rec.zone),
      server: toText(rec.vmName ?? rec.serverName),
      cpuMax: toText(rec.cpuMax),
      memoryMax: toText(rec.memoryMax),
      cpuMaxTime: toText(rec.cpuMaxTime),
      memoryMaxTime: toText(rec.memoryMaxTime),
    };
  });

  return {
    title: "Monitoring",
    rows,
    emptyMessage: "조회된 KT Monitoring 데이터가 없습니다.",
  };
}
