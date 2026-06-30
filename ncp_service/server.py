import os
import json
import io
import pandas as pd
from urllib.parse import quote
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger

from ncp_service.vpc_util import (
    get_vpc_id_map,
    get_subnet_id_map,
    get_acg_id_map,
    get_server_id_map,
    get_server_img_map,
    get_load_balancer_id_map
)
from ncp_service.login_key_util import ensure_login_key
from ncp_service.parallel import run_parallel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SPEC_DATA_FILE = os.path.join(BASE_DIR, "server_spec_data.json")


# ---------------------------------------------------------
# [Helper] Server Spec 데이터 관리 (파일)
# ---------------------------------------------------------
def fetch_and_save_server_spec(auth_info: BaseAuthInfo):
    """
    NCP API를 호출하여 KVM 서버 스펙 정보를 조회하고, JSON 파일로 저장합니다.
    """
    try:
        api_manager = APIManager(auth_info)
        # KVM 하이퍼바이저 기준 조회
        response = api_manager.send_request('GET',
                                            '/vserver/v2/getServerSpecList?responseFormatType=json&hypervisorTypeCodeList.1=KVM')

        server_spec_list = []
        if response and "getServerSpecListResponse" in response:
            for spec in response["getServerSpecListResponse"].get("serverSpecList", []):
                if spec.get("cpuCount") and spec.get("memorySize"):
                    server_spec_list.append({
                        "serverSpecCode": spec.get("serverSpecCode"),
                        "cpu": spec.get("cpuCount"),
                        "memory": spec.get("memorySize")
                    })

        # JSON 파일로 저장
        with open(SPEC_DATA_FILE, "w", encoding="utf-8") as f:
            json.dump(server_spec_list, f, indent=4, ensure_ascii=False)

        logger.info(f"서버 스펙 정보 갱신 완료: {SPEC_DATA_FILE}")
        return True

    except Exception as e:
        raise e

def _load_server_spec_data():
    """
    저장된 server_spec_data.json 파일 조회 후 반환
    """
    if not os.path.exists(SPEC_DATA_FILE):
        logger.warning(f"스펙 데이터 파일이 없습니다. ({SPEC_DATA_FILE}) - 스펙 갱신이 필요합니다.")
        return []

    try:
        with open(SPEC_DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"스펙 데이터 로드 실패: {e}")
        return []


def get_allowed_specs() -> frozenset[tuple[int, int]]:
    """server_spec_data.json에서 (cpu, mem_gb) 쌍을 반환. 파일 없으면 빈 set."""
    specs = _load_server_spec_data()
    result = set()
    for s in specs:
        try:
            cpu    = int(s.get("cpu", 0))
            mem_gb = int(s.get("memory", 0)) // (1024 ** 3)
            if cpu > 0 and mem_gb > 0:
                result.add((cpu, mem_gb))
        except (ValueError, TypeError):
            continue
    return frozenset(result)


def get_server_spec_code(cpu, memory, use_a_spec=True):
    """
    CPU, Memory 조건에 맞는 Server Spec Code를 파일에서 조회하여 반환
    - use_a_spec=True : 반드시 'a'가 포함된 스펙 코드 반환
    - use_a_spec=False: 반드시 'a'가 포함되지 않은 스펙 코드 반환
    - 조건에 맞는 코드가 없으면 None 반환
    """
    server_spec_list = _load_server_spec_data()

    if not server_spec_list:
        return None

    for spec in server_spec_list:
        try:
            s_cpu = int(spec.get("cpu", 0))
            s_mem = int(spec.get("memory", 0))
        except ValueError:
            continue

        # CPU와 메모리가 일치하는지 확인
        if s_cpu == int(cpu) and s_mem == int(memory):
            code = spec.get("serverSpecCode", "")

            if use_a_spec:
                if "a" in code:
                    return code
            else:
                if "a" not in code:
                    return code

    logger.warning(f"조건에 맞는 Server Spec Code를 찾을 수 없습니다. (CPU:{cpu}, Mem:{memory}, use_a_spec:{use_a_spec})")
    return None


