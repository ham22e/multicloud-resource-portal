import io
import time
import pandas as pd
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_server_id_map
from common.logger import logger


# ---------------------------------------------------------
# [Internal Helper] Certificate ID Map 조회
# ---------------------------------------------------------
def _get_certificate_id_map(api_manager):
    """
    Certificate Manager API를 통해 인증서 목록 조회
    """
    url = '/api/v1/certificates?responseFormatType=json'
    response = api_manager.send_request('GET', url)

    id_map = {}
    if response and "sslCertificateList" in response:
        cert_list = response.get("sslCertificateList", [])
        for cert in cert_list:
            name = cert.get("certificateName")
            no = cert.get("certificateNo")
            if name and no:
                id_map[name] = no

    return id_map


# ---------------------------------------------------------
# [Internal Helper] Target Group ID 조회
# ---------------------------------------------------------
def _get_target_group_id_map(api_manager, region_code, vpc_no=None):
    """ { "tg-name": "tg-no" } 매핑 반환 """
    url = f'/vloadbalancer/v2/getTargetGroupList?responseFormatType=json&regionCode={region_code}'
    if vpc_no:
        url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)
    id_map = {}
    if response and "getTargetGroupListResponse" in response:
        tg_list = response["getTargetGroupListResponse"].get("targetGroupList", [])
        for tg in tg_list:
            id_map[tg["targetGroupName"]] = tg["targetGroupNo"]
    return id_map


# ---------------------------------------------------------
# [Internal Helper] LB 이름 -> Instance No 매핑
# ---------------------------------------------------------
def _get_lb_id_map(api_manager, region_code, vpc_no):
    """
    특정 VPC 내의 LB { "이름": "InstanceNo" } 딕셔너리 반환
    """
    url = f'/vloadbalancer/v2/getLoadBalancerInstanceList?responseFormatType=json&regionCode={region_code}&vpcNo={vpc_no}'
    response = api_manager.send_request('GET', url)

    lb_map = {}
    if response and "getLoadBalancerInstanceListResponse" in response:
        lb_list = response["getLoadBalancerInstanceListResponse"].get("loadBalancerInstanceList", [])
        for lb in lb_list:
            name = lb.get("loadBalancerName")
            no = lb.get("loadBalancerInstanceNo")
            if name and no:
                lb_map[name] = no
    return lb_map


# ---------------------------------------------------------
# [Internal Helper] 특정 LB의 기존 리스너 포트 목록 조회
# ---------------------------------------------------------
def _get_lb_listener_ports(api_manager, lb_instance_no, region_code):
    """
    특정 LB에 이미 등록된 리스너 포트 목록(List) 반환
    """
    url = f'/vloadbalancer/v2/getLoadBalancerListenerList?responseFormatType=json&regionCode={region_code}&loadBalancerInstanceNo={lb_instance_no}'
    response = api_manager.send_request('GET', url)

    existing_ports = []
    if response and "getLoadBalancerListenerListResponse" in response:
        listeners = response["getLoadBalancerListenerListResponse"].get("loadBalancerListenerList", [])
        for listener in listeners:
            port = listener.get("port")
            if port is not None:
                existing_ports.append(int(port))

    return existing_ports


# ---------------------------------------------------------
# LB 상태 대기 함수
# ---------------------------------------------------------
def wait_for_lb_status(api_manager, lb_instance_no, region_code, target_status="USED", timeout=600, interval=10):
    """
    로드밸런서가 특정 상태(기본값: USED - 운영중)가 될 때까지 폴링하여 대기
    """
    logger.info(f"Load Balancer({lb_instance_no}) 상태가 '{target_status}'가 될 때까지 대기합니다.")
    start_time = time.time()
    url = f'/vloadbalancer/v2/getLoadBalancerInstanceList?responseFormatType=json&regionCode={region_code}&loadBalancerInstanceNoList.1={lb_instance_no}'

    while True:
        response = api_manager.send_request('GET', url)

        if response and "getLoadBalancerInstanceListResponse" in response:
            lb_list = response["getLoadBalancerInstanceListResponse"].get("loadBalancerInstanceList", [])
            if lb_list:
                # NCP LB 상태 코드 확인 (CREAT -> USED)
                current_status = lb_list[0].get("loadBalancerInstanceStatus", {}).get("code", "")

                if current_status == target_status:
                    logger.info(f"Load Balancer({lb_instance_no}) 상태가 '{target_status}'로 변경되었습니다.")
                    return True

                logger.info(f"Load Balancer({lb_instance_no}) 현재 상태: '{current_status}'. {interval}초 후 다시 확인합니다.")

        if time.time() - start_time > timeout:
            raise TimeoutError(f"Load Balancer({lb_instance_no})가 {timeout}초 이내에 '{target_status}' 상태가 되지 않았습니다.")

        time.sleep(interval)

