import time
from common.logger import logger
from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo
from ktc_service.ktc_util import get_server_name_map, get_vm_name_map


# ---------------------------------------------------------
# LB ID 매핑 및 중복 검사
# ---------------------------------------------------------
def _get_lb_id_map(api_manager: KtcAPIManager) -> dict:
    response = api_manager.send_request('GET', '/loadbalancers')
    lbs = response.get("data", []) if isinstance(response, dict) else []
    return {lb.get("loadbalancerName"): lb.get("loadbalancerId") for lb in lbs if "loadbalancerName" in lb}

def _get_tier_id_map(api_manager: KtcAPIManager) -> dict:
    response = api_manager.send_request('GET', '/nsm/v1/network')
    networks = response.get("data", []) if isinstance(response, dict) else []

    return {net.get("networkName"): net.get("networkId") for net in networks if "networkName" in net and "networkId" in net}

def _check_duplicate_lb_name(api_manager: KtcAPIManager, name: str) -> bool:
    try:
        api_url = f"/loadbalancers/validate-name?loadbalancerName={name}"
        api_manager.send_request('GET', api_url)

        return False    # 중복이 아니므로 False

    except Exception as e:
        return True


def _find_service_ip(api_manager: KtcAPIManager, lb_name: str, timeout: int = 300, interval: int = 30) -> str:
    elapsed = 0
    while elapsed < timeout:
        response = api_manager.send_request('GET', '/loadbalancers')
        lbs = response.get("data", []) if isinstance(response, dict) else []

        for lb in lbs:
            if lb.get("loadbalancerName") == lb_name:
                service_ip = lb.get("serviceIp")
                if service_ip and service_ip != "-":
                    return service_ip
                else:
                    logger.info(f"LoadBalancer('{lb_name}') 생성 대기 중... 아직 서비스 IP 없음")
                    break

        time.sleep(interval)
        elapsed += interval
        logger.info(f"재시도... 경과 시간: {elapsed}초")

    raise Exception(f"LoadBalancer('{lb_name}')에 대한 서비스 IP를 {timeout}초 동안 조회하지 못했습니다.")


def _existing_servers_in_lb(api_manager: KtcAPIManager, lb_id: str):
    api_url = f"/loadbalancers/{lb_id}/servers"
    try:
        response = api_manager.send_request('GET', api_url)
        data_obj = response.get('data', {}) if isinstance(response, dict) else {}

        vms = data_obj.get('vm', []) if isinstance(data_obj, dict) else []

        return [
            (s.get("vmId"), s.get("publicPort", "-"))
            for s in vms
        ]

    except Exception as e:
        logger.warning(f"LoadBalancer('{lb_id}')에 연결된 서버 조회 실패: {e}")
        return []


# ---------------------------------------------------------
# Load Balancer 조회
# ---------------------------------------------------------
def get_lb(auth_info: KtcAuthInfo):
    try:
        api_manager = KtcAPIManager(auth_info)
        page = 1
        size = 50
        all_lbs = []

        while True:
            response = api_manager.send_request('GET', f'/loadbalancers?page={page}&size={size}')

            if not isinstance(response, dict):
                break

            lbs = response.get("data", [])
            all_lbs.extend(lbs)

            pagination = response.get("pagination", {})
            total = pagination.get("total", 0)

            if page * size >= total or not lbs:
                break

            page += 1

        return {"data": all_lbs}

    except Exception as e:
        raise Exception(f"{str(e)}")


# ---------------------------------------------------------
# 특정 LB에 연결된 서버 목록 상세 조회
# ---------------------------------------------------------
def get_lb_servers(auth_info: KtcAuthInfo, lb_id: str):
    try:
        api_manager = KtcAPIManager(auth_info)
        server_info = _existing_servers_in_lb(api_manager, lb_id)

        server_name_map = get_server_name_map(auth_info)

        server_names = [server_name_map.get(vm_id, "Unnamed") for vm_id, _ in server_info]
        public_ports = [port for _, port in server_info]

        return {
            "loadbalancerId": lb_id,
            "connected_servers": server_names,
            "public_ports": public_ports,
            "raw_server_info": [{"vmId": vm_id, "port": port} for vm_id, port in server_info]
        }

    except Exception as e:
        raise Exception(f"{str(e)}")