# ---------------------------------------------------------
# 서버 조회 (List, IP, InitScript)
# ---------------------------------------------------------
def get_private_ips(auth_info, server_instance_no, region_code="KR"):
    api_manager = APIManager(auth_info)
    url = (f'/vserver/v2/getNetworkInterfaceList?responseFormatType=json'
           f'&regionCode={region_code}&instanceNo={server_instance_no}')

    response = api_manager.send_request('GET', url)

    acg_id_map = get_acg_id_map(auth_info, region_code)
    acg_name_map = {v: k for k, v in acg_id_map.items()}  # {ID: Name}

    ip_details = []

    if response and "getNetworkInterfaceListResponse" in response:
        for interface in response["getNetworkInterfaceListResponse"].get("networkInterfaceList", []):
            device_name = interface.get("deviceName", "")
            ip = interface.get("ip", None)

            if device_name.startswith("eth") and ip:
                acg_no_list = interface.get("accessControlGroupNoList", [])
                acg_names = [acg_name_map.get(no, no) for no in acg_no_list]

                ip_details.append({
                    "ip": ip,
                    "acgNames": acg_names
                })
    return ip_details


def get_pub_ip(auth_info: BaseAuthInfo, vpc_no, region_code="KR"):
    api_manager = APIManager(auth_info)
    url = (f'/vserver/v2/getPublicIpInstanceList?responseFormatType=json'
           f'&regionCode={region_code}&vpcNo={vpc_no}')

    response = api_manager.send_request('GET', url)

    lb_id_map = get_load_balancer_id_map(auth_info, region_code)
    lb_name_map = {v: k for k, v in lb_id_map.items()}

    if response and "getPublicIpInstanceListResponse" in response:
        for ip in response["getPublicIpInstanceListResponse"].get("publicIpInstanceList", []):
            ip["loadBalancerName"] = lb_name_map.get(ip.get("serverInstanceNo"), "")

    return response


def get_server_list(auth_info: BaseAuthInfo, vpc_no, region_code="KR", include_ip=False):
    api_manager = APIManager(auth_info)
    url = (f'/vserver/v2/getServerInstanceList?responseFormatType=json'
           f'&regionCode={region_code}&vpcNo={vpc_no}')

    response = api_manager.send_request('GET', url)

    vpc_id_map = get_vpc_id_map(auth_info)
    vpc_name_map = {v: k for k, v in vpc_id_map.items()}

    subnet_id_map = get_subnet_id_map(auth_info, region_code)
    subnet_name_map = {v: k for k, v in subnet_id_map.items()}

    if response and "getServerInstanceListResponse" in response:
        server_list = response["getServerInstanceListResponse"].get("serverInstanceList", [])
        for server in server_list:
            # VPC/Subnet 이름 매핑 (순수 — API 호출 없음)
            vpc_no_res = server.get("vpcNo")
            subnet_no_res = server.get("subnetNo")

            server["vpcName"] = vpc_name_map.get(vpc_no_res, vpc_no_res)
            server["subnetName"] = subnet_name_map.get(subnet_no_res, subnet_no_res)

        if include_ip:
            _attach_private_ips(auth_info, server_list, region_code)

    return response


def _attach_private_ips(auth_info, server_list, region_code):
    """서버별 사설 IP 조회(N+1)를 병렬로 attach한다.

    get_private_ips가 내부에서 get_acg_id_map(캐시)을 호출하므로, 병렬 호출 전에
    한 번 prewarm하여 cold-cache thundering herd를 방지한다.
    """
    if not server_list:
        return
    get_acg_id_map(auth_info, region_code)  # ACG 맵 prewarm

    def _worker(auth_copy, server):
        details = get_private_ips(auth_copy, server["serverInstanceNo"], region_code)
        server["privateIpDetails"] = details
        server["privateIps"] = [item["ip"] for item in details]
        return server

    # 기존 동작 보존: 사설 IP 조회가 하나라도 실패하면 전체 실패(hard-fail).
    # run_parallel은 항목 예외를 격리하므로, on_error로 모아 재발생시킨다.
    errors = []
    run_parallel(
        auth_info, server_list, _worker,
        max_workers=8,
        on_error=lambda server, exc: errors.append(exc),
    )
    if errors:
        raise errors[0]


