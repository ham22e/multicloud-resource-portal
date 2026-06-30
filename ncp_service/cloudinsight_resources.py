from typing import Dict, Optional
from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo

# 엔드포인트
VM_LIST_PATH = "/vserver/v2/getServerInstanceList"
MYSQL_LIST_PATH = "/vmysql/v2/getCloudMysqlInstanceList"
PG_LIST_PATH = "/vpostgresql/v2/getCloudPostgresqlInstanceList"
REDIS_LIST_PATH = "/vredis/v2/getCloudRedisInstanceList"


def _qs(**kwargs) -> str:
    parts = ["responseFormatType=json"]
    for k, v in kwargs.items():
        if v is not None and v != "":
            parts.append(f"{k}={v}")
    return "?" + "&".join(parts)


def _send_resource_request(auth_info: BaseAuthInfo, path: str) -> dict:
    api = APIManager(auth_info)
    return api.send_request("GET", path)


# ---------------- VM ----------------
def get_vm_map(auth_info: BaseAuthInfo, vpc_no: str, region_code: Optional[str] = "KR") -> Dict[str, str]:
    path = VM_LIST_PATH + _qs(vpcNo=vpc_no, regionCode=region_code)
    resp = _send_resource_request(auth_info, path)

    mapping = {}
    wrapper = resp.get("getServerInstanceListResponse", {})
    server_list = wrapper.get("serverInstanceList", [])

    if isinstance(server_list, dict): server_list = [server_list]

    for server in server_list:
        no = server.get("serverInstanceNo")
        name = server.get("serverName")
        if no:
            mapping[str(no)] = name or str(no)
    return mapping


# ---------------- MySQL ----------------
def get_mysql_map(auth_info: BaseAuthInfo, vpc_no: str, region_code: Optional[str] = "KR") -> Dict[str, str]:
    path = MYSQL_LIST_PATH + _qs(vpcNo=vpc_no, regionCode=region_code)
    resp = _send_resource_request(auth_info, path)

    mapping = {}
    wrapper = resp.get("getCloudMysqlInstanceListResponse", {})
    db_list = wrapper.get("cloudMysqlInstanceList", [])

    for db in db_list:
        svc_name = db.get("cloudMysqlServiceName", "Unknown")
        for server in db.get("cloudMysqlServerInstanceList", []):
            role = server.get("cloudMysqlServerRole", {}).get("code", "")
            # Master(M) or StandAlone(A)
            if str(role).upper() in ["M", "A"]:
                no = server.get("cloudMysqlServerInstanceNo")
                name = server.get("cloudMysqlServerName")
                if no:
                    mapping[str(no)] = name or str(no)
    return mapping


# ---------------- PostgreSQL ----------------
def get_pg_map(auth_info: BaseAuthInfo, vpc_no: str, region_code: Optional[str] = "KR") -> Dict[str, str]:
    path = PG_LIST_PATH + _qs(vpcNo=vpc_no, regionCode=region_code)
    resp = _send_resource_request(auth_info, path)

    mapping = {}
    wrapper = resp.get("getCloudPostgresqlInstanceListResponse", {})
    db_list = wrapper.get("cloudPostgresqlInstanceList", [])

    for db in db_list:
        svc_name = db.get("cloudPostgresqlServiceName", "Unknown")
        for server in db.get("cloudPostgresqlServerInstanceList", []):
            role = server.get("cloudPostgresqlServerRole", {}).get("code", "")
            # Master(M), StandAlone(A)
            if str(role).upper() in ["M", "A"]:
                no = server.get("cloudPostgresqlServerInstanceNo")
                name = server.get("cloudPostgresqlServerName")
                if no:
                    mapping[str(no)] = name or str(no)
    return mapping


# ---------------- Redis ----------------
def get_redis_map(auth_info: BaseAuthInfo, vpc_no: str, region_code: Optional[str] = "KR") -> Dict[str, str]:
    path = REDIS_LIST_PATH + _qs(vpcNo=vpc_no, regionCode=region_code)
    resp = _send_resource_request(auth_info, path)

    mapping = {}
    wrapper = resp.get("getCloudRedisInstanceListResponse", {})
    db_list = wrapper.get("cloudRedisInstanceList", [])

    for db in db_list:
        svc_name = db.get("cloudRedisServiceName", "Unknown")
        for server in db.get("cloudRedisServerInstanceList", []):
            role = server.get("cloudRedisServerRole", {}).get("code", "")
            # Master(M) or StandAlone(A)
            if str(role).upper() in ["M", "A"]:
                no = server.get("cloudRedisServerInstanceNo")
                name = server.get("cloudRedisServerName")
                if no:
                    mapping[str(no)] = name or str(no)
    return mapping