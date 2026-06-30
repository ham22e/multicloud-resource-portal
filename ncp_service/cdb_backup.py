from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger

ENDPOINTS = {
    "mysql":       "/vmysql/v2/getCloudMysqlBackupList",
    "postgresql":  "/vpostgresql/v2/getCloudPostgresqlBackupList",
    "redis":       "/vredis/v2/getCloudRedisBackupList",
}

# ---------------------------------------------------------
# [Internal] API 호출
# ---------------------------------------------------------
def _call_backup_api(api: APIManager, path: str, region_code: str):
    try:
        return api.send_request("GET",
                                f"{path}?responseFormatType=json&regionCode={region_code}")
    except Exception as e:
        logger.error(f"API 호출 실패 ({path}): {e}")
        return {}


def _normalize_mysql(json_obj):
    r = json_obj.get("getCloudMysqlBackupListResponse", {})
    items = r.get("cloudMysqlBackupList", []) or []
    out = []

    for it in items:
        out.append({
            "dbType": "MySQL",
            "serviceName": it.get("cloudMysqlServiceName"),
            "backupFileRetentionPeriod": it.get("backupFileRetentionPeriod"),
            "backupTime": it.get("backupTime"),
            "lastBackupDate": it.get("lastBackupDate"),
        })

    return out

def _normalize_postgresql(json_obj):
    r = json_obj.get("getCloudPostgresqlBackupListResponse", {})
    items = r.get("cloudPostgresqlBackupList", []) or []
    out = []

    for it in items:
        out.append({
            "dbType": "PostgreSQL",
            "serviceName": it.get("cloudPostgresqlServiceName"),
            "backupFileRetentionPeriod": it.get("backupRetention"),
            "backupTime": it.get("backupTime"),
            "lastBackupDate": it.get("lastBackupDate"),
        })

    return out

def _normalize_redis(json_obj):
    r = json_obj.get("getCloudRedisBackupListResponse", {})
    items = r.get("cloudRedisBackupList", []) or []
    out = []

    for it in items:
        out.append({
            "dbType": "Redis",
            "serviceName": it.get("cloudRedisServiceName"),
            "backupFileRetentionPeriod": it.get("backupFileRetentionPeriod"),
            "backupTime": it.get("backupTime"),
            "lastBackupDate": it.get("lastBackupDate"),
        })

    return out

# ---------------------------------------------------------
# CDB 통합 백업 목록 조회
# ---------------------------------------------------------
def get_cdb_backups(auth_info: BaseAuthInfo, region_code="KR"):
    api = APIManager(auth_info)
    all_rows = []

    # MySQL
    mysql_json = _call_backup_api(api, ENDPOINTS["mysql"], region_code)
    all_rows.extend(_normalize_mysql(mysql_json))

    # PostgreSQL
    pg_json = _call_backup_api(api, ENDPOINTS["postgresql"], region_code)
    all_rows.extend(_normalize_postgresql(pg_json))

    # Redis
    redis_json = _call_backup_api(api, ENDPOINTS["redis"], region_code)
    all_rows.extend(_normalize_redis(redis_json))

    logger.info(f"[전체 Cloud DB 백업 조회 완료]: {len(all_rows)}건")
    return all_rows
