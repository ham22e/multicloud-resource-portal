from ktc_service.auth_info import get_ktc_auth_info
from common.response import error_response


def check_auth():
    """
    현재 세션에 유효한 KTC 계정 정보가 있는지 확인합니다.
    없으면 401 에러 응답 객체를 반환하고, 있으면 None 반환
    """
    auth_info = get_ktc_auth_info()
    if auth_info is None:
        return error_response(
            "KT Cloud 계정 정보가 없거나 세션이 만료되었습니다.",
            code="UNAUTHORIZED",
            status=401

        )
    return None