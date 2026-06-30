# Naver Cloud Platform - Cloud DB

from flask import Blueprint, request, session
from ncp_service.auth_info import get_auth_info
from routes.ncp.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger
from ncp_service.mysql import (
    get_mysql, create_mysql,
    get_mysql_image_product_list, get_mysql_product_list
)
from ncp_service.postgresql import (
    get_postgres, create_pgsql,
    get_pgsql_image_product_list, get_pgsql_product_list
)
from ncp_service.redis import (
    get_cache, create_cache,
    get_cache_image_product_list, get_cache_product_list
)
from ncp_service.cdb_backup import get_cdb_backups

ncp_database_api = Blueprint('ncp_database_api', __name__)


# -------------------- Cloud DB(MySQL) --------------------
@ncp_database_api.route('/mysql/list', methods=['GET'])
def fetch_mysql_list():
    # 인증 체크
    if err := check_auth(): return err

    region_code = request.args.get('regionCode', 'KR')
    vpc_no = request.args.get('vpcNo')

    try:
        # 서비스 로직 호출
        data = get_mysql(get_auth_info(), vpc_no=vpc_no, region_code=region_code)

        return success_response(data=data)

    except Exception as e:
        logger.error(f"[MySQL 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_database_api.route('/mysql/create', methods=['POST'])
def mysql_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        # 서비스 로직 호출
        result = create_mysql(get_auth_info(), params)
        return success_response(data=result, message="MySQL 생성 요청 완료")

    except ValueError as e:
        # 유효성 검사 실패
        logger.error(f"[MySQL 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)

    except Exception as e:
        # 기타 시스템 에러
        logger.error(f"[MySQL 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Cloud DB(PostgreSQL) --------------------
@ncp_database_api.route('/postgres/list', methods=['GET'])
def fetch_postgres_list():
    if err := check_auth(): return err

    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_postgres(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[PostgreSQL 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_database_api.route('/postgres/create', methods=['POST'])
def pgsql_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_pgsql(get_auth_info(), params)
        return success_response(data=result, message="PostgreSQL 생성 요청 완료")

    except ValueError as e:
        logger.error(f"[PostgreSQL 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[PostgreSQL 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Cloud DB(Redis) --------------------
@ncp_database_api.route('/cache/list', methods=['GET'])
def fetch_cache_list():
    if err := check_auth(): return err

    vpc_no = request.args.get('vpcNo')
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_cache(get_auth_info(), vpc_no, region_code)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Cache 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ncp_database_api.route('/cache/create', methods=['POST'])
def cache_create_route():
    if err := check_auth(): return err

    try:
        params = request.get_json()
        result = create_cache(get_auth_info(), params)
        return success_response(data=result, message="Redis 생성 요청 완료")

    except ValueError as e:
        logger.error(f"[Cache 생성 실패]: {e}")
        return error_response(str(e), code="VALIDATION_ERROR", status=400)
    except Exception as e:
        logger.error(f"[Cache 생성 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- CDB Backup Management --------------------
@ncp_database_api.route('/backup/list', methods=['GET'])
def fetch_backup_list():
    """
    모든 CDB(MySQL, PG, Redis)의 백업 목록 조회
    """
    if err := check_auth(): return err

    region_code = request.args.get('regionCode', 'KR')

    try:
        # 통합 조회 함수 호출
        data = get_cdb_backups(get_auth_info(), region_code)

        return success_response(data=data)

    except Exception as e:
        logger.error(f"[백업 목록 조회 실패]: {e}")
        return error_response(str(e), status=500)


# -------------------- Cloud DB(MySQL) 이미지/스펙 조회 --------------------
'''
@ncp_database_api.route('/mysql/imagelist', methods=['GET'])
def view_mysql_image_list():
    """
    MySQL 이미지 상품 목록을 JSON으로 출력 (웹 브라우저 확인용)
    URL 예시: /ncp/api/db/mysql/imagelist?regionCode=KR
    """
    if err := check_auth(): return err

    region_code = request.args.get('regionCode', 'KR')

    try:
        # 서비스 함수 호출
        data = get_mysql_image_product_list(get_auth_info(), region_code=region_code)

        # 화면에 바로 JSON 출력 (formatting 되어서 보임)
        return success_response(data=data)

    except Exception as e:
        logger.error(f"MySQL 이미지 목록 조회 실패: {e}")
        return error_response(str(e), status=500)


@ncp_database_api.route('/mysql/productlist', methods=['GET'])
def view_mysql_product_list():
    """
    특정 이미지 코드를 넣었을 때, 스펙 목록 출력
    URL 예시: /ncp/api/db/mysql/productlist?imageCode=SW.VDB.LNX64.CNTOS.0708.MYSQL.8032.B050
    """
    if err := check_auth(): return err

    region_code = request.args.get('regionCode', 'KR')
    image_code = request.args.get('imageCode', 'SW.VMYSL.OS.LNX64.ROCKY.08.MYSQL.B050.G003')  # 필수

    if not image_code:
        return error_response("imageCode 파라미터가 필요합니다. (/mysql/imagelist 에서 확인 후 입력)", status=400)

    try:
        data = get_mysql_product_list(get_auth_info(), image_code, region_code)
        return success_response(data=data)

    except Exception as e:
        logger.error(f"MySQL 스펙 목록 조회 실패: {e}")
        return error_response(str(e), status=500)


@ncp_database_api.route('/postgres/imagelist', methods=['GET'])
def view_postgres_image_list():
    """
    브라우저용: PostgreSQL 이미지 상품 목록 조회 (G3)
    """
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')

    try:
        data = get_pgsql_image_product_list(get_auth_info(), region_code)
        return success_response(data=data)
    except Exception as e:
        return error_response(str(e), status=500)

@ncp_database_api.route('/postgres/productlist', methods=['GET'])
def view_postgres_product_list():
    """
    브라우저용: PostgreSQL 스펙 상품 목록 조회 (G3)
    """
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')
    image_code = request.args.get('imageCode', 'SW.VPGSL.OS.LNX64.ROCKY.08.PGSQL.B050.G003')

    if not image_code:
        return error_response("imageCode 파라미터가 필요합니다.", status=400)

    try:
        data = get_pgsql_product_list(get_auth_info(), image_code, region_code)
        return success_response(data=data)
    except Exception as e:
        return error_response(str(e), status=500)
'''

# -------------------- Cloud DB(Cache) 이미지/스펙 조회 --------------------
'''
@ncp_database_api.route('/cache/imagelist', methods=['GET'])
def view_redis_image_list():
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')
    try:
        data = get_cache_image_product_list(get_auth_info(), region_code)
        return success_response(data=data)
    except Exception as e:
        return error_response(str(e), status=500)

@ncp_database_api.route('/cache/productlist', methods=['GET'])
def view_redis_product_list():
    if err := check_auth(): return err
    region_code = request.args.get('regionCode', 'KR')
    image_code = request.args.get('imageCode', 'SW.VRDS.OS.LNX64.ROCKY.08.REDIS.B050.G003')
    if not image_code: return error_response("imageCode 필수", status=400)
    try:
        data = get_cache_product_list(get_auth_info(), image_code, region_code)
        return success_response(data=data)
    except Exception as e:
        return error_response(str(e), status=500)
'''