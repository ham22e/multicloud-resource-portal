from ktc_service.auth_info import KtcAuthInfo
from ktc_service.api_manager import KtcAPIManager
from ktc_service.ktc_util import get_tier_map, get_image_map, get_flavor_map
from ktc_service.login_key import ensure_login_key
from common.logger import logger

# 이름 중복 검사용
def _check_server_exists(api_manager: KtcAPIManager, server_name: str) -> bool:
    response = api_manager.send_request("GET", "/server/servers/detail")
    servers = response.get("servers", []) if isinstance(response, dict) else []
    return any(srv.get("name") == server_name for srv in servers)

# ---------------------------------------------------------
# VM 조회
# ---------------------------------------------------------
def get_vm(auth_info: KtcAuthInfo):
    try:
        api_manager = KtcAPIManager(auth_info)
        response = api_manager.send_request('GET', '/server/servers/detail')
        return response

    except Exception as e:
        raise Exception(f"{str(e)}")


# ---------------------------------------------------------
# VM 생성
# ---------------------------------------------------------
def create_vm(ktc_auth_info: KtcAuthInfo, data: dict):
    zone = data.get('zone')
    tier = data.get('tier')
    name = data.get('name')
    os = data.get('os')

    try:
        vcpu = int(data.get('vcpu', 0))
        memory = int(data.get('memory', 0))
    except (TypeError, ValueError):
        raise ValueError("vcpu와 memory는 숫자 형식이어야 합니다.")

    os_type = data.get('os_type')
    os_size = data.get('os_size')
    private_ip = data.get('private_ip')
    key_name = data.get('key_name')

    tier_map = get_tier_map(ktc_auth_info)
    image_map = get_image_map(ktc_auth_info)
    flavor_map = get_flavor_map(ktc_auth_info)

    tier_id = tier_map.get(tier)
    if not tier_id:
        raise ValueError(f"해당 Tier('{tier}')가 없습니다.")

    image_id = image_map.get(os)
    if not image_id:
        raise ValueError(f"해당 Image('{os}')가 없습니다.")

    target_flavor_name = f"{vcpu}x{memory}.itl".lower()
    flavor_id = flavor_map.get(target_flavor_name)

    if not flavor_id:
        raise ValueError(f"{vcpu}vCPU / {memory}GB 메모리에 해당하는 Flavor가 없습니다.")

    api_manager = KtcAPIManager(ktc_auth_info)
    if _check_server_exists(api_manager, name):
        raise ValueError(f"Server('{name}')은 이미 존재합니다.")

    try:
        private_key = ensure_login_key(ktc_auth_info, key_name)
    except Exception as e:
        raise ValueError(f"로그인 키 확인 중 오류 발생 {str(e)}")

    # Body 구성
    block_device_list = [
        {
            "destination_type": "volume",
            "boot_index": 0,
            "source_type": "image",
            "volume_type": os_type,
            "volume_size": os_size,
            "uuid": image_id
        }
    ]

    request_body = {
        "server": {
            "name": name,
            "key_name": key_name,
            "flavorRef": flavor_id,
            "availability_zone": zone,
            "networks": [
                {
                    "uuid": tier_id,
                    "fixed_ip": private_ip
                }
            ],
            "block_device_mapping_v2": block_device_list
        }
    }

    response_data = api_manager.send_request('POST', '/server/servers', request_body)

    logger.info(f"VM 생성 요청 성공: {name}")

    if private_key:
        response_data["privateKey"] = private_key
        response_data["keyName"] = key_name

    return response_data
