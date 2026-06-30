from flask import Blueprint
from ktc_service.public_ip import get_public_ip, create_public_ip
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_pub_ip_bp = Blueprint('ktc_pub_ip', __name__)

# -------------------- Public IP --------------------
@ktc_pub_ip_bp.route('/list', methods=['GET'])
def fetch_public_ip_list():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        pub_ip_data = get_public_ip(auth_info)
        return success_response(data=pub_ip_data)

    except Exception as e:
        logger.error(f"[Public IP 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_pub_ip_bp.route('/create', methods=['POST'])
def public_ip_create():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        result = create_public_ip(auth_info)
        return success_response(data=result, message="Public IP 생성 완료")

    except Exception as e:
        logger.error(f"[Public IP 생성 실패]: {e}")
        return error_response(str(e), status=500)