def get_server_list_by_ids(auth_info: BaseAuthInfo, server_ids: list, vpc_no, region_code="KR", include_ip=True):
    """
    선택된 서버 ID 목록을 받아 상세 정보 조회 (사설 IP 포함)
    """
    if not server_ids:
        return []

    api_manager = APIManager(auth_info)

    # POST Body 구성
    request_body = {
        "responseFormatType": "json",
        "regionCode": region_code,
        "vpcNo": vpc_no
    }

    for i, sid in enumerate(server_ids):
        request_body[f"serverInstanceNoList.{i + 1}"] = sid

    response = api_manager.send_request('POST', '/vserver/v2/getServerInstanceList', request_body)

    server_list = []

    if response and "getServerInstanceListResponse" in response:
        server_list = response["getServerInstanceListResponse"].get("serverInstanceList", [])

        vpc_id_map = get_vpc_id_map(auth_info)
        vpc_name_map = {v: k for k, v in vpc_id_map.items()}
        subnet_id_map = get_subnet_id_map(auth_info, region_code)
        subnet_name_map = {v: k for k, v in subnet_id_map.items()}

        for server in server_list:
            vpc_no_res = server.get("vpcNo")
            subnet_no_res = server.get("subnetNo")
            server["vpcName"] = vpc_name_map.get(vpc_no_res, vpc_no_res)
            server["subnetName"] = subnet_name_map.get(subnet_no_res, subnet_no_res)

        if include_ip:
            _attach_private_ips(auth_info, server_list, region_code)

    return server_list

def get_init_script_no(auth_info: BaseAuthInfo, init_script_name: str, region_code: str = "KR"):
    if not init_script_name:
        return None

    api_manager = APIManager(auth_info)
    encoded_name = quote(init_script_name)
    url = f"/vserver/v2/getInitScriptList?responseFormatType=json&regionCode={region_code}&initScriptName={encoded_name}"

    response = api_manager.send_request("GET", url)

    if response and "getInitScriptListResponse" in response:
        scripts = response["getInitScriptListResponse"].get("initScriptList", [])
        if scripts:
            return scripts[0].get("initScriptNo")
    return None


