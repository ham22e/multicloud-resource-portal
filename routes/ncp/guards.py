# 인증
from common.response import error_response
from ncp_service.auth_info import get_auth_info

# 인증 체크 가드 함수
def check_auth():
    """
    API 요청 시 로그인/활성 계정 여부(세션 기반 계정 선택) 확인
    로그인되지 않은 경우 에러 응답 반환, 로그인된 경우 None 반환
    """
    auth_info = get_auth_info()
    if not auth_info or not auth_info.access_key or not auth_info.secret_key:
        return error_response("로그인이 필요합니다.", code="UNAUTHORIZED", status=401)
    return None