# ---------------------------------------------------------
# Target Group 목록 조회
# ---------------------------------------------------------
def get_tg(auth_info: BaseAuthInfo, vpc_no, region_code="KR"):
    """
    Target Group 목록 조회 (VPC, Server, LB 이름 매핑 포함)
    """
    api_manager = APIManager(auth_info)
    url = f'/vloadbalancer/v2/getTargetGroupList?responseFormatType=json&regionCode={region_code}&vpcNo={vpc_no}'
    response = api_manager.send_request('GET', url)

    if not response or "getTargetGroupListResponse" not in response:
        return response

    tg_list = response["getTargetGroupListResponse"].get("targetGroupList", [])
    if not tg_list:
        return response

    # 매핑 데이터 (VPC, Server)
    try:
        vpc_map = get_vpc_id_map(auth_info)  # {Name: ID} -> {ID: Name}
        id_to_vpc = {v: k for k, v in vpc_map.items()}

        server_map = get_server_id_map(auth_info, region_code)  # {Name: ID}
        id_to_server = {v: k for k, v in server_map.items()}
    except Exception:
        id_to_vpc, id_to_server = {}, {}

    # 연관 LoadBalancer 정보 조회
    lb_no_set = {tg["loadBalancerInstanceNo"] for tg in tg_list if tg.get("loadBalancerInstanceNo")}
    lb_info_map = {}

    if lb_no_set:
        # LB 상세 정보 조회
        lb_list_url = f'/vloadbalancer/v2/getLoadBalancerInstanceList?responseFormatType=json&regionCode={region_code}'
        lb_res = api_manager.send_request('GET', lb_list_url)
        if lb_res and "getLoadBalancerInstanceListResponse" in lb_res:
            all_lbs = lb_res["getLoadBalancerInstanceListResponse"].get("loadBalancerInstanceList", [])
            for lb in all_lbs:
                if lb["loadBalancerInstanceNo"] in lb_no_set:
                    lb_info_map[lb["loadBalancerInstanceNo"]] = {
                        "name": lb.get("loadBalancerName", "-"),
                        "status": lb.get("loadBalancerInstanceStatusName", "-"),
                        "network": lb.get("loadBalancerNetworkType", {}).get("codeName", "-"),
                        "type": lb.get("loadBalancerType", {}).get("code", "-"),
                        "throughput": lb.get("throughputType", {}).get("codeName", "-"),
                        "ip": ", ".join(lb.get("loadBalancerIpList", [])) if lb.get("loadBalancerIpList") else "-",
                        "Domain": lb.get("loadBalancerDomain", "-")
                    }

    # 데이터 조합
    for tg in tg_list:
        tg["vpcName"] = id_to_vpc.get(tg.get("vpcNo"), tg.get("vpcNo"))

        lb_no = tg.get("loadBalancerInstanceNo")
        tg["lbInfo"] = lb_info_map.get(lb_no, {})

        # Target Server 이름 변환
        target_no_list = tg.get("targetNoList", [])
        tg["serverNameList"] = [id_to_server.get(s_no, s_no) for s_no in target_no_list]

    return response


# ---------------------------------------------------------
# Load Balancer 목록 조회
# ---------------------------------------------------------
def get_lb(auth_info: BaseAuthInfo, vpc_no, region_code="KR"):
    api_manager = APIManager(auth_info)
    url = f'/vloadbalancer/v2/getLoadBalancerInstanceList?responseFormatType=json&regionCode={region_code}&vpcNo={vpc_no}'
    response = api_manager.send_request('GET', url)

    if not response or "getLoadBalancerInstanceListResponse" not in response:
        return response

    # VPC 이름 매핑
    try:
        vpc_map = get_vpc_id_map(auth_info)
        id_to_vpc = {v: k for k, v in vpc_map.items()}
    except Exception:
        id_to_vpc = {}

    for lb in response["getLoadBalancerInstanceListResponse"].get("loadBalancerInstanceList", []):
        lb["vpcName"] = id_to_vpc.get(lb.get("vpcNo"), lb.get("vpcNo"))
        # Todo: 리스너 규칙 상세 조회 로직 추가

    return response


