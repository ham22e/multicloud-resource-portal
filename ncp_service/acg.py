from collections import defaultdict
import concurrent.futures
import copy
from flask import copy_current_request_context
from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_acg_id_map
from common.logger import logger

from ncp_service.mysql import get_mysql
from ncp_service.postgresql import get_postgres
from ncp_service.redis import get_cache
from ncp_service.nks import get_nks_list

# ---------------------------------------------------------
# [Helper] ACG Binding Map 생성 (연결된 리소스 확인)
# ---------------------------------------------------------
def _build_acg_binding_map(auth_info: BaseAuthInfo, vpc_no: str, region_code: str = "KR"):
    bindings = defaultdict(list)
    seen = set()

    @copy_current_request_context
    def fetch_mysql(auth):
        res = []
        try:
            mysql_resp = get_mysql(auth, vpc_no, region_code)
            if mysql_resp and "getCloudMysqlInstanceListResponse" in mysql_resp:
                mysql_list = mysql_resp["getCloudMysqlInstanceListResponse"].get("cloudMysqlInstanceList", [])
                for inst in mysql_list:
                    svc_name = inst.get("cloudMysqlServiceName", "-")
                    for acg_name in inst.get("accessControlGroupNameList", []):
                        res.append((acg_name, {"type": "CDB(MySQL)", "name": svc_name}))
        except Exception as e:
            logger.warning(f"[ACG] MySQL ACG 매핑 중 오류: {e}")
        return res

    @copy_current_request_context
    def fetch_pg(auth):
        res = []
        try:
            pg_resp = get_postgres(auth, vpc_no, region_code)
            if pg_resp and "getCloudPostgresqlInstanceListResponse" in pg_resp:
                pg_list = pg_resp["getCloudPostgresqlInstanceListResponse"].get("cloudPostgresqlInstanceList", [])
                for inst in pg_list:
                    svc_name = inst.get("cloudPostgresqlServiceName", "-")
                    for acg_name in inst.get("accessControlGroupNameList", []):
                        res.append((acg_name, {"type": "CDB(PostgreSQL)", "name": svc_name}))
        except Exception as e:
            logger.warning(f"[ACG] PostgreSQL ACG 매핑 중 오류: {e}")
        return res

    @copy_current_request_context
    def fetch_redis(auth):
        res = []
        try:
            redis_resp = get_cache(auth, vpc_no, region_code)
            if redis_resp and "getCloudCacheInstanceListResponse" in redis_resp:
                redis_list = redis_resp["getCloudCacheInstanceListResponse"].get("cloudCacheInstanceList", [])
                for inst in redis_list:
                    svc_name = inst.get("cloudCacheServiceName", "-")
                    for acg_name in inst.get("accessControlGroupNameList", []):
                        res.append((acg_name, {"type": "CDB(Cache)", "name": svc_name}))
        except Exception as e:
            logger.warning(f"[ACG] Cache ACG 매핑 중 오류: {e}")
        return res

    @copy_current_request_context
    def fetch_nks(auth):
        res = []
        try:
            nks_resp = get_nks_list(auth)
            clusters = nks_resp.get("clusters", [])
            for cl in clusters:
                if str(cl.get("vpcNo")) != str(vpc_no): continue
                acg_name = cl.get("acgName")
                cluster_name = cl.get("name") or "-"

                if not acg_name: continue
                res.append((acg_name, {"type": "NKS", "name": cluster_name}))
        except Exception as e:
            logger.warning(f"[ACG] NKS ACG 매핑 중 오류: {e}")
        return res

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        futures = [
            executor.submit(fetch_mysql, copy.deepcopy(auth_info)),
            executor.submit(fetch_pg, copy.deepcopy(auth_info)),
            executor.submit(fetch_redis, copy.deepcopy(auth_info)),
            executor.submit(fetch_nks, copy.deepcopy(auth_info))
        ]

        for future in concurrent.futures.as_completed(futures):
            results = future.result()
            for acg_name, item in results:
                if item["type"] == "NKS":
                    key = (acg_name, "NKS", item["name"])
                    if key in seen: continue
                    seen.add(key)

                bindings[acg_name].append(item)

    return bindings


