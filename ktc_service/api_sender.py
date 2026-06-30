import requests
from common.logger import logger
from common.http_client import get_session, DEFAULT_TIMEOUT
from ktc_service.api_token import KtcTokenManager


class KtcAPISender:
    def __init__(self, auth_info):
        self.auth_info = auth_info

    def make_request(self, method):
        # 토큰이 없으면 발급 시도
        if not self.auth_info.token:
            logger.info("KTC 토큰이 없어 발급을 시도합니다.")
            token_manager = KtcTokenManager(self.auth_info)

            if not token_manager.get_token():
                logger.error("토큰 발급 실패로 API 요청을 중단합니다.")
                return None

        # 요청 URL 및 헤더 구성
        full_path = f"{self.auth_info.url}{self.auth_info.req_path}"
        headers = {
            "X-Auth-Token": self.auth_info.token
        }

        data = self.auth_info.http_body if method in ['POST', 'PUT'] else None

        session = get_session()
        try:
            # API 호출
            response = session.request(method, url=full_path, headers=headers, json=data, timeout=DEFAULT_TIMEOUT)

            # 토큰 만료(401) 시 재발급 후 1회 재시도 로직
            if response.status_code == 401:
                logger.warning("KTC 토큰 만료(401). 재발급 후 재시도합니다.")
                token_manager = KtcTokenManager(self.auth_info)

                if token_manager.get_token():
                    headers["X-Auth-Token"] = self.auth_info.token
                    response = session.request(method, url=full_path, headers=headers, json=data, timeout=DEFAULT_TIMEOUT)

            return response

        except requests.exceptions.RequestException as e:
            logger.error(f"API 요청 실패: {e}")
            if e.response is not None:
                return e.response
            return None