# ---------------------------------------------------------
# Load Balancer 생성
# ---------------------------------------------------------
def create_lb(auth_info: KtcAuthInfo, data: dict):
    tier = data.get('tier')
    name = data.get('name')
    service_ip = data.get('serviceip')
    service_port = data.get('serviceport')
    service_type = data.get('servicetype')
    loadbalancer_option = data.get('loadbalanceroption')
    healthcheck_type = data.get('healthchecktype')
    healthcheck_url = data.get('healthcheckurl')
    cipher_group_name = data.get('ciphergroupname')
    tls_v1 = data.get('tlsv1')
    tls_v11 = data.get('tlsv11')
    tls_v12 = data.get('tlsv12')

    if not name or not service_port or not tier:
        raise ValueError("필수 항목(name, service port, tier)이 누락되었습니다.")

    api_manager = KtcAPIManager(auth_info)

    # Tier ID 매핑
    lb_tier_map = _get_tier_id_map(api_manager)
    tier_id = lb_tier_map.get(tier)
    if not tier_id:
        raise ValueError(f"해당 Tier('{tier}')가 없습니다.")

    # LoadBalancer 이름 중복 검사
    if _check_duplicate_lb_name(api_manager, name):
        raise ValueError(f"LoadBalancer('{name}')는 이미 존재합니다.")

    # Request Body
    request_body = {
        "networkId": tier_id,
        "loadbalancerName": name,
        "servicePort": service_port,
        "serviceType": service_type,
        "loadbalancerOption": loadbalancer_option,
        "healthCheckType": healthcheck_type
    }

    if service_ip:
        lb_service_ip = _find_service_ip(api_manager, service_ip)
        request_body["serviceIp"] = lb_service_ip

    if healthcheck_url:
        request_body["healthCheckUrl"] = healthcheck_url

    if cipher_group_name and tls_v1 and tls_v11 and tls_v12:
        request_body.update({
            "cipherGroupName": cipher_group_name,
            "tlsv1": str(tls_v1).upper(),
            "tlsv11": str(tls_v11).upper(),
            "tlsv12": str(tls_v12).upper()
        })

    # API 호출
    response_data = api_manager.send_request('POST', '/loadbalancers', request_body)
    logger.info(f"LoadBalancer 생성 요청 성공: {name}")

    return response_data


# ---------------------------------------------------------
# Load Balancer 서버 연결
# ---------------------------------------------------------
def attach_lb(auth_info: KtcAuthInfo, data: dict):
    lb_name = data.get("loadbalancername")
    lb_service_type = data.get("servicetype")
    server_name = data.get("server")
    server_port = data.get("port")
    server_type = data.get("type")

    if not lb_name or not server_name or not server_port:
        raise ValueError("필수 항목(loadbalancername, server, port)이 누락되었습니다.")

    if str(server_name).strip() == '-' or str(server_port).strip() == '-':
        return {"success": True, "message": "무시된 요청(server 또는 port가 '-' 값임)"}

    api_manager = KtcAPIManager(auth_info)

    # LB ID 가져오기
    lb_map = _get_lb_id_map(api_manager)
    lb_id = lb_map.get(lb_name)
    if not lb_id:
        raise ValueError(f"LoadBalancer('{lb_name}')가 없습니다.")

    # Server ID & IP 매핑
    server_id_map = {name: s_id for s_id, name in get_server_name_map(auth_info).items()}
    server_id = server_id_map.get(server_name)
    if not server_id:
        raise ValueError(f"VM('{server_name}')에 해당하는 ID가 없습니다.")

    server_ip_map = {name: ip for ip, name in get_vm_name_map(auth_info, include_lb=False).items()}
    server_ip = server_ip_map.get(server_name)
    if not server_ip:
        raise ValueError(f"VM('{server_name}')에 해당하는 IP가 없습니다.")

    # 중복 연결 체크
    existing_servers = _existing_servers_in_lb(api_manager, lb_id)
    if any(vm_id == server_id for vm_id, _ in existing_servers):
        raise ValueError(f"해당 VM('{server_name}')은 LoadBalancer('{lb_name}')에 이미 연결되어 있습니다.")

    # API 호출
    request_body = {
        "vmId": server_id,
        "ipAddress": server_ip,
        "publicPort": server_port
    }

    if lb_service_type and lb_service_type.strip().upper() == "HTTPS":
        request_body["serviceType"] = server_type

    api_url = f"/loadbalancers/{lb_id}/servers"

    response_data = api_manager.send_request('POST', api_url, request_body)
    logger.info(f"LoadBalancer('{lb_name}')에 서버('{server_name}') 연결 성공")

    return response_data