# ---------------------------------------------------------
# [Internal Helper] 기존 Rule Set 조회
# ---------------------------------------------------------
def _fetch_existing_rule_set(api_manager, acg_no, region_code, direction):
    """
    ACG의 현재 규칙을 조회하여 (Protocol, Port, Source) 튜플의 집합(Set)으로 반환
    """
    rule_type_code = "INBND" if direction.upper() in ["INBOUND", "INBND"] else "OTBND"

    url = (f"/vserver/v2/getAccessControlGroupRuleList?responseFormatType=json"
           f"&regionCode={region_code}&accessControlGroupNo={acg_no}"
           f"&accessControlGroupRuleTypeCode={rule_type_code}")

    response = api_manager.send_request('GET', url)
    existing_rules = set()

    if response and "getAccessControlGroupRuleListResponse" in response:
        rule_list = response["getAccessControlGroupRuleListResponse"].get("accessControlGroupRuleList", [])
        for r in rule_list:
            # 1. Protocol
            proto_obj = r.get("protocolType", {})
            if isinstance(proto_obj, dict):
                proto = str(proto_obj.get("code", "")).upper()
            else:
                proto = str(r.get("protocolTypeCode", "")).upper()

            # 2. Port (None, "-" -> 빈 문자열)
            port = r.get("portRange")
            if port is None or port == "-":
                port = ""
            else:
                port = str(port)

            # 3. Source (IP or ACG ID) -> 문자열로 변환
            # API 응답: ipBlock 또는 accessControlGroupSequence(int)
            source = r.get("ipBlock")
            if not source:
                seq = r.get("accessControlGroupSequence")
                source = str(seq) if seq is not None else ""
            else:
                source = str(source)

            # 유효한 룰만 추가
            if proto:
                existing_rules.add((proto, port, source))

    return existing_rules


# ---------------------------------------------------------
# 1. ACG 목록 조회 (상세 정보 포함)
# ---------------------------------------------------------
def get_acg_list(auth_info: BaseAuthInfo, region_code="KR", vpc_no=None):
    """
    ACG 목록 조회 + 연결된 리소스 매핑
    """
    api_manager = APIManager(auth_info)

    url = f'/vserver/v2/getAccessControlGroupList?responseFormatType=json&regionCode={region_code}'
    if vpc_no: url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)

    # 연결된 리소스 매핑
    bindings_by_name = {}
    if vpc_no:
        bindings_by_name = _build_acg_binding_map(auth_info, vpc_no, region_code)

    if response and 'getAccessControlGroupListResponse' in response:
        acg_list = response['getAccessControlGroupListResponse'].get('accessControlGroupList', [])
        for acg in acg_list:
            # Attached Resources 주입
            name = acg.get("accessControlGroupName")
            acg["attachedResources"] = bindings_by_name.get(name, [])

    count = len(
        response.get('getAccessControlGroupListResponse', {}).get('accessControlGroupList', [])) if response else 0

    logger.info(f"[ACG 조회 결과]: {count} 건")
    return response

# ---------------------------------------------------------
# 1-2. ACG 목록 조회 (간편 조회 - 리소스 매핑 생략)
# ---------------------------------------------------------
def get_simple_acg_list(auth_info: BaseAuthInfo, region_code="KR", vpc_no=None):
    api_manager = APIManager(auth_info)

    url = f'/vserver/v2/getAccessControlGroupList?responseFormatType=json&regionCode={region_code}'
    if vpc_no: url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)

    count = len(
        response.get('getAccessControlGroupListResponse', {}).get('accessControlGroupList', [])) if response else 0

    logger.info(f"[ACG 간편 조회 결과]: {count} 건")
    return response

# ---------------------------------------------------------
# 2. ACG 상세 Rule 조회
# ---------------------------------------------------------
def get_acg_rule_list(auth_info: BaseAuthInfo, acg_no, rule_type, region_code="KR"):
    """
    특정 ACG의 Inbound/Outbound Rule 조회
    rule_type: "INBOUND" | "OUTBOUND"
    """
    api_manager = APIManager(auth_info)

    # API 호출 (ruleType: INBOUND / OUTBOUND)
    url = (
        f"/vserver/v2/getAccessControlGroupRuleList?responseFormatType=json"
        f"&regionCode={region_code}"
        f"&accessControlGroupNo={acg_no}"
        f"&accessControlGroupRuleTypeCode={rule_type}"
    )
    response = api_manager.send_request('GET', url)

    # Source ACG 이름 매핑을 위해 ID Map 조회
    try:
        acg_name_map = get_acg_id_map(auth_info, region_code)  # {Name: No}
        id_to_name = {v: k for k, v in acg_name_map.items()}  # {No: Name}
    except Exception:
        id_to_name = {}

    if response and "getAccessControlGroupRuleListResponse" in response:
        rule_list = response["getAccessControlGroupRuleListResponse"].get("accessControlGroupRuleList", [])
        for rule in rule_list:
            # Source가 ACG ID인 경우 이름으로 변환
            seq_no = rule.get("accessControlGroupSequence")
            if seq_no:
                rule["acgName"] = id_to_name.get(seq_no, seq_no) # sourceAcgName
            else:
                rule["acgName"] = "-"

    count = len(
        response.get('getAccessControlGroupRuleListResponse', {}).get('accessControlGroupRuleList', [])) if response else 0

    logger.info(f"[ACG Rule 조회 결과]: {count} 건")
    return response


