# import urllib.parse
import os
from flask import Blueprint, request, send_file
from ktc_service.vm import get_vm, create_vm
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger
from common.file_manager import get_user_dir

ktc_server_bp = Blueprint('ktc_vm', __name__)

# -------------------- Server --------------------
@ktc_server_bp.route('/list', methods=['GET'])
def fetch_vm_list():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        vm_data = get_vm(auth_info)
        return success_response(data=vm_data)

    except Exception as e:
        logger.error(f"[VM 조회 실패]: {e}")
        return error_response(str(e), status=500)

@ktc_server_bp.route('/create', methods=['POST'])
def vm_create():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        result = create_vm(auth_info, data)
        return success_response(data=result, message="VM 생성 완료")

    except ValueError as e:
        logger.error(f"[VM 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)

    except Exception as e:
        logger.error(f"[VM 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Key Management (KTC) --------------------
@ktc_server_bp.route('/key/list', methods=['GET'])
def list_ktc_login_keys():
    """KTC - 서버에 임시 저장된 현재 사용자의 pem 키 목록 반환"""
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


@ktc_server_bp.route('/key/download', methods=['GET'])
def download_ktc_login_key():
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
        return error_response("요청한 KTC 키 파일을 서버에서 찾을 수 없거나 이미 만료/삭제되었습니다.", status=404)

    try:
        return send_file(
            key_file_path,
            as_attachment=True,
            download_name=f"{key_name}.pem",
            mimetype="application/x-pem-file"
        )
    except Exception as e:
        logger.error(f"[KTC 키 다운로드 실패]: {e}")
        return error_response(str(e), status=500)