import time
from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_server_id_map
from common.logger import logger


# ---------------------------------------------------------
# [Internal Helper] Block Storage ID 조회
# ---------------------------------------------------------
def _get_block_storage_id_map(api_manager, region_code):
    """
    Region 내의 모든 Block Storage 조회
    """
    url = f'/vserver/v2/getBlockStorageInstanceList?responseFormatType=json&regionCode={region_code}'
    response = api_manager.send_request('GET', url)

    id_map = {}
    if response and "getBlockStorageInstanceListResponse" in response:
        storage_list = response["getBlockStorageInstanceListResponse"].get("blockStorageInstanceList", [])
        for st in storage_list:
            id_map[st["blockStorageName"]] = st["blockStorageInstanceNo"]

    return id_map


# ---------------------------------------------------------
# [Internal Helper] 상태 대기 (생성 완료 대기)
# ---------------------------------------------------------
def _wait_for_storage_ready(api_manager, storage_no, region_code, timeout=300, interval=5):
    """
    스토리지가 'detached' (연결 가능) 상태가 될 때까지 대기
    """
    elapsed = 0
    while elapsed < timeout:
        url = f'/vserver/v2/getBlockStorageInstanceDetail?responseFormatType=json&regionCode={region_code}&blockStorageInstanceNo={storage_no}'
        response = api_manager.send_request('GET', url)

        storages = response.get("getBlockStorageInstanceDetailResponse", {}).get("blockStorageInstanceList", [])

        if not storages:
            return False, "스토리지 정보를 찾을 수 없습니다."

        storage = storages[0]
        status_code = storage["blockStorageInstanceStatus"]["code"].lower()
        status_name = storage["blockStorageInstanceStatusName"].lower()

        # 연결 가능 상태: CREAT(생성됨) & DETACHED(미연결)
        if status_code == "creat" and status_name == "detached":
            return True, None

        # 이미 연결된 상태
        if status_name == "attached":
            return False, "이미 다른 서버에 연결되어 있습니다."

        # 생성 중이거나 다른 상태 -> 대기
        logger.info(f"스토리지 대기 중... ({elapsed}s) - Status: {status_name}")
        time.sleep(interval)
        elapsed += interval

    return False, f"스토리지 준비 시간 초과 ({timeout}초)"


# ---------------------------------------------------------
# Block Storage 목록 조회
# ---------------------------------------------------------
def get_block_storage(auth_info: BaseAuthInfo, region_code="KR"):
    """
    Block Storage 목록 조회
    """
    api_manager = APIManager(auth_info)

    # 스토리지 목록 API 호출
    url = f'/vserver/v2/getBlockStorageInstanceList?responseFormatType=json&regionCode={region_code}'
    response = api_manager.send_request('GET', url)

    if not response or "getBlockStorageInstanceListResponse" not in response:
        return response

    storage_list = response["getBlockStorageInstanceListResponse"].get("blockStorageInstanceList", [])
    if not storage_list:
        # logger.info("[Block Storage 조회]: 0건")
        return response

    # 서버 이름 매핑 ({Name: ID} -> {ID: Name})
    try:
        name_to_id = get_server_id_map(auth_info, region_code)
        id_to_name = {v: k for k, v in name_to_id.items()}
    except Exception:
        id_to_name = {}

    # 매핑 적용
    for storage in storage_list:
        server_no = storage.get("serverInstanceNo")
        if server_no:
            storage["serverInstanceName"] = id_to_name.get(server_no, f"Unknown({server_no})")
        else:
            storage["serverInstanceName"] = None

    # logger.info(f"[Block Storage 조회]: {len(storage_list)}건")
    return response


# ---------------------------------------------------------
# Block Storage 생성
# ---------------------------------------------------------
def create_block_storage(auth_info: BaseAuthInfo, params: dict):
    """
    Block Storage 생성
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    zone_code = params.get('zoneCode')
    name = params.get('blockStorageName')
    volume_type = params.get('blockStorageVolumeTypeCode')
    size = params.get('blockStorageSize')  # GB

    # 필수값 검증
    if not all([zone_code, name, volume_type, size]):
        raise ValueError("필수 입력값 누락 (Zone, Name, Type, Size)")

    # 중복 확인
    current_storages = _get_block_storage_id_map(api_manager, region_code)
    if name in current_storages:
        raise ValueError(f"Block Storage('{name}')이 이미 존재합니다.")

    # Request Body 구성
    request_params = {
        "regionCode": region_code,
        "zoneCode": zone_code,
        "blockStorageName": name,
        "blockStorageVolumeTypeCode": volume_type,
        "blockStorageSize": int(size),
        "responseFormatType": "json"
    }

    # API 호출
    query_string = "&".join(f"{key}={val}" for key, val in request_params.items())
    url = f"/vserver/v2/createBlockStorageInstance?{query_string}"

    response = api_manager.send_request('GET', url)

    # 에러 처리
    if response and "responseError" in response:
        msg = response["responseError"].get("returnMessage", "Unknown Error")
        raise ValueError(f"생성 실패: {msg}")

    logger.info(f"[Block Storage 생성 성공]: {name}")
    return response


# ---------------------------------------------------------
# Block Storage 연결 (Attach)
# ---------------------------------------------------------
def attach_block_storage(auth_info: BaseAuthInfo, params: dict):
    """
    Block Storage를 서버에 연결
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    storage_name = params.get('blockStorageName')
    server_name = params.get('serverName')

    if not storage_name or not server_name:
        raise ValueError("스토리지 이름과 서버 이름이 필요합니다.")

    # 2. ID 조회
    # 서버 ID
    server_map = get_server_id_map(auth_info, region_code)  # {Name: ID}
    server_no = server_map.get(server_name)
    if not server_no:
        raise ValueError(f"서버('{server_name}')를 찾을 수 없습니다.")

    # 스토리지 ID
    storage_map = _get_block_storage_id_map(api_manager, region_code)
    storage_no = storage_map.get(storage_name)
    if not storage_no:
        raise ValueError(f"스토리지('{storage_name}')를 찾을 수 없습니다.")

    # 상태 체크 (연결 가능할 때까지 대기)
    is_ready, err_msg = _wait_for_storage_ready(api_manager, storage_no, region_code)
    if not is_ready:
        raise ValueError(f"연결 불가: {err_msg}")

    # 연결 요청
    request_params = {
        "regionCode": region_code,
        "blockStorageInstanceNo": storage_no,
        "serverInstanceNo": server_no,
        "responseFormatType": "json"
    }

    query_string = "&".join(f"{key}={val}" for key, val in request_params.items())
    url = f"/vserver/v2/attachBlockStorageInstance?{query_string}"

    response = api_manager.send_request('GET', url)

    if response and "responseError" in response:
        msg = response["responseError"].get("returnMessage", "Unknown Error")
        raise ValueError(f"연결 실패: {msg}")

    logger.info(f"[Block Storage 연결 성공]: {storage_name} -> {server_name}")
    return response