# ---------------------------------------------------------
# 서버 생성
# ---------------------------------------------------------
def create_server(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)
    region_code = params.get('regionCode', 'KR')

    # 맵 데이터 조회
    vpc_map = get_vpc_id_map(auth_info)
    subnet_map = get_subnet_id_map(auth_info, region_code)
    acg_map = get_acg_id_map(auth_info, region_code)
    os_img_map = get_server_img_map(auth_info, region_code)

    # 파라미터 추출
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')
    server_name = params.get('serverName')
    os_name = params.get('os')
    cpu = params.get('vCPU')
    memory = params.get('memory')
    use_a_spec = params.get('useASpec', True)

    nic1_ip = params.get('networkInterface_1_ip')
    nic1_acg1 = params.get('networkInterface_1_accessControlGroupNoList_1')
    nic1_acg2 = params.get('networkInterface_1_accessControlGroupNoList_2')

    os_disk_size = params.get('blockStorageMappingList_1_blockStorageSize')
    public_ip_yn = params.get('associateWithPublicIp')
    login_key = params.get('loginKeyName')
    init_script_name = params.get('initScriptName')

    # ID 매핑
    vpc_no = vpc_map.get(vpc_name)
    subnet_no = subnet_map.get(subnet_name)
    acg_no_1 = acg_map.get(nic1_acg1)
    acg_no_2 = acg_map.get(nic1_acg2)
    os_img_no = os_img_map.get(os_name)

    # 유효성 검사
    errors = []
    if not vpc_no: errors.append(f"VPC('{vpc_name}') 없음")
    if not subnet_no: errors.append(f"Subnet('{subnet_name}') 없음")
    if not acg_no_1: errors.append(f"ACG('{nic1_acg1}') 없음")
    if not os_img_no: errors.append(f"OS('{os_name}') 없음")

    if errors:
        raise ValueError(", ".join(errors))

    # Init Script
    init_script_no = None
    if init_script_name:
        init_script_no = get_init_script_no(auth_info, init_script_name, region_code)
        if not init_script_no:
            raise ValueError(f"Init Script('{init_script_name}') 찾을 수 없음")

    # 로그인 키 확인
    private_key = None
    try:
        private_key = ensure_login_key(auth_info, login_key)
    except Exception as e:
        raise ValueError(f"로그인 키 확인 실패: {e}")

    # 중복 확인
    server_map = get_server_id_map(auth_info, region_code)
    if server_name in server_map:
        raise ValueError(f"서버('{server_name}')가 이미 존재합니다. (ID: {server_map[server_name]})")

    # Spec Code 조회
    try:
        mem_bytes = int(memory) * 1024 * 1024 * 1024
        cpu_int = int(cpu)
        server_spec_code = get_server_spec_code(cpu_int, mem_bytes, use_a_spec)
        if not server_spec_code:
            raise ValueError("Spec Code 찾을 수 없습니다.")
    except ValueError:
        raise ValueError("CPU/Memory 형식이 올바르지 않습니다.")

    # Public IP Boolean 변환
    is_public = str(public_ip_yn).lower() in ["o", "true", "yes", "y"]

    # Request Body 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": vpc_no,
        "subnetNo": subnet_no,
        "serverName": server_name,
        "serverImageNo": os_img_no,
        "serverSpecCode": server_spec_code,
        "blockStorageMappingList.1.order": 0,
        "blockStorageMappingList.1.blockStorageSize": os_disk_size,
        "networkInterfaceList.1.networkInterfaceOrder": 0,
        "networkInterfaceList.1.ip": nic1_ip,
        "networkInterfaceList.1.accessControlGroupNoList.1": acg_no_1,
        "associateWithPublicIp": is_public,
        "loginKeyName": login_key,
        "feeSystemTypeCode": "FXSUM",
        "isProtectServerTermination": True,
        "responseFormatType": "json"
    }

    if init_script_no:
        request_body["initScriptNo"] = init_script_no

    if acg_no_2:
        request_body["networkInterfaceList.1.accessControlGroupNoList.2"] = acg_no_2

    # NIC 2 추가 로직
    nic2_subnet_name = params.get('networkInterface_2_subnetName')
    nic2_ip = params.get('networkInterface_2_ip')

    if nic2_subnet_name and nic2_ip:
        nic2_subnet_no = subnet_map.get(nic2_subnet_name)
        if not nic2_subnet_no:
            raise ValueError(f"Subnet2('{nic2_subnet_name}') 없음")

        request_body.update({
            "networkInterfaceList.2.networkInterfaceOrder": 1,
            "networkInterfaceList.2.subnetNo": nic2_subnet_no,
            "networkInterfaceList.2.ip": nic2_ip,
            "networkInterfaceList.2.accessControlGroupNoList.1": acg_no_1
        })
        if acg_no_2:
            request_body["networkInterfaceList.2.accessControlGroupNoList.2"] = acg_no_2

    # API 호출
    response = api_manager.send_request('POST', '/vserver/v2/createServerInstances', request_body)

    if private_key:
        response["newLoginKey"] = private_key
        response["loginKeyName"] = login_key

    logger.info(f"[Server 생성 성공] 서버명: {server_name}")
    return response


# ---------------------------------------------------------
# 서버 제어 (Start/Stop)
# ---------------------------------------------------------
def start_server_instances(auth_info: BaseAuthInfo, server_no_list: list, region_code="KR"):
    if not server_no_list:
        raise ValueError("대상 서버가 없습니다.")

    api_manager = APIManager(auth_info)
    query_parts = [f"serverInstanceNoList.{i + 1}={no}" for i, no in enumerate(server_no_list)]
    query = "&".join(query_parts)

    url = f"/vserver/v2/startServerInstances?responseFormatType=json&regionCode={region_code}&{query}"
    response = api_manager.send_request("GET", url)

    return response


