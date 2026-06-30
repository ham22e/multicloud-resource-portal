# Naver Cloud Platform - Management

from flask import Blueprint, request, send_file, json
from routes.ncp.guards import check_auth
from ncp_service.auth_info import get_auth_info
from common.response import success_response, error_response
from common.logger import logger

# Cloud Insight 서비스 임포트
from ncp_service.cloudinsight import get_cloudinsight_daily_max, export_cloudinsight_excel

from ncp_service.subaccount import (
    get_subaccount_list,
    get_login_alias,
    set_login_alias,
    create_sub_account
)

# Certificate 서비스 임포트
from ncp_service.certificate import (
    get_certificate_list,
    import_certificate
)

ncp_management_api = Blueprint('ncp_management_api', __name__)


# -------------------- Cloud Insight --------------------
@ncp_management_api.route('/cloudinsight/daily-max', methods=['POST'])
def fetch_cloudinsight_daily_max_route():
    if err := check_auth(): return err

    try:
        params = request.get_json() or {}

        data = get_cloudinsight_daily_max(get_auth_info(), params)
        return success_response(data=data)

    except Exception as e:
        logger.error(f"[Cloud Insight 조회 실패]: {e}")

        return error_response(str(e), status=500)

@ncp_management_api.route('/cloudinsight/excel', methods=['POST'])
def export_cloudinsight_excel_route():
    if err := check_auth(): return err

    try:
        req_data = request.get_json()
        items = req_data.get("items", [])
        date_str = req_data.get("date", "data")

        if not items:
            return error_response("엑셀로 변환할 데이터가 없습니다.", status=400)

        # 엑셀 생성 (BytesIO 반환)
        output = export_cloudinsight_excel(items)

        return send_file(
            output,
            download_name=f"cloudinsight_{date_str}.xlsx",
            as_attachment=True,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        logger.error(f"[Cloud Insight 엑셀 다운로드 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Sub Account --------------------
@ncp_management_api.route('/subaccount/list', methods=['GET'])
def fetch_subaccount_list_route():
    if err := check_auth(): return err

    try:
        # 서비스 함수 호출
        data = get_subaccount_list(get_auth_info())
        return success_response(data={"items": data})
    except Exception as e:
        logger.error(f"[SubAccount 조회 실패]: {e}")
        return error_response(str(e), status=500)

@ncp_management_api.route("/subaccount/login-alias", methods=["GET"])
def fetch_login_alias_route():
    if err := check_auth(): return err

    try:
        data = get_login_alias(get_auth_info())
        return success_response(data=data)
    except Exception as e:
        return error_response(str(e), status=500)

@ncp_management_api.route("/subaccount/login-alias", methods=["POST"])
def login_alias_set_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = set_login_alias(get_auth_info(), params)
        return success_response(data=result, message="접속키 설정 완료")
    except ValueError as e:
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[접속키 설정 실패]: {e}")
        return error_response(str(e), status=500)

@ncp_management_api.route("/subaccount/create", methods=["POST"])
def sub_account_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_sub_account(get_auth_info(), params)
        return success_response(data=result, message="계정 생성 완료")
    except ValueError as e:
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[SubAccount 생성 실패]: {e}")

        err_msg = str(e)
        try:
            # 예외 메시지 안에 JSON 부분({ ... })이 포함되어 있다면 파싱 시도
            if "{" in err_msg and "}" in err_msg:
                # 단순 파싱 시도 (실제 환경에 맞춰 조정 필요)
                start = err_msg.find("{")
                end = err_msg.rfind("}") + 1
                json_str = err_msg[start:end]
                err_data = json.loads(json_str)
                if "message" in err_data:
                    err_msg = err_data["message"]
        except (ValueError, KeyError, TypeError):
            logger.debug("[Mgmt] 예외 메시지 JSON 파싱 실패 — 원본 메시지 사용")

        return error_response(err_msg, status=500)

# -------------------- Certificate Manager --------------------
@ncp_management_api.route('/certificate/list', methods=['GET'])
def fetch_certificate_list():
    if err := check_auth(): return err

    try:
        data = get_certificate_list(get_auth_info())
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Certificate 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_management_api.route('/certificate/import', methods=['POST'])
def certificate_import_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = import_certificate(get_auth_info(), params)
        return success_response(data=result, message="인증서 등록 요청 완료")
    except ValueError as e:
        logger.error(f"[Certificate 등록 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Certificate 등록 실패]: {e}")
        return error_response(str(e), status=500)
