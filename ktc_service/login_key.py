from common.logger import logger
from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo


def ensure_login_key(auth_info: KtcAuthInfo, key_name: str) -> str:
    """
    KTC에 로그인 키가 존재하는지 확인합니다.
    - 존재하면: None 반환 (기존 키 사용)
    - 없으면: 신규 생성 후 Private Key 문자열 반환 (다운로드용)
    """
    if not key_name:
        raise ValueError(f"키 이름({key_name})이 누락되었습니다.")

    api_manager = KtcAPIManager(auth_info)

    response = api_manager.send_request('GET', '/server/os-keypairs')
    keypairs = response.get("keypairs", []) if isinstance(response, dict) else []

    # 키 존재 여부 확인
    key_exists = any(kp.get("keypair", {}).get("name") == key_name for kp in keypairs)

    if key_exists:
        logger.info(f"[인증키] '{key_name}' 키 확인 완료. (기존 키 사용)")
        return None

    # 키가 없으면 새로 생성
    logger.info(f"[인증키] '{key_name}' 신규 생성 중...")
    request_body = {
        "keypair": {
            "name": key_name
        }
    }

    create_resp = api_manager.send_request('POST', '/server/os-keypairs', request_body)

    if not isinstance(create_resp, dict) or "keypair" not in create_resp:
        raise Exception("키 생성 응답 포맷이 올바르지 않습니다.")

    private_key = create_resp["keypair"].get("private_key")

    if not private_key:
        raise Exception("키 생성은 성공했으나 Private Key가 반환되지 않았습니다.")

    logger.info(f"로그인 키('{key_name}') 생성 완료")

    return private_key