def stop_server_instances(auth_info: BaseAuthInfo, server_no_list: list, region_code="KR"):
    if not server_no_list:
        raise ValueError("대상 서버가 없습니다.")

    api_manager = APIManager(auth_info)
    query_parts = [f"serverInstanceNoList.{i + 1}={no}" for i, no in enumerate(server_no_list)]
    query = "&".join(query_parts)

    url = f"/vserver/v2/stopServerInstances?responseFormatType=json&regionCode={region_code}&{query}"
    response = api_manager.send_request("GET", url)
    return response


# ---------------------------------------------------------
# 엑셀 Export
# ---------------------------------------------------------
def export_server_excel_with_key(auth_info: BaseAuthInfo, key_content: str, vpc_no: str, login_key_name: str,
                                 region_code="KR", target_server_ids=None):
    servers = []

    # 서버 목록 조회 (IP 포함)
    if target_server_ids:
        servers = get_server_list_by_ids(auth_info, target_server_ids, vpc_no, region_code, include_ip=True)
    else :
        server_resp = get_server_list(auth_info, vpc_no, region_code, include_ip=True)
        servers = server_resp.get("getServerInstanceListResponse", {}).get("serverInstanceList", [])

    # Login Key로 필터링
    filtered = [s for s in servers if s.get("loginKeyName") == login_key_name]

    if not filtered:
        raise ValueError(f"해당 로그인 키('{login_key_name}')를 사용하는 서버가 없습니다.")

    # Root Password 조회
    api_manager = APIManager(auth_info)
    root_passwords = {}

    for s in filtered:
        s_no = s["serverInstanceNo"]
        body = {
            "regionCode": region_code,
            "rootPasswordServerInstanceList.1.serverInstanceNo": s_no,
            "rootPasswordServerInstanceList.1.privateKey": key_content,
            "responseFormatType": "json"
        }
        # POST로 조회
        res = api_manager.send_request('POST', '/vserver/v2/getRootPasswordServerInstanceList', body)

        pw_list = res.get("getRootPasswordServerInstanceListResponse", {}).get("rootPasswordServerInstanceList", [])
        if pw_list:
            root_passwords[s_no] = pw_list[0].get("rootPassword", "N/A")

    # DataFrame 생성
    rows = []
    # 사용자 ID
    user_id = "ncloud"  # or root

    for s in filtered:
        acg_names = set()
        if "privateIpDetails" in s:
            for detail in s["privateIpDetails"]:
                if "acgNames" in detail:
                    acg_names.update(detail["acgNames"])

        rows.append({
            "VPC": s.get("vpcName"),
            "Subnet": s.get("subnetName"),
            "ACG 명": "\n".join(acg_names),
            "호스트 명": s["serverName"],
            "OS 타입": s.get("platformType", {}).get("codeName"),
            "vCPU": s.get("cpuCount"),
            "Memory": f'{int(s.get("memorySize", 0) / (1024 ** 3))} GB',
            "사설 IP": "\n".join(s.get("privateIps", [])),
            "공인 IP": s.get("publicIp") or "-",
            "ID": user_id,
            "Password": root_passwords.get(s["serverInstanceNo"], "N/A")
        })

    df = pd.DataFrame(rows)
    output = io.BytesIO()

    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name="Servers")
        ws = writer.sheets["Servers"]

        # 스타일 적용
        for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column):
            for cell in row:
                cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
                cell.font = Font(size=10)

        # 열 너비
        for col_num, col_cells in enumerate(ws.iter_cols(min_row=1, max_row=ws.max_row), 1):
            length = max(len(str(c.value or "")) for c in col_cells)
            ws.column_dimensions[get_column_letter(col_num)].width = min(length + 5, 50)

    output.seek(0)
    return output