# ---------------------------------------------------------
# Target Group 생성
# ---------------------------------------------------------
def create_tg(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    target_group_name = params.get('targetGroupName')
    target_type_code = params.get('targetTypeCode', 'VSVR')
    protocol_type = params.get('targetGroupProtocolTypeCode', 'HTTP')
    port = params.get('targetGroupPort')

    # Health Check
    hc_protocol = params.get('healthCheckProtocolTypeCode')
    hc_port = params.get('healthCheckPort')
    hc_method = params.get('healthCheckHttpMethodTypeCode')

    if not all([vpc_name, target_group_name, target_type_code, protocol_type, port]):
        raise ValueError("필수 입력값 누락 (VPC, Name, Type, Protocol, Port)")

    # VPC ID 조회
    vpc_map = get_vpc_id_map(auth_info)
    vpc_no = vpc_map.get(vpc_name)
    if not vpc_no:
        raise ValueError(f"VPC('{vpc_name}')를 찾을 수 없습니다.")

    # 중복 확인
    existing_tgs = _get_target_group_id_map(api_manager, region_code, vpc_no)
    if target_group_name in existing_tgs:
        raise ValueError(f"Target Group('{target_group_name}')은(는) 이미 존재합니다.")

    # Body 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": vpc_no,
        "targetGroupName": target_group_name,
        "targetTypeCode": target_type_code,
        "targetGroupProtocolTypeCode": protocol_type,
        "targetGroupPort": int(port),
        "healthCheckProtocolTypeCode": hc_protocol,
        "healthCheckPort": int(hc_port) if hc_port else None
    }

    if hc_method:
        request_body["healthCheckHttpMethodTypeCode"] = hc_method

    # API 호출
    response = api_manager.send_request('POST', '/vloadbalancer/v2/createTargetGroup?responseFormatType=json',
                                        request_body)

    if response and "responseError" in response:
        msg = response["responseError"].get("returnMessage", "Unknown Error")
        raise ValueError(f"[TargetGroup 생성 실패]: {msg}")

    logger.info(f"[TargetGroup 생성 성공]: {target_group_name}")
    return response


# ---------------------------------------------------------
# Target Group - Server 연결
# ---------------------------------------------------------
def connect_server_to_tg(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)

    region_code = params.get('regionCode', 'KR')
    target_group_no = params.get('targetGroupNo')
    server_instances = [str(x) for x in params.get('serverInstances', [])]

    if not target_group_no or not server_instances:
        raise ValueError("Target Group 번호와 서버 목록이 필요합니다.")

    # 현재 TG에 등록된 Target 조회
    check_url = f"/vloadbalancer/v2/getTargetList?targetGroupNo={target_group_no}&responseFormatType=json"
    current_res = api_manager.send_request('GET', check_url)

    current_targets = set()
    if current_res and "getTargetListResponse" in current_res:
        for t in current_res["getTargetListResponse"].get("targetList", []):
            current_targets.add(t["targetNo"])

    # 중복 제거
    new_servers_set = set(server_instances)

    # 이미 등록된 서버들 (교집합)
    duplicates_ids = new_servers_set.intersection(current_targets)
    # 새로 추가할 서버들 (차집합)
    to_add_ids = new_servers_set - current_targets

    # ID -> Name 변환
    added_names = []
    duplicate_names = []

    try:
        # {ID : Name}
        name_to_id = get_server_id_map(auth_info, region_code)
        id_to_name = {str(v): k for k, v in name_to_id.items()}

        # 이름 변환 (없으면 ID 그대로 사용)
        added_names = [id_to_name.get(sid, sid) for sid in to_add_ids]
        duplicate_names = [id_to_name.get(sid, sid) for sid in duplicates_ids]

    except Exception as e:
        logger.warning(f"서버 이름 변환 실패: {e}")
        added_names = list(to_add_ids)
        duplicate_names = list(duplicates_ids)

    # 추가할 서버가 없는 경우 (모두 중복)
    if not to_add_ids:
        msg = f"Target Group({target_group_no}) - 모든 서버가 이미 등록되어 있습니다. (중복: {', '.join(duplicate_names)})"
        logger.info(msg)
        return {
            "success": True,
            "message": "모든 서버가 등록되어 있습니다.",
            "addedServers": [],
            "duplicateServers": duplicate_names
        }

    # API 호출 (Query Param 구성)
    req_params = {
        "targetGroupNo": target_group_no,
        "responseFormatType": "json"
    }

    for i, s_no in enumerate(to_add_ids, start=1):
        req_params[f"targetNoList.{i}"] = s_no

    query_string = "&".join(f"{k}={v}" for k, v in req_params.items())
    url = f"/vloadbalancer/v2/addTarget?{query_string}"

    response = api_manager.send_request('GET', url)

    if response and "addTargetResponse" in response:
        logger.info(f"[Target Group 서버 연결 성공]: Target Group({target_group_no}) - 연결 서버: {', '.join(added_names)}")

        return {
            "success": True,
            "message": "서버 연결 성공",
            "addedServers": added_names,
            "duplicateServers": duplicate_names,
            "apiResponse": response
        }
    else:
        # 실패 시
        error_msg = response.get("responseError", {}).get("returnMessage", "Unknown Error")
        logger.error(f"[Target Group 서버 연결 실패]: {error_msg}")
        return {
            "success": False,
            "message": error_msg,
            "addedServers": [],
            "duplicateServers": duplicate_names,
            "apiResponse": response
        }


