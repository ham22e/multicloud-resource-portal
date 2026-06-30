from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger


# ---------------------------------------------------------
# [Internal Helper] API 응답 검증
# ---------------------------------------------------------
def _validate_response(response, action_name="작업"):
    """
    API 응답의 returnCode/returnMessage를 확인하여 실패 시 예외 발생
    """
    if not response:
        raise RuntimeError(f"{action_name} 실패: 응답 없음")

    # returnCode/Message 확인
    return_code = response.get("returnCode")
    return_msg = response.get("returnMessage")

    if return_code is not None and str(return_code) != "0":
        raise ValueError(f"{action_name} 실패: {return_msg} (Code: {return_code})")

    # responseError 필드 확인
    if "responseError" in response:
        error_detail = response["responseError"].get("returnMessage", str(response["responseError"]))
        raise ValueError(f"{action_name} 실패: {error_detail}")

    return True

# ---------------------------------------------------------
# 인증서 목록 조회
# ---------------------------------------------------------
def get_certificate_list(auth_info: BaseAuthInfo):
    api_manager = APIManager(auth_info)

    url = "/api/v1/certificates?responseFormatType=json"

    response = api_manager.send_request("GET", url)

    # 로깅
    if response and "sslCertificateList" in response:
        count = len(response["sslCertificateList"])
        logger.info(f"[Certificate 조회 성공]: {count}건")
    else:
        logger.warning(f"[Certificate 조회 실패]: {response}")

    return response


# ---------------------------------------------------------
# 외부 인증서 등록 (Import)
# ---------------------------------------------------------
def import_certificate(auth_info: BaseAuthInfo, params: dict):
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    cert_name = params.get("certificateName")
    private_key = params.get("privateKey")
    public_key = params.get("publicKeyCertificate")
    chain_cert = params.get("certificateChain")

    if not all([cert_name, private_key, public_key, chain_cert]):
        raise ValueError("필수 입력값 누락 (이름, 개인키, 인증서, 체인)")

    request_body = {
        "certificateName": cert_name,
        "privateKey": private_key,
        "publicKeyCertificate": public_key,
        "certificateChain": chain_cert
    }

    url = "/api/v1/certificate/withExternal"

    response = api_manager.send_request("POST", url, request_body)

    logger.info(f"[Certificate 등록 성공]: {cert_name}")

    _validate_response(response, "인증서 등록")
    return response
