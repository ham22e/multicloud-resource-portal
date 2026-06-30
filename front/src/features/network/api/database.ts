import { apiFetch } from "../../../shared/api/client";
import type { CdbProvider, NcpCdbBackup, NcpCdbCache, NcpCdbMysql, NcpCdbPostgres } from "../types";
import {
  ensureCreateSuccess,
  normalizeBoolLike,
  normalizeRegionCode,
  normalizeRegionPayload,
  pick,
  toStr,
  unwrapApiPayload,
} from "./_shared";
import type { NcpListEnvelope } from "./_shared";

export async function listNcpCdbMysql(regionCode: string, vpcNo: string): Promise<NcpCdbMysql[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);

  const payload = unwrapApiPayload<NcpListEnvelope<NcpCdbMysql>>(
    await apiFetch<unknown>(`/ncp/api/db/mysql/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getCloudMysqlInstanceListResponse");
  const items = pick<unknown[]>(raw, "cloudMysqlInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => ({
      cloudMysqlInstanceNo: String((item as Record<string, unknown>).cloudMysqlInstanceNo ?? ""),
      cloudMysqlServiceName: String((item as Record<string, unknown>).cloudMysqlServiceName ?? ""),
      cloudMysqlInstanceStatusName: String((item as Record<string, unknown>).cloudMysqlInstanceStatusName ?? ""),
      cloudMysqlInstanceStatus: (item as Record<string, unknown>).cloudMysqlInstanceStatus as NcpCdbMysql["cloudMysqlInstanceStatus"],
      vpcName: toStr((item as Record<string, unknown>).vpcName),
      regionCode: String((item as Record<string, unknown>).regionCode ?? ""),
      isHa: normalizeBoolLike((item as Record<string, unknown>).isHa),
      isMultiZone: normalizeBoolLike((item as Record<string, unknown>).isMultiZone),
      generationCode: String((item as Record<string, unknown>).generationCode ?? ""),
      accessControlGroupNameList: (item as Record<string, unknown>).accessControlGroupNameList as
        | Array<string>
        | undefined,
      accessControlGroupNoList: (item as Record<string, unknown>).accessControlGroupNoList as
        | Array<string>
        | undefined,
      cloudMysqlConfigList: ((item as Record<string, unknown>).cloudMysqlConfigList as
        | NcpCdbMysql["cloudMysqlConfigList"]
        | undefined) ?? [],
      configGroupName: String((item as Record<string, unknown>).configGroupName ?? ""),
      cloudMysqlServerInstanceList: ((item as Record<string, unknown>).cloudMysqlServerInstanceList as
        | NcpCdbMysql["cloudMysqlServerInstanceList"]
        | undefined) ?? [],
    }))
    .filter((item) => item.cloudMysqlInstanceNo && item.cloudMysqlServiceName);
}

export async function listNcpCdbPostgres(regionCode: string, vpcNo: string): Promise<NcpCdbPostgres[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);

  const payload = unwrapApiPayload<NcpListEnvelope<NcpCdbPostgres>>(
    await apiFetch<unknown>(`/ncp/api/db/postgres/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getCloudPostgresqlInstanceListResponse");
  const items = pick<unknown[]>(raw, "cloudPostgresqlInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => ({
      cloudPostgresqlInstanceNo: String((item as Record<string, unknown>).cloudPostgresqlInstanceNo ?? ""),
      cloudPostgresqlServiceName: String((item as Record<string, unknown>).cloudPostgresqlServiceName ?? ""),
      cloudPostgresqlInstanceStatusName: String(
        (item as Record<string, unknown>).cloudPostgresqlInstanceStatusName ?? "",
      ),
      cloudPostgresqlInstanceStatus: (item as Record<string, unknown>).cloudPostgresqlInstanceStatus as
        NcpCdbPostgres["cloudPostgresqlInstanceStatus"],
      vpcName: toStr((item as Record<string, unknown>).vpcName),
      regionCode: String((item as Record<string, unknown>).regionCode ?? ""),
      isHa: normalizeBoolLike((item as Record<string, unknown>).isHa),
      isMultiZone: normalizeBoolLike((item as Record<string, unknown>).isMultiZone),
      accessControlGroupNameList: (item as Record<string, unknown>).accessControlGroupNameList as
        | Array<string>
        | undefined,
      accessControlGroupNoList: (item as Record<string, unknown>).accessControlGroupNoList as
        | Array<string>
        | undefined,
      cloudPostgresqlConfigList: ((item as Record<string, unknown>).cloudPostgresqlConfigList as
        | NcpCdbPostgres["cloudPostgresqlConfigList"]
        | undefined) ?? [],
      cloudPostgresqlServerInstanceList: ((item as Record<string, unknown>).cloudPostgresqlServerInstanceList as
        | NcpCdbPostgres["cloudPostgresqlServerInstanceList"]
        | undefined) ?? [],
    }))
    .filter((item) => item.cloudPostgresqlInstanceNo && item.cloudPostgresqlServiceName);
}

