from flask import Blueprint, request
from ktc_service.tier import get_tier, create_tier
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_tier_bp = Blueprint('ktc_tier', __name__)

# -------------------- Tier --------------------
@ktc_tier_bp.route('/list', methods=['GET'])
def fetch_tier_list():
    # 권한 체크
    if err := check_auth(): return err

    # 인증 정보 로드
    auth_info = get_ktc_auth_info()

    try:
        tier_data = get_tier(auth_info)
        return success_response(data=tier_data)

    except Exception as e:
        logger.error(f"[Tier 조회 실패]: {e}")
        return error_response(str(e), status=500)

@ktc_tier_bp.route('/create', methods=['POST'])
def tier_create():
    if err := check_auth(): return err

    auth_info = get_ktc_auth_info()
    data = request.get_json(silent=True)

    try:
        result = create_tier(auth_info, data)
        return success_response(data=result, message="Tier 생성 완료")

    except ValueError as e:
        logger.error(f"[Tier 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Tier 생성 실패]: {e}")
        return error_response(str(e), status=500)