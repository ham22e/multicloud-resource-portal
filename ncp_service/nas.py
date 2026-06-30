from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_server_id_map
from common.logger import logger


# ---------------------------------------------------------
# NAS 볼륨 목록 조회
# ---------------------------------------------------------
def get_nas(auth_info: BaseAuthInfo, region_code="KR"):
    """
    NAS 볼륨 인스턴스 목록 조회
    """
    api_manager = APIManager(auth_info)
    url = f'/vnas/v2/getNasVolumeInstanceList?responseFormatType=json&regionCode={region_code}'

    response = api_manager.send_request('GET', url)

    if not response or "getNasVolumeInstanceListResponse" not in response:
        return response

    nas_list = response['getNasVolumeInstanceListResponse'].get('nasVolumeInstanceList', [])
    if not nas_list:
        # logger.info("[NAS 조회 결과]: 0 건")
        return response

    # logger.info(f"[NAS 조회 결과]: {len(nas_list)} 건")
    return response


# ---------------------------------------------------------
# NAS 볼륨 생성
# ---------------------------------------------------------
def create_nas(auth_info: BaseAuthInfo, params: dict):
    """
    NAS 볼륨 생성
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    zone_code = params.get('zoneCode')
    volume_name = params.get('volumeName')
    volume_size = params.get('volumeSize')  # GB (최소 100GB ~ 20000GB)
    volume_allotment_protocol_type_code = params.get('volumeAllotmentProtocolTypeCode', 'NFS')  # NFS / CIFS

    # 옵션
    is_encrypted = params.get('isEncryptedVolume', False)
    if isinstance(is_encrypted, str):
        is_encrypted = is_encrypted.upper() in ["Y", "YES", "TRUE", "O"]

    is_protected = params.get('isReturnProtection', False)
    if isinstance(is_protected, str):
        is_protected = is_protected.upper() in ["Y", "YES", "TRUE", "O"]

    # 필수값 검증
    if not all([zone_code, volume_name, volume_size]):
        raise ValueError("필수 입력값 누락 (Zone, Name, Size)")

    # 중복 확인
    try:
        # 기존 NAS 목록 조회
        list_url = f'/vnas/v2/getNasVolumeInstanceList?responseFormatType=json&regionCode={region_code}'
        existing_res = api_manager.send_request('GET', list_url)

        if not existing_res or "getNasVolumeInstanceListResponse" not in existing_res:
            raise RuntimeError("NAS 목록 조회 실패로 인해 중복 확인을 할 수 없습니다.")

        nas_list = existing_res['getNasVolumeInstanceListResponse'].get('nasVolumeInstanceList', [])

        for nas in nas_list:
            full_name = nas.get('volumeName', '')

            # 언더바(_) 기준으로 잘라서 마지막 부분(사용자 지정 이름)만 추출
            if '_' in full_name:
                existing_user_name = full_name.split('_')[-1]
            else:
                existing_user_name = full_name

            # 입력한 이름과 비교
            if existing_user_name == volume_name:
                raise ValueError(f"NAS('{volume_name}')은(는) 이미 존재합니다. (기존 볼륨: {full_name})")

    except Exception as e:
        logger.error(f"[NAS 생성 실패]: {e}")
        raise e

    # Request Body 구성
    request_body = {
        "regionCode": region_code,
        "zoneCode": zone_code,
        "volumeName": volume_name,
        "volumeSize": int(volume_size),
        "volumeAllotmentProtocolTypeCode": volume_allotment_protocol_type_code,
        "isEncryptedVolume": is_encrypted,
        "isReturnProtection": is_protected,
    }

    # CIFS일 경우 추가 파라미터 처리
    if volume_allotment_protocol_type_code == "CIFS":
        user = params.get("cifsUserName")
        pw = params.get("cifsUserPassword")
        if not user or not pw:
            raise ValueError("CIFS 프로토콜은 사용자 이름과 비밀번호가 필요합니다.")
        request_body["cifsUserName"] = user
        request_body["cifsUserPassword"] = pw

    # API 호출
    response = api_manager.send_request('POST', '/vnas/v2/createNasVolumeInstance?responseFormatType=json',
                                        request_body)

    logger.info(f"[NAS 생성 결과]: {volume_name}")
    return response


# ---------------------------------------------------------
# [Helper] NAS 접근 제어(ACL) 설정을 위한 서버 조회
# ---------------------------------------------------------
def get_nas_with_server(auth_info: BaseAuthInfo, vpc_no, region_code="KR"):
    """
    NAS 설정을 위해 특정 VPC 내의 서버 목록 조회
    """
    api_manager = APIManager(auth_info)

    # 서버 목록 조회
    url = f'/vserver/v2/getServerInstanceList?responseFormatType=json&regionCode={region_code}&vpcNo={vpc_no}'
    response = api_manager.send_request('GET', url)

    return response

# ---------------------------------------------------------
# [Internal Helper] NAS 접근 제어 목록 조회
# ---------------------------------------------------------
def _get_nas_access_control_list(api_manager: APIManager, nas_volume_instance_no, region_code="KR"):
    """
    특정 NAS 볼륨의 접근 제어(ACL) 목록 조회
    """
    # GET 방식 호출
    url = f"/vnas/v2/getNasVolumeAccessControlRuleList?responseFormatType=json&regionCode={region_code}&nasVolumeInstanceNo={nas_volume_instance_no}"
    response = api_manager.send_request("GET", url)
    return response


# ---------------------------------------------------------
# 3. NAS 접근 제어(ACL) 추가
# ---------------------------------------------------------
def add_nas_access_control(auth_info: BaseAuthInfo, params: dict):
    """
    NAS 볼륨에 서버 접근 권한 추가
    - 이미 권한이 있는 서버는 제외하고, 없는 서버만 추가
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    nas_volume_instance_no = params.get("nasVolumeInstanceNo")
    access_control_rules = params.get("accessControlRules", [])

    if not nas_volume_instance_no or not access_control_rules:
        raise ValueError("NAS 번호와 접근 제어 규칙(서버 목록)이 필요합니다.")

    # 중복 체크
    final_rules_to_add = []  # 실제 API로 보낼 규칙
    skipped_server_ids = []  # 이미 존재해서 건너뛸 서버 ID

    try:
        # 기존 ACL 조회
        existing_res = _get_nas_access_control_list(api_manager, nas_volume_instance_no, region_code)

        existing_rules = []
        if existing_res and "getNasVolumeAccessControlRuleListResponse" in existing_res:
            existing_rules = existing_res["getNasVolumeAccessControlRuleListResponse"].get(
                "nasVolumeAccessControlRuleList", [])

        # 기존 서버 ID 집합
        existing_server_ids = {rule["serverInstanceNo"] for rule in existing_rules}

        # 요청된 규칙들을 확인하며 필터링
        for rule in access_control_rules:
            srv_no = rule.get("serverInstanceNo")

            if srv_no in existing_server_ids:
                skipped_server_ids.append(srv_no)  # 이미 있음 -> 스킵
            else:
                final_rules_to_add.append(rule)  # 없음 -> 추가 대상

    except Exception as e:
        logger.warning(f"ACL 기존 목록 조회 실패 (중복 검사 없이 전체 시도): {e}")
        final_rules_to_add = access_control_rules

    skipped_server_names = []

    if skipped_server_ids:
        try:
            name_to_id = get_server_id_map(auth_info, region_code) # {Name: ID}
            id_to_name = {v: k for k, v in name_to_id.items()}

            # 이름 변환 (맵에 없으면 ID 그대로 사용)
            skipped_server_names = [id_to_name.get(sid, str(sid)) for sid in skipped_server_ids]

            logger.info(f"이미 접근 권한이 있어 건너뛴 서버: {skipped_server_names}")

        except Exception as e:
            logger.warning(f"서버 이름 변환 실패: {e}")
            skipped_server_names = skipped_server_ids  # 실패 시 ID라도 반환


    # 추가할 대상이 하나도 없다면 API 호출 없이 종료
    if not final_rules_to_add:
        logger.info("선택한 모든 서버가 이미 NAS 접근 권한을 가지고 있습니다.")
        return {
            "success": True,
            "addNasVolumeAccessControlResponse": {
                "returnMessage": "선택한 모든 서버가 이미 권한을 보유하고 있어 변경 사항이 없습니다.",
                "returnCode": "0"
            }
        }

    # Request Body 구성
    request_body = {
        "regionCode": region_code,
        "nasVolumeInstanceNo": nas_volume_instance_no,
        "responseFormatType": "json"
    }

    # 규칙 추가 (Index는 1부터 순차적으로)
    for i, rule in enumerate(final_rules_to_add, start=1):
        request_body[f"accessControlRuleList.{i}.serverInstanceNo"] = rule["serverInstanceNo"]
        request_body[f"accessControlRuleList.{i}.writeAccess"] = rule.get("writeAccess", True)

    # API 호출
    response = api_manager.send_request('POST', '/vnas/v2/addNasVolumeAccessControl', request_body)

    # logger.info(f"[NAS ACL 추가 성공]")
    return response