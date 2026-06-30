# Naver Cloud Platform - Server

from flask import Blueprint, request, send_file
from routes.ncp.guards import check_auth
from ncp_service.auth_info import get_auth_info
from common.response import success_response, error_response
from common.logger import logger
import os
from common.file_manager import get_user_dir
# import urllib.parse

# 서비스 모듈
from ncp_service.acg import (
    get_acg_list, get_simple_acg_list, create_acg, get_acg_rule_list, add_acg_rule
)
from ncp_service.server import (
    fetch_and_save_server_spec, get_server_list, get_pub_ip, create_server,
    start_server_instances, stop_server_instances,
    export_server_excel_with_key
)

ncp_server_api = Blueprint('ncp_server_api', __name__)

# -------------------- Server Spec Update --------------------
@ncp_server_api.route('/update_server_specs', methods=['GET'])
def update_server_specs_route():
    if err := check_auth(): return err
    try:
        fetch_and_save_server_spec(get_auth_info())
        return success_response(message="서버 스펙 정보가 갱신되었습니다.")
    except Exception as e:
        logger.error(f"서버 스펙 저장 실패: {e}")
        return error_response(str(e), status=500)


# -------------------- ACG --------------------
@ncp_server_api.route('/acg/simple-list', methods=['GET'])
def fetch_simple_acg_list():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_simple_acg_list(get_auth_info(), region_code, vpc_no)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[ACG 간편 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/acg/list', methods=['GET'])
def fetch_acg_list():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_acg_list(get_auth_info(), region_code, vpc_no)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[ACG 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/acg/create', methods=['POST'])
def acg_create_route():
    if err := check_auth(): return err
    try:
        params = request.get_json()
        result = create_acg(get_auth_info(), params)
        return success_response(data=result, message="ACG 생성 완료")
    except ValueError as e:
        logger.error(f"[ACG 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[ACG 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/acg/rule/list', methods=['GET'])
def fetch_acg_rule_list_route():
    if err := check_auth(): return err

    # 파라미터 추출
    acg_no = request.args.get("acgNo")
    region_code = request.args.get("regionCode", "KR")
    rule_type = request.args.get("ruleType")  # INBOUND | OUTBOUND

    # 필수값 검증
    if not all([acg_no, rule_type]):
        return error_response("acgNo와 ruleType은 필수입니다.", code="MISSING_PARAMS", status=400)

    try:
        data = get_acg_rule_list(get_auth_info(), acg_no, rule_type, region_code)
        return success_response(data=data)

    except Exception as e:
        logger.error(f"[ACG Rule 조회 실패]: {e}")
        return error_response(str(e), status=500)

@ncp_server_api.route('/acg/add_inbound_rule', methods=['POST'])
def acg_inbound_rule_add_route():
    if err := check_auth(): return err

    # Body 데이터 추출 (List 형태)
    acg_data_list = request.get_json()

    # 입력값 검증
    if not acg_data_list or not isinstance(acg_data_list, list):
        return error_response("요청 데이터는 ACG 설정 목록(List)이어야 합니다.", code="INVALID_FORMAT", status=400)

    try:
        result = add_acg_rule(get_auth_info(), acg_data_list, direction="INBND")
        return success_response(data=result, message="Inbound Rule 추가 완료")
    except ValueError as e:
        logger.error(f"[Inbound Rule 추가 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Inbound Rule 추가 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/acg/add_outbound_rule', methods=['POST'])
def acg_outbound_rule_add_route():
    if err := check_auth(): return err

    acg_data_list = request.get_json()

    if not acg_data_list or not isinstance(acg_data_list, list):
        return error_response("요청 데이터는 ACG 설정 목록(List)이어야 합니다.", code="INVALID_FORMAT", status=400)

    try:
        # 서비스 호출 (Direction: OUTBOUND 고정)
        result = add_acg_rule(get_auth_info(), acg_data_list, direction="OTBND")
        return success_response(data=result, message="Outbound Rule 추가 완료")
    except ValueError as e:
        logger.error(f"[Outbound Rule 추가 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Outbound Rule 추가 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Server Management --------------------

@ncp_server_api.route('/vm/list', methods=['GET'])
def fetch_server_list_route():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no: return error_response("vpcNo 누락", status=400)

    try:
        data = get_server_list(get_auth_info(), vpc_no, region_code, include_ip=False)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Server 조회 실패]: {e}")
        return error_response(str(e), status=500)

@ncp_server_api.route('/ip/list', methods=['GET'])
def fetch_public_ip_list_route():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no: return error_response("vpcNo 누락", status=400)

    try:
        data = get_pub_ip(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Public IP 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/vm/create', methods=['POST'])
def server_create_route():
    if err := check_auth(): return err
    try:
        params = request.get_json()
        result = create_server(get_auth_info(), params)
        return success_response(data=result, message="Server 생성 완료")
    except ValueError as e:
        logger.error(f"[Server 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Server 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/vm/start', methods=['POST'])
def server_start_route():
    if err := check_auth(): return err
    try:
        data = request.get_json()
        server_nos = data.get("serverInstanceNoList", [])
        region_code = data.get("regionCode", "KR")

        result = start_server_instances(get_auth_info(), server_nos, region_code)
        return success_response(data=result, message="Server 시작 완료")
    except Exception as e:
        logger.error(f"[Server 시작 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route('/vm/stop', methods=['POST'])
def server_stop_route():
    if err := check_auth(): return err
    try:
        data = request.get_json()
        server_nos = data.get("serverInstanceNoList", [])
        region_code = data.get("regionCode", "KR")

        result = stop_server_instances(get_auth_info(), server_nos, region_code)
        return success_response(data=result, message="Server 정지 완료")

    except Exception as e:
        logger.error(f"[Server 정지 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_server_api.route("/vm/exportWithKey", methods=["POST"])
def export_with_key_route():
    if err := check_auth(): return err

    key_file = request.files.get("keyFile")
    vpc_no = request.form.get("vpcNo")
    region_code = request.form.get("regionCode")
    login_key_name = request.form.get("loginKeyName")
    server_ids = request.form.getlist("serverInstanceNoList")

    if not key_file or not vpc_no:
        return error_response("키 파일 또는 VPC 정보 누락", status=400)

    if not login_key_name:
        login_key_name = key_file.filename.rsplit(".", 1)[0]

    try:
        # 파일 내용 읽기
        key_content = key_file.read().decode("utf-8").replace("\r\n", "\n")

        output = export_server_excel_with_key(
            get_auth_info(),
            key_content,
            vpc_no,
            login_key_name,
            region_code,
            target_server_ids=server_ids
        )

        return send_file(
            output,
            download_name="server_list.xlsx",
            as_attachment=True,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except ValueError as e:
        logger.error(f"[Server 엑셀 저장 실패]: {e}")
        return error_response(str(e), status=404)
    except Exception as e:
        logger.error(f"[Server 엑셀 저장 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Key Management (NCP) --------------------
@ncp_server_api.route('/key/list', methods=['GET'])
def list_login_keys():
    """NCP - 서버에 임시 저장된 현재 사용자의 pem 키 목록 반환"""
    if err := check_auth(): return err

    user_id = request.headers.get('X-Account-Id', 'default_user')
    # user_id = urllib.parse.unquote(encoded_id)

    keys_dir = get_user_dir(user_id, "keys")
    key_list = []

    if os.path.exists(keys_dir):
        for file in os.listdir(keys_dir):
            if file.endswith(".pem"):
                key_list.append(file.replace(".pem", ""))

    return success_response(data={"keys": key_list})


@ncp_server_api.route('/key/download', methods=['GET'])
def download_login_key():
    """서버에 임시 저장된 pem 키 다운로드"""
    if err := check_auth(): return err

    key_name = request.args.get("keyName")
    if not key_name:
        return error_response("키 이름(keyName)이 필요합니다.", status=400)

    user_id = request.headers.get('X-Account-Id', 'default_user')
    # user_id = urllib.parse.unquote(encoded_id)

    keys_dir = get_user_dir(user_id, "keys")
    key_file_path = os.path.join(keys_dir, f"{key_name}.pem")

    if not os.path.exists(key_file_path):
        return error_response("요청한 키 파일을 서버에서 찾을 수 없거나 이미 만료/삭제되었습니다.", status=404)

    try:
        return send_file(
            key_file_path,
            as_attachment=True,
            download_name=f"{key_name}.pem",
            mimetype="application/x-pem-file"
        )
    except Exception as e:
        logger.error(f"[NCP 키 다운로드 실패]: {e}")
        return error_response(str(e), status=500)