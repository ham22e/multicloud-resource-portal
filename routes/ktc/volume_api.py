from flask import Blueprint, request
from ktc_service.volume import get_volume, create_volume, attach_volume, get_project_id
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_volume_bp = Blueprint('ktc_volume', __name__)

# -------------------- Volume --------------------
@ktc_volume_bp.route('/list', methods=['GET'])
def fetch_volume_list():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    try:
        project_id = get_project_id(auth_info)
        if not project_id:
            return error_response("Project ID를 찾을 수 없습니다.", status=400)

        volume_data = get_volume(auth_info, project_id)
        return success_response(data=volume_data)

    except Exception as e:
        logger.error(f"[Volume 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_volume_bp.route('/create', methods=['POST'])
def volume_create():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        project_id = get_project_id(auth_info)
        if not project_id:
            return error_response("Project ID를 찾을 수 없습니다.", status=400)

        result = create_volume(auth_info, project_id, data)
        return success_response(data=result, message="Volume 생성 완료")

    except ValueError as e:
        logger.error(f"[Volume 생성 실패]: {e}")
        return error_response(str(e), status=400)
    except Exception as e:
        logger.error(f"[Volume 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_volume_bp.route('/attach', methods=['POST'])
def volume_attach():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        project_id = get_project_id(auth_info)
        if not project_id:
            return error_response("Project ID를 찾을 수 없습니다.", status=400)

        result = attach_volume(auth_info, project_id, data)
        return success_response(data=result, message="Volume 연결 완료")

    except ValueError as e:
        logger.error(f"[Volume 연결 실패]: {e}")
        return error_response(str(e), status=400)
    except Exception as e:
        logger.error(f"[Volume 연결 실패]: {e}")
        return error_response(str(e), status=500)