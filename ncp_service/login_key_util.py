import os
from filelock import FileLock
from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger
from flask import request
from common.file_manager import get_user_dir


# ---------------------------------------------------------
# 로그인 키 보장 (Ensure) -> 생성된 키 반환
# ---------------------------------------------------------
def ensure_login_key(auth_info: BaseAuthInfo, key_name: str) -> str:
    """
    NCP에 로그인 키가 존재하는지 확인합니다.
    - 존재하면: None 반환 (기존 키 사용)
    - 없으면: 신규 생성 후 Private Key 문자열 반환 (다운로드용)
    """
    # 동시성 제어를 위한 파일 락
    lock_path = os.path.join("/tmp", f"{key_name}.lock")
    user_id = request.headers.get('X-Account-Id', 'default_user')

    with FileLock(lock_path, timeout=10):
        # NCP 존재 여부 확인
        if _check_key_exists_in_ncp(auth_info, key_name):
            logger.info(f"[인증키] NCP에서 '{key_name}' 키 확인 완료. (기존 키 사용)")
            return None  # 이미 있으므로 다운로드 데이터 없음

        # 없으면 생성
        logger.info(f"[인증키] '{key_name}' 신규 생성 중...")
        private_key = _create_key_in_ncp(auth_info, key_name)

        if private_key:
            keys_dir = get_user_dir(user_id, "keys")
            key_file_path = os.path.join(keys_dir, f"{key_name}.pem")
            with open(key_file_path, "w", encoding="utf-8") as f:
                f.write(private_key)
            logger.info(f"[인증키] '{key_name}.pem' 서버 임시 저장 완료.")

        return private_key


# ---------------------------------------------------------
# [Internal] NCP 키 목록 조회
# ---------------------------------------------------------
def _check_key_exists_in_ncp(auth_info: BaseAuthInfo, key_name: str) -> bool:
    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', '/vserver/v2/getLoginKeyList?responseFormatType=json')

    if not response or "getLoginKeyListResponse" not in response:
        logger.warning("NCP 로그인 키 목록 조회 실패 또는 응답 없음")
        return False

    key_list = response["getLoginKeyListResponse"].get("loginKeyList", [])
    return any(k.get("keyName") == key_name for k in key_list)


# ---------------------------------------------------------
# [Internal] 키 생성 (키 값 반환)
# ---------------------------------------------------------
def _create_key_in_ncp(auth_info: BaseAuthInfo, key_name: str) -> str:
    api_manager = APIManager(auth_info)
    url = f'/vserver/v2/createLoginKey?responseFormatType=json&keyName={key_name}'

    response = api_manager.send_request('GET', url)

    resp_body = response.get("createLoginKeyResponse", {})
    return_code = resp_body.get("returnCode")
    return_msg = resp_body.get("returnMessage", "")

    if str(return_code) != "0":
        if "already exists" in return_msg.lower():
            logger.info(f"[인증키] '{key_name}'는 이미 존재합니다.")
            return None
        raise RuntimeError(f"인증키 생성 실패: {return_msg}")

    private_key = resp_body.get("privateKey")
    if not private_key:
        raise RuntimeError("키 생성 성공했으나 Private Key가 반환되지 않았습니다.")

    return private_key