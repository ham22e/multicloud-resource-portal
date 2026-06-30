# Naver Cloud Platform - VPC

from flask import Blueprint, request, jsonify
from routes.ncp.guards import check_auth
from common.logger import logger  # Logger

# 서비스 함수들 임포트
from ncp_service.auth_info import get_auth_info
from ncp_service.vpc import get_vpc, create_vpc, get_region_list
from ncp_service.subnet import get_subnet, create_subnet
from ncp_service.nacl import get_nacl, create_nacl
from ncp_service.natgw import get_natgw, create_natgw, add_route_to_private_table

from common.response import success_response, error_response

ncp_network_api = Blueprint('ncp_network_api', __name__)


# -------------------- Region --------------------
@ncp_network_api.route('/region/list', methods=['GET'])
def fetch_region_list():
    if err := check_auth(): return err
    try:
        data = get_region_list(get_auth_info())
        return success_response(data=data)

    except Exception as e:
        logger.error(f"[Region 조회 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- VPC --------------------
@ncp_network_api.route('/vpc/list', methods=['GET'])
def fetch_vpc_list():
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')
    try:
        data = get_vpc(get_auth_info(), region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[VPC 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_network_api.route('/vpc/create', methods=['POST'])
def vpc_create():
    if err := check_auth(): return err
    try:
        params = request.get_json()
        result = create_vpc(get_auth_info(), params)
        return success_response(data=result, message="VPC 생성 완료")
    except ValueError as e:
        logger.error(f"[VPC 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[VPC 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- NACL --------------------
@ncp_network_api.route('/nacl/list', methods=['GET'])
def fetch_nacl_list():
    if err := check_auth(): return err

    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no:
        return error_response("VPC 번호(vpcNo)가 필요합니다.", status=400)

    try:
        data = get_nacl(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[NACL 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_network_api.route('/nacl/create', methods=['POST'])
def nacl_create_route():
    if err := check_auth(): return err
    try:
        params = request.get_json()
        result = create_nacl(get_auth_info(), params)
        return success_response(data=result, message="NACL 생성 완료")
    except ValueError as e:
        logger.error(f"[Network ACL 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Network ACL 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Subnet --------------------
@ncp_network_api.route('/subnet/list', methods=['GET'])
def fetch_subnet_list():
    if err := check_auth(): return err

    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no:
        return error_response("VPC 번호가 필요합니다.", status=400)

    try:
        data = get_subnet(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Subnet 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_network_api.route('/subnet/create', methods=['POST'])
def subnet_create_route():
    if err := check_auth(): return err
    try:
        params = request.get_json()
        result = create_subnet(get_auth_info(), params)
        return success_response(data=result, message="Subnet 생성 완료")
    except ValueError as e:
        logger.error(f"[Subnet 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Subnet 생성 실패]: {e}")
        return error_response(str(e), status=500)

# -------------------- NAT Gateway --------------------
@ncp_network_api.route('/natgw/list', methods=['GET'])
def fetch_natgw_list():
    if err := check_auth(): return err

    region_code = request.args.get('regionCode', 'KR')
    vpc_no = request.args.get('vpcName')

    try:
        data = get_natgw(get_auth_info(), region_code, vpc_no)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[NAT Gateway 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_network_api.route('/natgw/create', methods=['POST'])
def natgw_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_natgw(get_auth_info(), params)
        return success_response(data=result, message="NAT Gateway 생성 완료")
    except ValueError as e:
        logger.error(f"[NAT Gateway 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[NAT Gateway 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_network_api.route('/natgw/add-route', methods=['POST'])
def natgw_add_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = add_route_to_private_table(get_auth_info(), params)
        return success_response(data=result, message="Route Table 연결 완료")
    except ValueError as e:
        logger.error(f"[Route Table 연결 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Route Table 연결 실패]: {e}")
        return error_response(str(e), status=500)