export async function listNcpCdbCache(regionCode: string, vpcNo: string): Promise<NcpCdbCache[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));
  const safeVpc = encodeURIComponent(vpcNo);

  const payload = unwrapApiPayload<NcpListEnvelope<NcpCdbCache>>(
    await apiFetch<unknown>(`/ncp/api/db/cache/list?regionCode=${safeRegion}&vpcNo=${safeVpc}`),
  );

  const raw = pick<Record<string, unknown>>(payload, "getCloudCacheInstanceListResponse");
  const items = pick<unknown[]>(raw, "cloudCacheInstanceList");

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => ({
      cloudCacheInstanceNo: String((item as Record<string, unknown>).cloudCacheInstanceNo ?? ""),
      cloudCacheServiceName: String((item as Record<string, unknown>).cloudCacheServiceName ?? ""),
      cloudCacheInstanceStatusName: String((item as Record<string, unknown>).cloudCacheInstanceStatusName ?? ""),
      cloudCacheInstanceStatus: ((item as Record<string, unknown>).cloudCacheInstanceStatus ?? "") as
        NcpCdbCache["cloudCacheInstanceStatus"],
      vpcName: toStr((item as Record<string, unknown>).vpcName),
      regionCode: String((item as Record<string, unknown>).regionCode ?? ""),
      isHa: normalizeBoolLike((item as Record<string, unknown>).isHa),
      isMultiZone: normalizeBoolLike((item as Record<string, unknown>).isMultiZone),
      generationCode: String((item as Record<string, unknown>).generationCode ?? ""),
      configGroupName: String((item as Record<string, unknown>).configGroupName ?? ""),
      role: (item as Record<string, unknown>).role as NcpCdbCache["role"] | undefined,
      accessControlGroupNameList: (item as Record<string, unknown>).accessControlGroupNameList as
        | Array<string>
        | undefined,
      accessControlGroupNoList: (item as Record<string, unknown>).accessControlGroupNoList as
        | Array<string>
        | undefined,
      cloudCacheServerInstanceList: ((item as Record<string, unknown>).cloudCacheServerInstanceList as
        | NcpCdbCache["cloudCacheServerInstanceList"]
        | undefined) ?? [],
    }))
    .filter((item) => item.cloudCacheInstanceNo && item.cloudCacheServiceName);
}

export async function listNcpCdbBackup(regionCode: string, _vpcNo: string): Promise<NcpCdbBackup[]> {
  const safeRegion = encodeURIComponent(normalizeRegionCode(regionCode));

  const payload = unwrapApiPayload<unknown>(
    await apiFetch<unknown>(`/ncp/api/db/backup/list?regionCode=${safeRegion}`),
  );

  const rawRows = Array.isArray(payload) ? payload : [];

  return rawRows
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => {
      const record = item as Record<string, unknown>;
      return {
        dbType: String(record.dbType ?? ""),
        serviceName: String(record.serviceName ?? ""),
        backupFileRetentionPeriod: String(record.backupFileRetentionPeriod ?? ""),
        backupTime: String(record.backupTime ?? ""),
        lastBackupDate: String(record.lastBackupDate ?? ""),
      };
    })
    .filter((item) => item.serviceName);
}

export function listNcpDatabase(regionCode: string, vpcNo: string, provider: CdbProvider) {
  if (provider === "mysql") return listNcpCdbMysql(regionCode, vpcNo);
  if (provider === "postgres") return listNcpCdbPostgres(regionCode, vpcNo);
  if (provider === "backup") return listNcpCdbBackup(regionCode, vpcNo);
  return listNcpCdbCache(regionCode, vpcNo);
}

export async function createNcpMysql(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/db/mysql/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createMysql");
}

export async function createNcpPostgres(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/db/postgres/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createPostgres");
}

export async function createNcpCache(payload: Record<string, unknown>) {
  const response = await apiFetch(`/ncp/api/db/cache/create`, {
    method: "POST",
    body: JSON.stringify(normalizeRegionPayload(payload)),
  });
  return ensureCreateSuccess(response, "createCache");
}
