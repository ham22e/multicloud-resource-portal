import time
from common.logger import logger
from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo
from ktc_service.ktc_util import get_server_name_map


def get_project_id(auth_info: KtcAuthInfo):
    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', '/nsm/v1/network')
    networks = response.get("data", []) if isinstance(response, dict) else []
    for net in networks:
        if net.get("refName") == "DMZ":
            return net.get("projectId")
    return None


def find_vm_id_by_name(auth_info: KtcAuthInfo, server_name: str) -> str:
    server_name_map = get_server_name_map(auth_info)
    for vm_id, name in server_name_map.items():
        if name == server_name:
            return vm_id

    raise Exception(f"VM('{server_name}')을 찾을 수 없습니다.")


# volume 이용 가능 여부 확인
def find_available_volume_id_by_name(auth_info: KtcAuthInfo, project_id: str, volume_name: str, timeout: int = 300,
                                     interval: int = 30) -> bool:
    api_manager = KtcAPIManager(auth_info)
    elapsed = 0

    while elapsed < timeout:
        response = api_manager.send_request('GET', f'/volume/{project_id}/volumes/detail')
        volumes = response.get("volumes", []) if isinstance(response, dict) else []

        for vol in volumes:
            if vol.get("name") == volume_name:
                status = vol.get("status", "")
                if status.lower() == "available":
                    logger.info(f"볼륨('{volume_name}') 상태: {status}")
                    return vol.get("id")
                else:
                    logger.info(f"볼륨('{volume_name}') 상태: {status}, 대기 중...")
                    break

        time.sleep(interval)
        elapsed += interval

    raise Exception(f"볼륨('{volume_name}')이 {timeout}초 이내에 'available' 상태가 되지 않았습니다.")


# ---------------------------------------------------------
# Volume 조회
# ---------------------------------------------------------
def get_volume(auth_info: KtcAuthInfo, project_id: str):
    try:
        api_manager = KtcAPIManager(auth_info)
        response = api_manager.send_request('GET', f'/volume/{project_id}/volumes/detail')

        volumes = response.get("volumes", []) if isinstance(response, dict) else []

        if not volumes:
            return response

        server_name_map = get_server_name_map(auth_info)

        # server_name 붙이기
        for vol in volumes:
            for attachment in vol.get("attachments", []):
                server_id = attachment.get("server_id")
                server_name = server_name_map.get(server_id, "-")
                attachment["server_name"] = server_name

        if isinstance(response, dict):
            response["volumes"] = volumes

        return response

    except Exception as e:
        raise Exception(f"{str(e)}")

# ---------------------------------------------------------
# Volume 생성
# ---------------------------------------------------------
def create_volume(auth_info: KtcAuthInfo, project_id: str, data: dict):
    availability_zone = data.get('availability_zone')
    volume_name = data.get('volume_name')
    volume_type = data.get('volume_type')
    volume_size = data.get('volume_size')

    if not volume_name or not volume_size:
        raise ValueError("필수 입력값(volume_name, volume_size)이 누락되었습니다.")

    api_manager = KtcAPIManager(auth_info)

    vol_resp = api_manager.send_request('GET', f'/volume/{project_id}/volumes/detail')
    existing_volumes = vol_resp.get("volumes", []) if isinstance(vol_resp, dict) else []
    if any(vol.get("name") == volume_name for vol in existing_volumes):
        raise ValueError(f"Volume({volume_name})은 이미 존재합니다.")

    request_body = {
        "volume": {
            "availability_zone": availability_zone,
            "name": volume_name,
            "volume_type": volume_type,
            "size": volume_size,
            "usage_plan_type": "monthly",
            "bootable": False
        }
    }

    response_data = api_manager.send_request('POST', f'/volume/{project_id}/volumes', request_body)

    logger.info(f"Volume 생성 요청 성공: {volume_name}")
    return response_data


# ---------------------------------------------------------
# Volume 연결
# ---------------------------------------------------------
def attach_volume(auth_info: KtcAuthInfo, project_id: str, data: dict):
    server_name = data.get('server_name')
    volume_name = data.get('volume_name')
    mount_point = data.get('device')

    if not server_name or not volume_name or not mount_point:
        raise ValueError("필수 입력값(server_name, volume_name, device)이 누락되었습니다.")

    # 서버 ID 확인
    server_id = find_vm_id_by_name(auth_info, server_name)

    # 연결 여부 확인
    volume_info_response = get_volume(auth_info, project_id)
    volumes = volume_info_response.get("volumes", [])

    for vol in volumes:
        if vol.get("name") == volume_name:
            attachments = vol.get("attachments", [])
            for attachment in attachments:
                if attachment.get("server_name") == server_name:
                    raise ValueError(f"볼륨('{volume_name}')은 서버('{server_name}')에 이미 연결되어 있습니다.")

    # 볼륨이 이용 가능(Available)한 상태인지 확인 후 ID 추출
    volume_id = find_available_volume_id_by_name(auth_info, project_id, volume_name)
    if not volume_id:
        raise ValueError(f"볼륨('{volume_name}')을 찾을 수 없거나 연결할 수 없는 상태입니다.")

    request_body = {
        "volumeAttachment": {
            "volumeId": volume_id,
            "device": mount_point
        }
    }

    api_manager = KtcAPIManager(auth_info)
    response_data = api_manager.send_request(
        'POST',
        f'/server/servers/{server_id}/os-volume_attachments',
        request_body
    )

    logger.info(f"볼륨('{volume_name}')이 VM('{server_name}')에 성공적으로 연결 요청되었습니다.")
    return response_data