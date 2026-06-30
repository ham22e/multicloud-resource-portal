# Naver Cloud Platform - LoadBalancer

from flask import Blueprint, request, send_file
from routes.ncp.guards import check_auth
from ncp_service.auth_info import get_auth_info
from common.response import success_response, error_response
from common.logger import logger

# 서비스 모듈
from ncp_service.lb import (
    get_lb, create_lb,
    get_tg, create_tg, connect_server_to_tg,
    export_lb_excel
)
# 서버 목록 조회용
from ncp_service.nas import get_nas_with_server

ncp_loadbalancer_api = Blueprint('ncp_loadbalancer_api', __name__)


# -------------------- Load Balancer --------------------

@ncp_loadbalancer_api.route('/lb/list', methods=['GET'])
def fetch_lb_list():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no:
        return error_response("VPC가 없습니다.", status=400)

    try:
        data = get_lb(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[LoadBalancer 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_loadbalancer_api.route('/lb/create', methods=['POST'])
def lb_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_lb(get_auth_info(), params)
        return success_response(data=result, message="LoadBalancer 생성 요청 완료")
    except ValueError as e:
        logger.error(f"[LoadBalancer 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[LoadBalancer 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Target Group --------------------
@ncp_loadbalancer_api.route('/tg/list', methods=['GET'])
def fetch_tg_list():
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no: return error_response("VPC가 없습니다.", status=400)

    try:
        data = get_tg(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[TargetGroup 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_loadbalancer_api.route('/tg/create', methods=['POST'])
def tg_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_tg(get_auth_info(), params)
        return success_response(data=result, message="Target Group 생성 완료")
    except ValueError as e:
        logger.error(f"[TargetGroup 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[TargetGroup 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_loadbalancer_api.route('/tg/server-list', methods=['GET'])
def fetch_tg_server_list():
    """ TG에 연결할 서버 목록 조회 """
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no:
        return error_response("VPC가 없습니다.", status=400)

    try:
        # 단순히 서버 목록 확인용
        data = get_nas_with_server(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[서버 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_loadbalancer_api.route("/tg/add-target", methods=["POST"])
def add_server_to_tg_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = connect_server_to_tg(get_auth_info(), params)
        return success_response(data=result, message="Target 추가 완료")
    except ValueError as e:
        logger.error(f"[TargetGroup 서버 연결 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[TargetGroup 서버 연결 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Export --------------------

@ncp_loadbalancer_api.route("/lb/export", methods=["POST"])
def lb_export_route():
    if err := check_auth(): return err
    vpc_no = request.form.get("vpcNo")
    region_code = request.form.get("regionCode", "KR")

    if not vpc_no: return error_response("VPC가 없습니다.", status=400)

    try:
        output = export_lb_excel(get_auth_info(), vpc_no, region_code)
        return send_file(
            output,
            download_name="lb_list.xlsx",
            as_attachment=True,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except Exception as e:
        logger.error(f"[LoadBalancer 엑셀 저장 실패]: {e}")
        return error_response(str(e), status=500)