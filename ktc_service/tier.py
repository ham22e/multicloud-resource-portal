from common.logger import logger
from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo


# ---------------------------------------------------------
# Tier 목록 조회
# ---------------------------------------------------------
def get_tier(ktc_auth_info: KtcAuthInfo):
    api_manager = KtcAPIManager(ktc_auth_info)
    response = api_manager.send_request('GET', '/nsm/v1/network?size=2000&networkType=ALL')

    return response


# ---------------------------------------------------------
# Tier 생성
# ---------------------------------------------------------
def create_tier(auth_info: KtcAuthInfo, params: dict):
    name = params.get('name')
    cidr = params.get('cidr')

    if not name or not cidr:
        raise ValueError("필수 입력값 누락 (name, cidr)")

    existing_tiers = get_tier(auth_info)
    existing_names = [t.get("refName") for t in existing_tiers.get("data", []) if "refName" in t]

    if name in existing_names:
        raise ValueError(f"Tier('{name}')는 이미 존재합니다.")

    detail = {
        "cidr": cidr,
        "startIp": params.get('startip'),
        "endIp": params.get('endip'),
        "lbStartIp": params.get('lbstartip'),
        "lbEndIp": params.get('lbendip'),
        "bmStartIp": params.get('bmstartip'),
        "bmEndIp": params.get('bmendip'),
        "iscsiStartIp": params.get('iscsistartip'),
        "iscsiEndIp": params.get('iscsiendip'),
        "gatewayIp": params.get('gateway')
    }

    missing_keys = [key for key, value in detail.items() if value in (None, "")]
    if missing_keys:
        raise ValueError(f"필수 입력값이 누락되었습니다. 누락된 항목: {missing_keys}")

    request_body = {
        "name": name,
        "type": "tier",
        "isCustom": True,
        "detail": detail
    }

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('POST', '/nsm/v1/network', request_body)

    if isinstance(response, dict):
        status = response.get("httpStatus")
        if status == 201 or response.get("status") == "success":
            logger.info(f"Tier 생성 성공: {name}")
            return response

        else:
            error_detail = response.get("detail", response.get("message", "Unknown Error"))
            raise ValueError(f"티어 생성 실패: {error_detail}")

    raise Exception(f"예상치 못한 응답 포맷: {response}")