# ---------------------------------------------------------
# 3. ACG 그룹 생성
# ---------------------------------------------------------
def create_acg(auth_info: BaseAuthInfo, params: dict):
    """
    ACG 그룹 생성
    params: { regionCode, vpcName, accessControlGroupName }
    """
    api_manager = APIManager(auth_info)

    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    acg_name = params.get('accessControlGroupName')

    if not all([vpc_name, acg_name]):
        raise ValueError("필수 입력값 누락 (VPC 이름, ACG 이름)")

    # 1. VPC ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)
    if not target_vpc_no:
        raise ValueError(f"VPC('{vpc_name}')을(를) 찾을 수 없습니다.")

    # 2. 중복 확인
    acg_map = get_acg_id_map(auth_info, region_code)

    if acg_name in acg_map:
        raise ValueError(f"ACG('{acg_name}')은(는) 이미 존재합니다. (ID: {acg_map[acg_name]})")

    # 3. 생성 요청
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "accessControlGroupName": acg_name,
        "responseFormatType": "json"
    }

    url = "/vserver/v2/createAccessControlGroup?responseFormatType=json"
    response = api_manager.send_request('POST', url, request_body)

    logger.info(f"[ACG 생성 성공]: {acg_name}")
    return response


# ---------------------------------------------------------
# 4. ACG Rule 추가
# ---------------------------------------------------------
def add_acg_rule(auth_info: BaseAuthInfo, acg_data_list: list, direction: str):
    api_manager = APIManager(auth_info)

    # 맵 조회
    default_region = acg_data_list[0].get("regionCode", "KR") if acg_data_list else "KR"
    vpc_map = get_vpc_id_map(auth_info)
    acg_map = get_acg_id_map(auth_info, default_region)

    results = {}

    # Inbound/Outbound
    is_inbound = direction.upper() in ["INBOUND", "INBND"]

    api_endpoint = (
        "/vserver/v2/addAccessControlGroupInboundRule" if is_inbound
        else "/vserver/v2/addAccessControlGroupOutboundRule"
    )

    response_key = (
        "addAccessControlGroupInboundRuleResponse" if is_inbound
        else "addAccessControlGroupOutboundRuleResponse"
    )

    for acg_data in acg_data_list:
        region_code = acg_data.get("regionCode", "KR")
        vpc_name = acg_data.get("vpcName")
        acg_name = acg_data.get("acgName")

        # ID 조회
        acg_no = acg_map.get(acg_name)
        vpc_no = vpc_map.get(vpc_name)

        # 예외 처리: 정보 없음
        if not vpc_no or not acg_no:
            results[acg_name] = {
                "added_count": 0,
                "duplicate_count": 0,
                "failed_count": len(acg_data.get("rules", [])),
                "error": "VPC 또는 ACG 정보가 없습니다.",
                "rule_results": [
                    {"rule": r, "status": "failed"} for r in acg_data.get("rules", [])]
            }
            continue

        # 기존 룰 조회
        try:
            existing_rules = _fetch_existing_rule_set(api_manager, acg_no, region_code, direction)
        except Exception as e:
            logger.error(f"기존 룰 조회 실패: {e}")
            existing_rules = set()

        # 신규/중복 룰 필터링 Loop
        added_count, failed_count, duplicate_count = 0, 0, 0
        new_rules = []  # API로 보낼 실제 룰 (dict)
        rule_results = []  # 결과 리포트용 (list)

        for rule in acg_data.get("rules", []):
            try:
                # Source 데이터 처리
                source_data = rule.get("sourceData") or rule.get("ipBlock") or rule.get("sourceAcgName")

                # ACG ID 매핑 (없으면 None)
                source_value = None
                if "." in source_data or ":" in source_data:  # IP
                    source_value = str(source_data)
                else:  # ACG Name
                    val = acg_map.get(source_data)
                    source_value = str(val) if val else None

                # Source 매핑 실패
                if source_value is None:
                    failed_count += 1
                    rule_results.append({
                        "rule": rule,
                        "status": "failed",
                        "error": f"'{source_data}'는 존재하지 않는 ACG입니다."
                    })
                    continue

                # [중복 체크] 튜플 생성
                protocol_code = str(rule.get("protocolTypeCode", "TCP")).upper()
                port_range_raw = rule.get("portRange", "")
                if port_range_raw == "-" or port_range_raw is None:
                    port_range_raw = ""
                port_range = str(port_range_raw)

                desc = rule.get("acgRuleDescription") or rule.get("description", "")

                rule_tuple = (protocol_code, port_range, source_value)  # (Proto, Port, ID/IP)

                if rule_tuple in existing_rules:
                    duplicate_count += 1
                    rule_results.append({"rule": rule, "status": "duplicate"})
                else:
                    # 신규 추가 대상
                    rule_dict = {
                        "protocolTypeCode": protocol_code,
                        "portRange": port_range,
                        "sourceValue": source_value,  # ID or IP
                        "acgRuleDescription": desc,
                        "original_rule": rule  # 결과 매핑용
                    }
                    new_rules.append(rule_dict)

            except Exception as e:
                failed_count += 1
                rule_results.append({"rule": rule, "status": "failed", "error": str(e)})

        # 추가할 룰이 없으면 결과 저장 후 Skip
        if not new_rules:
            results[acg_name] = {
                "added_count": 0,
                "duplicate_count": duplicate_count,
                "failed_count": failed_count,
                "error": "중복된 룰로 인해 추가되지 않음" if duplicate_count > 0 else "유효한 룰이 없습니다.",
                "rule_results": rule_results
            }
            continue

        # Request Body 구성
        request_body = {
            "regionCode": region_code,
            "vpcNo": vpc_no,
            "accessControlGroupNo": acg_no,
            "responseFormatType": "json"
        }

        # new_rules 리스트를 펼쳐서 키 생성 (accessControlGroupRuleList.N.xxx)
        for idx, rule in enumerate(new_rules, start=1):
            request_body[f"accessControlGroupRuleList.{idx}.protocolTypeCode"] = rule["protocolTypeCode"]

            if rule["protocolTypeCode"].upper() != "ICMP" and rule["portRange"]:
                request_body[f"accessControlGroupRuleList.{idx}.portRange"] = rule["portRange"]

            if rule["acgRuleDescription"] != "-":
                request_body[f"accessControlGroupRuleList.{idx}.accessControlGroupRuleDescription"] = rule[
                    "acgRuleDescription"]

            if "." in rule["sourceValue"] or ":" in rule["sourceValue"]:
                request_body[f"accessControlGroupRuleList.{idx}.ipBlock"] = rule["sourceValue"]
            else:
                request_body[f"accessControlGroupRuleList.{idx}.accessControlGroupSequence"] = rule["sourceValue"]

        # API 호출 (POST)
        response = api_manager.send_request('POST', f"{api_endpoint}?responseFormatType=json", request_body)

        # 응답 처리
        response_data = {}
        is_success = False
        api_error_msg = ""

        if response and response_key in response:
            response_data = response[response_key]
            if str(response_data.get("returnCode")) == "0":
                is_success = True
            else:
                api_error_msg = response_data.get("returnMessage")
        elif "error" in response:
            api_error_msg = response["error"].get("message")

        if is_success:
            added_count = len(new_rules)
            # 성공한 룰들에 대해 status 추가
            for item in new_rules:
                if not any(r["rule"] == item["original_rule"] for r in rule_results):
                    rule_results.append({"rule": item["original_rule"], "status": "added"})
        else:
            failed_count = len(new_rules)
            error_msg = api_error_msg or "Unknown API Error"
            for item in new_rules:
                if not any(r["rule"] == item["original_rule"] for r in rule_results):
                    rule_results.append({"rule": item["original_rule"], "status": "failed", "error": error_msg})

        # 최종 결과
        results[acg_name] = {
            "added_count": added_count,
            "duplicate_count": duplicate_count,
            "failed_count": failed_count,
            "error": api_error_msg if not is_success else "",
            "rule_results": rule_results
        }

        logger.info(f"[ACG Rule 추가] {acg_name}: 추가 {added_count}, 중복 {duplicate_count}, 실패 {failed_count}")

    return {"results": results}