# ---------------------------------------------------------
# Load Balancer / Listener 생성
# ---------------------------------------------------------
def create_lb(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')  # LB Subnet

    lb_name = params.get('loadBalancerName')
    lb_type = params.get('loadBalancerTypeCode')  # NETWORK / APPLICATION ...
    lb_net_type = params.get('loadBalancerNetworkTypeCode')  # PUBLIC / PRIVATE
    throughput_type = params.get('throughputTypeCode')  # SMALL / MEDIUM / LARGE

    listeners = params.get('listeners', [])

    if not all([vpc_name, subnet_name, lb_name, lb_type]):
        raise ValueError("필수 입력값 누락 (VPC, Subnet, Name, Type)")

    if not listeners:
        raise ValueError("최소 1개 이상의 리스너 설정이 필요합니다.")

    # ID 변환
    from ncp_service.vpc_util import get_subnet_id_map

    vpc_map = get_vpc_id_map(auth_info)
    vpc_no = vpc_map.get(vpc_name)
    if not vpc_no: raise ValueError(f"VPC('{vpc_name}')가 없습니다.")

    subnet_map = get_subnet_id_map(auth_info, region_code)
    subnet_no = subnet_map.get(subnet_name)
    if not subnet_no: raise ValueError(f"Subnet('{subnet_name}')가 없습니다.")

    # TG ID Map / Cert ID Map (리스너 설정용)
    tg_map = _get_target_group_id_map(api_manager, region_code, vpc_no)
    cert_map = _get_certificate_id_map(api_manager)

    # 로드밸런서 존재 여부 확인
    existing_lb_map = _get_lb_id_map(api_manager, region_code, vpc_no)
    lb_instance_no = existing_lb_map.get(lb_name)

    # 로드밸런서가 이미 존재하는 경우 -> 리스너 추가
    if lb_instance_no:
        logger.info(f"Load Balancer('{lb_name}')가 이미 존재합니다. 리스너 추가를 시도합니다.")

        # LB가 생성 중일 수 있으므로 'USED' 상태가 될 때까지 대기
        wait_for_lb_status(api_manager, lb_instance_no, region_code, target_status="USED")

        # 기존 리스너 포트 목록 조회
        existing_ports = _get_lb_listener_ports(api_manager, lb_instance_no, region_code)

        # 추가할 리스너
        listener = listeners[0]
        protocol = listener.get("protocolTypeCode")
        port = int(listener.get("port"))
        tg_name = listener.get("targetGroupNo")

        # 중복 포트 검사
        if port in existing_ports:
            raise ValueError(f"해당 로드밸런서({lb_name})에 이미 포트 {port}를 사용하는 리스너가 존재합니다.")

        tg_no = tg_map.get(tg_name)
        if not tg_no:
            raise ValueError(f"Target Group('{tg_name}')을(를) 찾을 수 없습니다.")

        # API 파라미터 구성 (리스너 단건 생성)
        request_body = {
            "regionCode": region_code,
            "loadBalancerInstanceNo": lb_instance_no,
            "protocolTypeCode": protocol,
            "port": port,
            "targetGroupNo": tg_no
        }

        if protocol == "HTTPS":
            use_h2 = listener.get("useHttp2", "X")
            request_body["useHttp2"] = (str(use_h2).upper() in ["O", "Y", "YES", "TRUE"])

        if protocol in ["HTTPS", "TLS"]:
            cert_name = listener.get("sslCertificateNo")
            cert_no = cert_map.get(cert_name)
            if not cert_no:
                raise ValueError(f"인증서 '{cert_name}'을(를) 찾을 수 없습니다.")

            request_body["sslCertificateNo"] = cert_no
            request_body["tlsMinVersionTypeCode"] = listener.get("tlsMinVersionTypeCode")

        # 리스너 생성 API 호출
        response = api_manager.send_request('POST',
                                            '/vloadbalancer/v2/createLoadBalancerListener?responseFormatType=json',
                                            request_body)

        logger.info(f"[LoadBalancer 리스너 추가 성공]: LB('{lb_name}'), Port('{port}')")

        return response

    # 로드밸런서가 없는 경우 -> LB 생성 + 리스너 생성
    else:
        # logger.info(f"Load Balancer('{lb_name}')를 신규 생성합니다.")
        request_body = {
            "regionCode": region_code,
            "vpcNo": vpc_no,
            "loadBalancerSubnetList.1.subnetNo": subnet_no,
            "loadBalancerTypeCode": lb_type,
            "loadBalancerName": lb_name,
            "loadBalancerNetworkTypeCode": lb_net_type,
            "throughputTypeCode": throughput_type
        }

        # 리스너 설정
        for i, listener in enumerate(listeners, start=1):
            protocol = listener.get("protocolTypeCode")
            port = listener.get("port")
            tg_name = listener.get("targetGroupNo")

            tg_no = tg_map.get(tg_name)
            if not tg_no:
                raise ValueError(f"Target Group('{tg_name}')을(를) 찾을 수 없습니다.")

            request_body[f"loadBalancerListenerList.{i}.protocolTypeCode"] = protocol
            request_body[f"loadBalancerListenerList.{i}.port"] = int(port)
            request_body[f"loadBalancerListenerList.{i}.targetGroupNo"] = tg_no

            if protocol == "HTTPS":
                use_h2 = listener.get("useHttp2", "X")
                request_body[f"loadBalancerListenerList.{i}.useHttp2"] = (
                            str(use_h2).upper() in ["O", "Y", "YES", "TRUE"])

            if protocol in ["HTTPS", "TLS"]:
                cert_name = listener.get("sslCertificateNo")
                cert_no = cert_map.get(cert_name)
                if not cert_no:
                    raise ValueError(f"인증서('{cert_name}')을(를) 찾을 수 없습니다.")

                request_body[f"loadBalancerListenerList.{i}.sslCertificateNo"] = cert_no
                request_body[f"loadBalancerListenerList.{i}.tlsMinVersionTypeCode"] = listener.get(
                    "tlsMinVersionTypeCode")

        # API 호출
        response = api_manager.send_request('POST',
                                            '/vloadbalancer/v2/createLoadBalancerInstance?responseFormatType=json',
                                            request_body)

        logger.info(f"[LoadBalancer 생성 성공]: {lb_name}")
        return response


# ---------------------------------------------------------
# Excel Export (BytesIO 반환)
# ---------------------------------------------------------
def export_lb_excel(auth_info: BaseAuthInfo, vpc_no, region_code="KR"):
    """
    LB/TG 정보를 엑셀로 생성하여 BytesIO 객체 반환
    """
    tg_response = get_tg(auth_info, vpc_no, region_code)
    tg_list = tg_response.get("getTargetGroupListResponse", {}).get("targetGroupList", [])

    rows = []
    for tg in tg_list:
        lb_info = tg.get("lbInfo", {})
        rows.append({
            "LB 명": lb_info.get("name", "-"),
            "네트워크": lb_info.get("network", "-"),
            "아이피": lb_info.get("ip", "-"),
            "타겟 그룹": tg.get("targetGroupName", "-"),
            "타겟그룹 프로토콜": tg.get("targetGroupProtocolType", {}).get("code", "-"),
            "타겟그룹 포트": tg.get("targetGroupPort", "-"),
            "타겟 대상": "\n".join(tg.get("serverNameList", [])) or "-"
        })

    df = pd.DataFrame(rows)
    output = io.BytesIO()

    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name="LB")
        worksheet = writer.sheets["LB"]

        # 스타일링
        for row in worksheet.iter_rows(min_row=1, max_row=worksheet.max_row, max_col=worksheet.max_column):
            for cell in row:
                cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
                cell.font = Font(size=10)

        # 열 너비 조정
        worksheet.column_dimensions['E'].width = 20
        worksheet.column_dimensions['F'].width = 15
        worksheet.column_dimensions['G'].width = 40

    output.seek(0)
    return output