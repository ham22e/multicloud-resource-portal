from flask import jsonify
from common.logger import logger

def success_response(data=None, message="Success"):
    """
    성공 응답 표준 포맷
    """
    # 1. 응답 데이터 구성
    payload = {
        "success": True,
        "message": message,
        "data": data if data is not None else {}
    }

    # 2. [디버깅] 로그 출력
    # logger.info(f"[응답 성공]: {payload}")

    return jsonify(payload), 200

def error_response(message, code="ERROR", status=400, details=None):
    """
    실패 응답 표준 포맷
    """
    payload = {
        "success": False,
        "error": {
            "code": code,
            "message": message,
            "details": details
        }
    }

    # [디버깅] 로그 출력
    # logger.error(f"[응답 실패]: {payload}")

    return jsonify(payload), status