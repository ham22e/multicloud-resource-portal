import json
from ktc_service.api_sender import KtcAPISender
from ktc_service.auth_info import KtcAuthInfo
from common.urls import kt_openapi
from common.logger import logger


class KtcAPIManager:
    def __init__(self, auth_info: KtcAuthInfo):
        self.auth_info = auth_info

    def _get_base_url(self, path):
        zone = self.auth_info.zone

        # if path.startswith('/loadbalancer') or path.startswith('/nc/'):
        #     return kt_lb_openapi.get(zone, kt_openapi.get(zone))

        return kt_openapi.get(zone, kt_openapi.get('default', kt_openapi.get('gd1')))

    def send_request(self, method, path, body=None):
        """
        API 요청 전송
        """
        try:
            self.auth_info.url = self._get_base_url(path)
            self.auth_info.req_path = path
            self.auth_info.http_body = body

            sender = KtcAPISender(self.auth_info)
            response = sender.make_request(method)

            if response is None:
                raise Exception("No response from KT Cloud API (Network Error)")

            clean_path = path.split('?')[0]
            full_url = f"{self.auth_info.url}{clean_path}"

            logger.info(f"[KTC API 요청] {method} {full_url} / Status: {response.status_code}")

            # 에러 처리 (400 이상)
            if response.status_code >= 400:
                error_msg = response.text
                try:
                    err_json = response.json()

                    # {"response": {"errortext": "..."}} 형태
                    if "response" in err_json and isinstance(err_json["response"], dict):
                        if "errortext" in err_json["response"]:
                            error_msg = err_json["response"]["errortext"]

                    # {"message": "..."} 형태
                    elif "message" in err_json:
                        error_msg = err_json["message"]

                    else:
                        error_msg = response.text

                except Exception:
                    error_msg = response.text

                raise Exception(f"{error_msg} (Status: {response.status_code})")

            # 성공 처리 (JSON 파싱)
            try:
                if not response.text:
                    return {}
                return response.json()
            except json.JSONDecodeError:
                # JSON이 아닌 경우 텍스트 반환
                return response.text

        except Exception as e:
            # logger.error(f"[KTC Manager Exception] {e}")
            raise e