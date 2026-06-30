from flask import Blueprint
from ktc_service.firewall import get_firewall
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_fw_bp = Blueprint('ktc_firewall', __name__)


# ---------------------------------------------------------
# Firewall 조회
# ---------------------------------------------------------
@ktc_fw_bp.route('/list', methods=['GET'])
def fetch_fw_list():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        fw_data = get_firewall(auth_info)
        return success_response(data=fw_data)

    except Exception as e:
        logger.error(f"[Firewall 조회 실패]: {e}")
        return error_response(str(e), status=500)