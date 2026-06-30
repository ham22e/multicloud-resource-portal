import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

function toBootableLabel(value: unknown): string {
  if (value === true) return "기본";
  if (value === false) return "추가";
  const text = String(value ?? "").trim().toLowerCase();
  if (text === "true" || text === "1" || text === "y" || text === "yes") return "기본";
  if (text === "false" || text === "0" || text === "n" || text === "no") return "추가";
  return "-";
}

function toVolumeStatusLabel(value: unknown): string {
  const text = String(value ?? "").trim().toLowerCase();
  if (text === "in-use") return "연결";
  if (text === "reserved") return "정지";
  if (text === "available") return "해제";
  return String(value ?? "-").trim() || "-";
}

export function getKtVolumeResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["volumes", "data", "items", "list"]),
    pickArray(payload, ["volumes", "data", "items", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    const attachment = asArray(rec.attachments)[0];
    const attachmentRec = asRecord(attachment);
    const id = toText(rec.id ?? rec.volumeId, `volume-${index + 1}`);
    const rawName = toText(rec.name ?? rec.display_name, "");
    const serverName = toText(attachmentRec.server_name ?? attachmentRec.server_id);
    const device = toText(attachmentRec.device);
    return {
      id,
      no: toText(index + 1),
      name: rawName && rawName !== "-" ? rawName : id,
      status: toVolumeStatusLabel(rec.status),
      zone: toText(rec.availability_zone),
      size: toText(rec.size),
      type: toText(rec.volume_type),
      bootable: toBootableLabel(rec.bootable),
      serverName,
      device,
    };
  });

  return {
    title: "Volume",
    rows,
    emptyMessage: "조회된 KT Volume 리소스가 없습니다.",
  };
}
