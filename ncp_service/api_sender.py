import hashlib
import hmac
import base64
import time
import requests
import json
from common.logger import logger
from common.http_client import get_session, DEFAULT_TIMEOUT
from common.rate_limiter import acquire_ncp

class APISender:
    def __init__(self, auth_info):
        self.auth_info = auth_info

    def make_request(self, http_method):
        req_path = self.auth_info.req_path
        base_url = self.auth_info.url

        full_path = base_url + req_path
        timestamp = self.get_timestamp()

        # JSON 요청이 필요한 API 경로 지정
        is_json_request = "/vnks/" in req_path or "/api/" in req_path

        # JSON 요청이면 `application/json`, 그렇지 않으면 `application/x-www-form-urlencoded`
        content_type = "application/json" if is_json_request else "application/x-www-form-urlencoded"

        header = {
            'Content-Type': content_type,
            'x-ncp-apigw-timestamp': timestamp,
            'x-ncp-iam-access-key': self.auth_info.access_key,
            'x-ncp-apigw-api-key': self.auth_info.api_key,
            'x-ncp-apigw-signature-v2': self.make_signature(timestamp)
        }

        # POST/PUT 요청 시 데이터 전송
        data = self.auth_info.http_body if http_method in ['POST', 'PUT'] else None

        # print(f"Request Body: {data}")  # 전송되는 body 출력 (디버깅용)

        # NCP rate limit 준수: access_key별 token-bucket으로 호출 속도를 조절한다.
        # (기존의 무조건 time.sleep(1)을 대체 — 한도 근처일 때만 대기)
        acquire_ncp(self.auth_info.access_key)

        session = get_session()
        try:
            if is_json_request:
                response = session.request(http_method, url=full_path, headers=header, json=data, timeout=DEFAULT_TIMEOUT)
            else:
                response = session.request(http_method, url=full_path, headers=header, data=data, timeout=DEFAULT_TIMEOUT)

            if response.status_code >= 400:
                # logger.error(f"API 요청 실패: {response.status_code} - {response.text}")
                return response

        except requests.exceptions.RequestException as e:
            # logger.error(f"네트워크 오류: {e}")

            if e.response is not None:
                # logger.error(f"응답 내용: {e.response.text}")
                return e.response

            return None

        return response

    @staticmethod
    def get_timestamp():
        return str(int(time.time() * 1000))

    def make_signature(self, timestamp):
        secret_key_bytes = bytes(self.auth_info.secret_key, 'UTF-8')

        method = self.auth_info.method
        uri = self.auth_info.req_path

        message = f"{method} {uri}\n{timestamp}\n{self.auth_info.access_key}"
        message = bytes(message, 'UTF-8')

        signing_key = base64.b64encode(hmac.new(secret_key_bytes, message, digestmod=hashlib.sha256).digest())

        return signing_key