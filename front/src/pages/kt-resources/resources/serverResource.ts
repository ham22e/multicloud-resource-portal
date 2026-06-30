import type { KtResourceBundle } from "../types";
import { asArray, asRecord, pickArray, toText } from "../resourceMapperUtils";

function formatFlavor(rec: Record<string, unknown>): string {
  const flavor = asRecord(rec.flavor);
  const vcpusRaw = flavor.vcpus;
  const ramRaw = flavor.ram;
  const vcpus = typeof vcpusRaw === "number" ? vcpusRaw : Number(vcpusRaw);
  const ramMb = typeof ramRaw === "number" ? ramRaw : Number(ramRaw);

  if (Number.isFinite(vcpus) && Number.isFinite(ramMb)) {
    return `${vcpus}vcore / ${Math.round(ramMb / 1024)}GB`;
  }

  return toText(flavor.id ?? rec.flavorRef);
}

export function getKtServerResource(payload: unknown): KtResourceBundle {
  const root = asRecord(payload);
  const wrapped = asRecord(root.data);
  const candidates = [
    pickArray(wrapped, ["servers", "data", "items", "list"]),
    pickArray(payload, ["servers", "data", "items", "list"]),
  ];
  const list = candidates.find((candidate) => candidate.length > 0) ?? [];
  const rows = asArray(list).map((item, index) => {
    const rec = asRecord(item);
    const addresses = asRecord(rec.addresses);
    const addressKeys = Object.keys(addresses);
    const ipList = Object.values(addresses).flatMap((network) =>
      Array.isArray(network)
        ? network
          .map((item) => asRecord(item).addr)
          .filter((addr): addr is string => typeof addr === "string" && addr.trim().length > 0)
        : [],
    );

    const id = toText(rec.id ?? rec.serverId, `server-${index + 1}`);
    return {
      id,
      name: toText(rec.name ?? rec.serverName),
      ip: toText(ipList[0] ?? rec.privateIp),
      secondaryIp: toText(ipList.length > 1 ? ipList.slice(1).join(", ") : "-"),
      zone: toText(
        rec["OS-EXT-AZ:availability_zone"] ??
        rec["OS-EXT-AZ:availabilityZone"] ??
        rec.availability_zone ??
        rec.availabilityZone ??
        rec.zoneName ??
        rec.zone,
      ),
      flavor: formatFlavor(rec),
      tier: toText(addressKeys.length > 0 ? addressKeys.join(", ") : "-"),
      status: toText(rec.status ?? rec.vmState ?? rec.powerState),
    };
  });

  return {
    title: "Server",
    rows,
    emptyMessage: "조회된 KT Server 리소스가 없습니다.",
  };
}
