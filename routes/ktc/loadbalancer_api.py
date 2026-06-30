from flask import Blueprint, request
from ktc_service.loadbalancer import get_lb, get_lb_servers, create_lb, attach_lb
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_lb_bp = Blueprint('ktc_lb', __name__)


# -------------------- LoadBalancer --------------------
@ktc_lb_bp.route('/list', methods=['GET'])
def fetch_lb_list():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        lb_data = get_lb(auth_info)
        return success_response(data=lb_data)

    except Exception as e:
        logger.error(f"[LB 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_lb_bp.route('/servers', methods=['GET'])
def fetch_lb_server_list():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    lb_id = request.args.get('loadbalancerId')

    try:
        server_data = get_lb_servers(auth_info, lb_id)
        return success_response(data=server_data)

    except Exception as e:
        logger.error(f"[LB 연결 서버 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_lb_bp.route('/create', methods=['POST'])
def lb_create():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        result = create_lb(auth_info, data)
        return success_response(data=result, message="LB 생성 완료")

    except ValueError as e:
        logger.error(f"[LB 생성 실패]: {e}")
        return error_response(str(e), status=400)
    except Exception as e:
        logger.error(f"[LB 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_lb_bp.route('/attach', methods=['POST'])
def lb_attach():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        result = attach_lb(auth_info, data)
        return success_response(data=result, message="서버 연결 완료")

    except ValueError as e:
        logger.error(f"[LB 연결 실패]: {e}")
        return error_response(str(e), status=400)
    except Exception as e:
        logger.error(f"[LB 연결 실패]: {e}")
        return error_response(str(e), status=500)