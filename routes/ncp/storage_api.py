# Naver Cloud Platform - Storage

from flask import Blueprint, request, session
from routes.ncp.guards import check_auth
from ncp_service.auth_info import get_auth_info
from common.response import success_response, error_response
from common.logger import logger

# 서비스 모듈 임포트
from ncp_service.block_storage import get_block_storage, create_block_storage, attach_block_storage
from ncp_service.nas import get_nas, create_nas, get_nas_with_server, add_nas_access_control
from ncp_service.object_storage import list_buckets, create_bucket

ncp_storage_api = Blueprint('ncp_storage_api', __name__)


# -------------------- Block Storage --------------------
@ncp_storage_api.route('/storage/list', methods=['GET'])
def fetch_storage_list():
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_block_storage(get_auth_info(), region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Block Storage 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route('/storage/create', methods=['POST'])
def storage_create():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_block_storage(get_auth_info(), params)
        return success_response(data=result, message="Block Storage 생성 요청 완료")
    except ValueError as e:
        logger.error(f"[Block Storage 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Block Storage 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route('/storage/attach', methods=['POST'])
def storage_attach():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = attach_block_storage(get_auth_info(), params)
        return success_response(data=result, message="Block Storage 연결 요청 완료")
    except ValueError as e:
        logger.error(f"[Block Storage 연결 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Block Storage 연결 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- NAS --------------------
@ncp_storage_api.route('/nas/list', methods=['GET'])
def fetch_nas_list():
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_nas(get_auth_info(), region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[NAS 목록 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route('/nas/create', methods=['POST'])
def nas_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_nas(get_auth_info(), params)
        return success_response(data=result, message="NAS 생성 요청 완료")

    except ValueError as e:
        logger.error(f"[NAS 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[NAS 생성 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route('/nas/server-list', methods=['GET'])
def fetch_nas_server_list():
    """
    NAS ACL 설정을 위한 VPC 내 서버 목록 조회
    """
    if err := check_auth(): return err
    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    if not vpc_no:
        return error_response("vpcNo 파라미터가 필요합니다.", status=400)

    try:
        data = get_nas_with_server(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[서버 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route("/nas/add-access-control", methods=["POST"])
def add_server_to_nas_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = add_nas_access_control(get_auth_info(), params)

        return success_response(data=result, message="NAS 접근 제어가 성공적으로 추가되었습니다.")
    except ValueError as e:
        logger.error(f"[NAS ACL 설정 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[NAS ACL 설정 실패]: {e}")
        return error_response(str(e), status=500)

# -------------------- Object Storage --------------------
@ncp_storage_api.route('/object/list', methods=['GET'])
def fetch_object_storage_list():
    if err := check_auth(): return err

    try:
        bucket_list = list_buckets(get_auth_info())

        if bucket_list is None:
            return error_response("버킷 조회 실패", status=500)

        # 표준 응답 포맷
        return success_response(data={'buckets': bucket_list})

    except Exception as e:
        logger.error(f"[Object Storage 조회 오류]: {e}")
        return error_response(str(e), status=500)


@ncp_storage_api.route('/object/create', methods=['POST'])
def create_bucket_route():
    if err := check_auth(): return err

    data = request.get_json()
    bucket_name = data.get("bucketName")
    ncp_type = session.get("ncp_type", "gov")

    if not bucket_name:
        return error_response("버킷명을 입력해주세요.", status=400)

    try:
        success, error_msg = create_bucket(get_auth_info(), bucket_name, ncp_type)

        if success:
            return success_response(message=f"버킷 '{bucket_name}' 생성 성공")
        else:
            return error_response(error_msg, status=500)

    except Exception as e:
        logger.error(f"[Object Storage 생성 오류]: {e}")
        return error_response(str(e), status=500)