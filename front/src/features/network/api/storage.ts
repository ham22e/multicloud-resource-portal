import { apiFetch } from "../../../shared/api/client";
import type { NcpNas, NcpObjectStorageBucket, NcpStorage } from "../types";
import {
  asStorageLabel,
  ensureCreateSuccess,
  normalizeRegionCode,
  normalizeRegionPayload,
  normalizeStorageBooleanText,
  pick,
  unwrapApiPayload,
} from "./_shared";
import type { NcpListEnvelope } from "./_shared";

export async function listNcpStorages(regionCode: string): Promise<NcpStorage[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const payload = unwrapApiPayload<NcpListEnvelope<NcpStorage>>(
    await apiFetch<unknown>(`/ncp/api/server/storage/list?regionCode=${safeRegion}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getBlockStorageInstanceListResponse");
  const items = pick<unknown[]>(raw, "blockStorageInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((storage) => {
      const record = storage as Record<string, unknown>;
      const volumeType = (record.blockStorageVolumeType as Record<string, unknown>) || {};
      const hypervisor = (record.hypervisorType as Record<string, unknown>) || {};
      const status = (record.blockStorageInstanceStatus as Record<string, unknown>) || {};

      return {
        blockStorageInstanceNo: String(record.blockStorageInstanceNo ?? ""),
        blockStorageName: String(record.blockStorageName ?? ""),
        blockStorageVolumeType: {
          code: String((volumeType.code as string | number | undefined) ?? ""),
          codeName: String((volumeType.codeName as string | undefined) ?? ""),
        },
        blockStorageVolumeTypeCode: String((record.blockStorageVolumeTypeCode as string | undefined) ?? ""),
        blockStorageSize: asStorageLabel(record.blockStorageSize),
        maxIopsThroughput: String(record.maxIopsThroughput ?? "-"),
        isEncryptedVolume: normalizeStorageBooleanText(record.isEncryptedVolume),
        zoneCode: String((record.zoneCode as string | undefined) ?? ""),
        blockStorageInstanceStatusName: String(
          record.blockStorageInstanceStatusName ?? status.codeName ?? status.code ?? "",
        ),
        blockStorageInstanceStatus: record.blockStorageInstanceStatus as NcpStorage["blockStorageInstanceStatus"],
        serverInstanceName: String(record.serverInstanceName ?? "-"),
        hypervisorType: { codeName: String(hypervisor.codeName ?? "") },
      };
    })
    .filter((item) => Boolean(item.blockStorageInstanceNo || item.blockStorageName));
}

export async function listNcpNas(regionCode: string): Promise<NcpNas[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const payload = unwrapApiPayload<NcpListEnvelope<NcpNas>>(
    await apiFetch<unknown>(`/ncp/api/server/nas/list?regionCode=${safeRegion}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getNasVolumeInstanceListResponse");
  const items = pick<unknown[]>(raw, "nasVolumeInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((storage) => {
      const record = storage as Record<string, unknown>;
      const protocol = (record.volumeAllotmentProtocolType as Record<string, unknown>) || {};
      const status = (record.nasVolumeInstanceStatus as Record<string, unknown>) || {};

      return {
        nasVolumeInstanceNo: String(record.nasVolumeInstanceNo ?? ""),
        volumeName: String(record.volumeName ?? ""),
        volumeSize: asStorageLabel(record.volumeSize),
        volumeAllotmentProtocolType: {
          code: String((protocol.code as string | undefined) ?? ""),
          codeName: String((protocol.codeName as string | undefined) ?? ""),
        },
        volumeAllotmentProtocolTypeCode: String(record.volumeAllotmentProtocolTypeCode ?? ""),
        volumeAllotmentProtocolTypeName: String(protocol.codeName ?? ""),
        isEncryptedVolume: normalizeStorageBooleanText(record.isEncryptedVolume),
        isReturnProtection: normalizeStorageBooleanText(record.isReturnProtection),
        zoneCode: String((record.zoneCode as string | undefined) ?? ""),
        nasVolumeInstanceStatusName: String(record.nasVolumeInstanceStatusName ?? status.codeName ?? status.code ?? ""),
        nasVolumeInstanceStatus: record.nasVolumeInstanceStatus as NcpNas["nasVolumeInstanceStatus"],
      };
    })
    .filter((item) => Boolean(item.nasVolumeInstanceNo || item.volumeName));
}

export async function listNcpObjectStorageBuckets(): Promise<NcpObjectStorageBucket[]> {
  const payload = unwrapApiPayload<Record<string, unknown>>(
    await apiFetch<unknown>(`/ncp/api/server/object/list`),
  );

  const raw = pick<unknown[]>(payload, "buckets");
  return raw
    .filter((bucket) => typeof bucket === "string" || typeof bucket === "number" || typeof bucket === "object")
    .map((bucket) => {
      if (typeof bucket === "string" || typeof bucket === "number") {
        return { bucketName: String(bucket) };
      }
      const record = bucket as Record<string, unknown>;
      return {
        bucketName: String(record.bucketName ?? record.name ?? record.bucket ?? record.bucket_name ?? ""),
      };
    })
    .filter((bucket) => Boolean(bucket.bucketName.trim()));
}

export async function createNcpStorage(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/server/storage/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createStorage");
}

export async function attachNcpStorage(payload: {
  regionCode: string;
  blockStorageName: string;
  serverName: string;
}) {
  const response = await apiFetch(`/ncp/api/server/storage/attach`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "attachStorage");
}

export async function createNcpNas(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/server/nas/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createNas");
}

export async function addNcpNasAccessControl(payload: {
  regionCode: string;
  nasVolumeInstanceNo: string;
  accessControlRules: Array<{ serverInstanceNo: string; writeAccess: boolean }>;
}) {
  const response = await apiFetch(`/ncp/api/server/nas/add-access-control`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "addNasAccessControl");
}

export async function createNcpObjectStorage(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/server/object/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createObjectStorage");
}
