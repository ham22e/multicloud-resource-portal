from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger


# ---------------------------------------------------------
# [Internal Helper] API 응답 검증
# ---------------------------------------------------------
def _validate_response(response, action_name="작업"):
    """
        API 응답을 검증하여 실패 시 예외를 발생시킵니다.
        Sub Account API 응답 예시: [{'success': False, 'message': '...'}]
        """
    if not response:
        raise RuntimeError(f"{action_name} 실패: 응답 없음")

    # 1. 응답이 리스트인 경우 (예: 정책 연결 결과)
    if isinstance(response, list):
        # 하나라도 실패(success: False)가 있으면 에러로 처리
        for item in response:
            if isinstance(item, dict) and item.get("success") is False:
                msg = item.get("message") or "알 수 없는 오류"
                raise ValueError(f"{msg}")
        return True

    # 2. 응답이 딕셔너리인 경우
    if isinstance(response, dict):
        # success 필드가 있는 경우
        if "success" in response and response["success"] is False:
            msg = response.get("message") or str(response)
            raise ValueError(f"{action_name} 실패: {msg}")

        # error 필드가 있는 경우 (기존 에러 포맷 대응)
        if "error" in response:
            error_obj = response["error"]
            error_msg = error_obj.get("message") if isinstance(error_obj, dict) else str(error_obj)
            raise ValueError(f"{action_name} 실패: {error_msg}")

    return True


# ---------------------------------------------------------
# [Internal Helper] 상세 정보 조회
# ---------------------------------------------------------
def _get_subaccount_detail(api_manager, sub_account_id):
    url = f"/api/v1/sub-accounts/{sub_account_id}?responseFormatType=json"
    response = api_manager.send_request("GET", url)
    return response


# ---------------------------------------------------------
# SubAccount 목록 조회
# ---------------------------------------------------------
def get_subaccount_list(auth_info: BaseAuthInfo):
    """
    SubAccount 목록 및 상세 정보 조회
    """
    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', '/api/v1/sub-accounts?responseFormatType=json')

    if not response or "items" not in response:
        logger.warning("[SubAccount] 목록 조회 실패 또는 데이터 없음")
        return []

    subaccount_list = response["items"]
    detailed_list = []

    # N+1 조회: 목록에 있는 각 계정의 상세 정보(정책 등)를 가져옴
    for item in subaccount_list:
        try:
            sub_account_id = item["subAccountId"]
            detail = _get_subaccount_detail(api_manager, sub_account_id)

            if detail:
                # 목록 정보와 상세 정보를 병합
                combined = {**item, **detail}
                detailed_list.append(combined)
            else:
                detailed_list.append(item)

        except Exception as e:
            logger.warning(f"SubAccount 상세 조회 실패 ({item.get('loginId')}): {e}")
            detailed_list.append(item)

    logger.info(f"[SubAccount] 총 {len(detailed_list)}건 조회 완료")
    return detailed_list


# ---------------------------------------------------------
# 로그인 접속키(Alias) 조회
# ---------------------------------------------------------
def get_login_alias(auth_info: BaseAuthInfo):
    api_manager = APIManager(auth_info)
    url = "/api/v1/login-alias?responseFormatType=json"
    response = api_manager.send_request("GET", url)
    return response


# ---------------------------------------------------------
# 로그인 접속키 설정
# ---------------------------------------------------------
def set_login_alias(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)

    alias_id = params.get("aliasId")
    if not alias_id:
        raise ValueError("접속키(aliasId)가 필요합니다.")

    request_body = {"loginAlias": alias_id}

    # PUT 요청
    response = api_manager.send_request("PUT", "/api/v1/sub-accounts/login-alias?responseFormatType=json", request_body)

    _validate_response(response, "접속키 설정")
    logger.info(f"[SubAccount] 접속키 설정 성공: {alias_id}")
    return response


# ---------------------------------------------------------
# SubAccount 생성
# ---------------------------------------------------------
def create_sub_account(auth_info: BaseAuthInfo, params: dict):
    """
    서브 계정 생성 및 정책 연결
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    account = params.get("account", {})
    policy_no_list = params.get("policyNo", [])

    login_id = account.get("loginId")
    name = account.get("name")
    email = account.get("email")

    if not all([login_id, name, email]):
        raise ValueError("필수 입력값 누락 (ID, 이름, 이메일)")

    # 계정 생성 요청 Body
    create_body = {
        "active": True,
        "loginId": login_id,
        "name": name,
        "email": email,
        "canConsoleAccess": account.get("canConsoleAccess", True),
        "canAPIGatewayAccess": account.get("canAPIGatewayAccess", False),
        "needPasswordGenerate": True,
        "needPasswordReset": True,
        "isMfaMandatory": True
    }

    # 계정 생성 API 호출

    create_res = api_manager.send_request("POST", "/api/v1/sub-accounts", create_body)
    _validate_response(create_res, "계정 생성")

    # ID 및 비밀번호 추출
    if "data" in create_res:
        data_block = create_res["data"]
    else:
        data_block = create_res

    subaccount_no = data_block.get("id")
    subaccount_password = data_block.get("generatedPassword")

    if not subaccount_no:
        raise RuntimeError(f"계정 생성 응답에 ID가 없습니다: {create_res}")

    logger.info(f"[SubAccount] 계정 생성 성공: {login_id} (ID: {subaccount_no})")

    # 정책 연결 (Optional)
    if policy_no_list:
        is_gov = getattr(auth_info, 'ncp_type', 'gov') == 'gov'

        filtered_policies = []
        for p_id in policy_no_list:
            p_id_str = str(p_id)

            # 1) 공공(Gov) 환경일 때
            if is_gov and p_id_str.startswith('56377a60'):
                logger.info(f"[SubAccount] 민간 환경 전용 정책 필터링")
                continue

            # 2) 민간(Pub) 환경일 때
            if not is_gov and p_id_str.startswith('d2336850'):
                logger.info(f"[SubAccount] 공공 환경 전용 정책 필터링")
                continue

            filtered_policies.append(p_id_str)

        # 필터링 후 연결할 정책이 있을 때 호출
        if filtered_policies:

            policy_body = {"policyIdList": filtered_policies}
            policy_url = f"/api/v1/sub-accounts/{subaccount_no}/policies"

            try:
                policy_res = api_manager.send_request("POST", policy_url, policy_body)

                # 응답 검증: 실패 시 예외 발생
                _validate_response(policy_res, "정책 연결")

                logger.info(f"[SubAccount] 정책 연결 성공 ({len(filtered_policies)}개)")

            except Exception as e:
                # 정책 연결 실패 시, 에러 발생
                error_msg = f"계정은 생성되었으나 정책 연결에 실패했습니다.({e})"

                # 필요 시 여기서 생성된 계정 삭제 로직 추가 가능
                # _delete_sub_account(api_manager, subaccount_no)
                raise RuntimeError(error_msg)

        else:
            logger.warning(f"[SubAccount] 필터링 결과, 현재 환경에 적용 가능한 정책 ID가 없습니다. (요청됨: {policy_no_list})")

    # 결과 반환
    return {
        "success": True,
        "id": subaccount_no,
        "password": subaccount_password,
        "loginId": login_id
    }