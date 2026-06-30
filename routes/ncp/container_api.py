# Naver Cloud Platform - NKS

from flask import Blueprint, request
from ncp_service.auth_info import get_auth_info
from routes.ncp.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger
from ncp_service.nks import get_nks_list, create_nks

ncp_container_api = Blueprint('ncp_container_api', __name__)


# -------------------- NKS (Kubernetes) --------------------

@ncp_container_api.route('/nks/list', methods=['GET'])
def fetch_nks_list():
    if err := check_auth(): return err

    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_nks_list(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[NKS 목록 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_container_api.route('/nks/create', methods=['POST'])
def nks_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_nks(get_auth_info(), params)

        # NKS 생성은 오래 걸리거나 UUID를 반환하므로 결과 확인 필요
        if result and "uuid" in result:
            return success_response(data=result, message="NKS 클러스터 생성 요청 성공")
        elif result and "error" in result:
            return error_response(result["error"].get("message", "생성 실패"), status=400)

        return success_response(data=result)

    except ValueError as e:
        logger.error(f"[NKS 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[NKS 생성 실패]: {e}")
        return error_response(str(e), status=500)