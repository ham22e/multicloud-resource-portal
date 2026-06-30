import json
import xmltodict
from ncp_service.api_sender import APISender
from ncp_service.auth_info import BaseAuthInfo
from common.urls import *
from common.logger import logger


class APIManager:
    def __init__(self, auth_info: BaseAuthInfo):
        self.auth_info = auth_info
        self.default_url = None
        self.set_base_url()

    def set_base_url(self):
        """NCP 타입에 따라 URL 설정"""
        if not self.auth_info.url:
            ncp_type = getattr(self.auth_info, 'ncp_type', 'gov')
            self.auth_info.url = ncp_gov if ncp_type == 'gov' else ncp_pub

        if self.default_url is None:
            self.default_url = self.auth_info.url

    def reset_base_url(self):
        if self.default_url:
            self.auth_info.url = self.default_url
        else:
            self.set_base_url()

    def _handle_url_override(self, path):
        """API 경로에 따른 URL 변경 로직 분리"""
        ncp_type = getattr(self.auth_info, 'ncp_type', 'gov')

        if "/vnks/" in path:
            self.auth_info.url = ncp_gov_k8s if ncp_type == 'gov' else ncp_pub_k8s
        elif "cw" in path:
            self.auth_info.url = ncp_gov_cloudinsight if ncp_type == 'gov' else ncp_pub_cloudinsight
        elif any(keyword in path for keyword in ["sub-accounts", "login-alias"]):
            self.auth_info.url = ncp_gov_subaccount if ncp_type == 'gov' else ncp_pub_subaccount
        elif "certificate" in path:
            self.auth_info.url = ncp_gov_certificate if ncp_type == 'gov' else ncp_pub_certificate

    def send_request(self, method, path, body=None):
        """
        API 요청 처리
        """
        try:
            self.reset_base_url()   # 매 요청 시작 시 URL을 기본값으로 초기화
            self._handle_url_override(path)  # URL 변경 로직 분리 호출

            self.auth_info.method = method
            self.auth_info.req_path = path
            self.auth_info.http_body = body

            sender = APISender(self.auth_info)
            response = sender.make_request(method)

            # 응답이 없는 경우
            if response is None:
                raise Exception("No response from API (Network Error)")

            # 1. 요청 시작 로그
            clean_path = path.split('?')[0]
            full_url = f"{self.auth_info.url}{clean_path}"

            logger.info(f"[NCP API 요청] {method} {full_url} / Status: {response.status_code}")

            # 재시도 후에도 429면 한도 초과가 지속되는 것 → 튜닝 신호로 경고
            if response.status_code == 429:
                logger.warning(
                    f"[NCP 429] 호출 한도 초과(throttled): {method} {clean_path} "
                    f"— NCP_API_RATE_PER_SEC를 낮추세요"
                )

            # URL 복원
            if "certificate" in path:
                self.reset_base_url()

            # 2. API 호출 실패 (400 이상)
            if response.status_code >= 400:
                error_msg = response.text
                try:
                    err_json = response.json()
                    # NCP 표준 에러 메시지 추출 시도
                    if 'responseError' in err_json:
                        error_msg = err_json['responseError'].get('returnMessage', error_msg)
                    elif 'error' in err_json:
                        error_msg = err_json['error'].get('message', error_msg)
                except (ValueError, KeyError, TypeError, AttributeError):
                    logger.debug("[Manager] 에러 응답 JSON 파싱 실패 — 원본 텍스트 사용")

                # [디버깅용] 필요 시 주석 해제
                # logger.error(f"[Manager] API Error: {error_msg} (Status: {response.status_code})")

                raise Exception(f"{error_msg} (Status: {response.status_code})")

            # 3. API 호출 성공 (200 OK 등)
            try:
                # JSON 응답이면 Dict 반환
                return response.json()
            except json.JSONDecodeError:
                try:
                    data_dict = xmltodict.parse(response.text)
                    return json.loads(json.dumps(data_dict))
                except Exception:
                    return response.text

        except Exception as e:
            # [디버깅용] 예상치 못한 파이썬 레벨 에러 시 주석 해제
            if "Status:" not in str(e):
                logger.error(f"[Manager] Exception: {e}")

            raise e  # 예외를 상위로 던져서 라우터가 처리하게 함