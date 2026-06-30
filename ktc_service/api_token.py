import json
from flask import session
from common.urls import kt_openapi
from common.logger import logger
from common.http_client import get_session, DEFAULT_TIMEOUT


class KtcTokenManager:
    def __init__(self, auth_info):
        self.auth_info = auth_info

    def get_token(self):
        """
        토큰 발급 요청 (존별 URL 사용)
        """
        zone = self.auth_info.zone
        base_url = kt_openapi.get(zone, kt_openapi.get('gd1'))
        token_url = f"{base_url}/identity/auth/tokens"

        auth_request = {
            "auth": {
                "identity": {
                    "methods": ["password"],
                    "password": {
                        "user": {
                            "domain": {
                                "id": "default"
                            },
                            "name": self.auth_info.user_id,
                            "password": self.auth_info.password
                        }
                    }
                },
                "scope": {
                    "project": {
                        "domain": {
                            "id": "default"
                        },
                        "name": self.auth_info.user_id
                    }
                }
            }
        }

        try:
            response = get_session().post(
                token_url,
                data=json.dumps(auth_request),
                headers={"Content-Type": "application/json"},
                timeout=DEFAULT_TIMEOUT,
            )

            if response.status_code == 201:
                token = response.headers.get("X-Subject-Token")
                expires_at = response.json().get("token", {}).get("expires_at")

                # AuthInfo에 토큰 저장
                self.auth_info.token = token

                session['ktc_token'] = token
                session['ktc_token_expires_at'] = expires_at
                session.modified = True

                logger.info(f"KTC 토큰 발급 성공 (Expires: {expires_at})")
                return token
            else:
                logger.error(f"KTC 토큰 발급 실패: {response.status_code} - {response.text}")
                return None

        except Exception as e:
            logger.error(f"KTC 토큰 요청 중 예외 발생: {e}")
            return None