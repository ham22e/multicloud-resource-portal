from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_subnet_id_map, get_acg_id_map
from ncp_service.parallel import run_parallel
from common.logger import logger


# ---------------------------------------------------------
# [Debug] 이미지/스펙 목록 조회
# ---------------------------------------------------------
def get_pgsql_image_product_list(auth_info: BaseAuthInfo, region_code="KR"):
    api_manager = APIManager(auth_info)
    # G3 세대 우선 조회
    return api_manager.send_request('GET',
                                    f'/vpostgresql/v2/getCloudPostgresqlImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3')


def get_pgsql_product_list(auth_info: BaseAuthInfo, image_product_code, region_code="KR"):
    api_manager = APIManager(auth_info)
    return api_manager.send_request('GET',
                                    f'/vpostgresql/v2/getCloudPostgresqlProductList?responseFormatType=json&regionCode={region_code}&cloudPostgresqlImageProductCode={image_product_code}')


# ---------------------------------------------------------
# [Internal] 상품 코드 찾기 로직 (G3 강제)
# ---------------------------------------------------------
def _get_pgsql_image_product_code(api_manager, region_code, engine_version_code):
    """
    engineVersionCode와 일치하는 Image Product Code 반환 (G3)
    """
    # G3 파라미터 추가하여 조회
    response = api_manager.send_request('GET',
                                        f'/vpostgresql/v2/getCloudPostgresqlImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3')

    if response and "getCloudPostgresqlImageProductListResponse" in response:
        product_list = response["getCloudPostgresqlImageProductListResponse"].get("productList", [])
        for product in product_list:
            if product.get("engineVersionCode") == engine_version_code:
                return product["productCode"]

    logger.warning(f"PostgreSQL Engine Version Code({engine_version_code})와 일치하는 이미지를 찾을 수 없습니다.")
    return None


def _get_pgsql_product_code(api_manager, region_code, image_product_code, cpu_count, memory_size_gb):
    """
    CPU, Memory 조건에 맞는 PostgreSQL Product Code 조회
    """
    url = f'/vpostgresql/v2/getCloudPostgresqlProductList?responseFormatType=json&regionCode={region_code}&cloudPostgresqlImageProductCode={image_product_code}'
    response = api_manager.send_request('GET', url)

    target_mem_bytes = int(memory_size_gb) * 1024 * 1024 * 1024

    if response and "getCloudPostgresqlProductListResponse" in response:
        product_list = response["getCloudPostgresqlProductListResponse"].get("productList", [])

        for product in product_list:
            if product.get("cpuCount") == int(cpu_count) and product.get("memorySize") == target_mem_bytes:
                return product["productCode"]

    return None


# ---------------------------------------------------------
# PostgreSQL 목록 조회
# ---------------------------------------------------------
def get_postgres(auth_info: BaseAuthInfo, vpc_no=None, region_code="KR"):
    """
    Cloud DB for PostgreSQL 인스턴스 목록 조회
    """
    api_manager = APIManager(auth_info)

    # 기본 목록 조회
    url = f'/vpostgresql/v2/getCloudPostgresqlInstanceList?responseFormatType=json&regionCode={region_code}'
    if vpc_no:
        url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)

    if not response or 'getCloudPostgresqlInstanceListResponse' not in response:
        return response

    pgsql_list = response['getCloudPostgresqlInstanceListResponse'].get('cloudPostgresqlInstanceList', [])
    if not pgsql_list:
        # logger.info("[PostgreSQL 조회 결과]: 0 건")
        return response

    vpc_no_map = {}
    subnet_no_map = {}
    acg_no_map = {}

    try:
        # VPC Map
        vpc_name_map = get_vpc_id_map(auth_info)
        vpc_no_map = {v: k for k, v in vpc_name_map.items()}

        # Subnet Map
        subnet_name_map = get_subnet_id_map(auth_info, region_code)
        subnet_no_map = {v: k for k, v in subnet_name_map.items()}

        # ACG Map
        acg_name_map = get_acg_id_map(auth_info, region_code)
        acg_no_map = {v: k for k, v in acg_name_map.items()}

    except Exception as e:
        logger.warning(f"매핑 데이터 준비 중 오류: {e}")

    # 상세 조회 및 매핑 적용 (인스턴스별 N+1 → 병렬). 각 worker는 자신의 instance만
    # in-place 갱신하고, 맵은 read-only로 공유한다. auth_info는 worker별 사본.
    def _enrich(auth_copy, instance):
        mgr = APIManager(auth_copy)
        instance_no = instance.get('cloudPostgresqlInstanceNo')
        target_vpc_no = instance.get('vpcNo')
        target_subnet_no = instance.get('subnetNo')

        instance['vpcName'] = vpc_no_map.get(target_vpc_no, target_vpc_no)
        instance['subnetName'] = subnet_no_map.get(target_subnet_no, target_subnet_no)

        try:
            detail_res = mgr.send_request(
                'GET',
                f'/vpostgresql/v2/getCloudPostgresqlInstanceDetail?responseFormatType=json&regionCode={region_code}&cloudPostgresqlInstanceNo={instance_no}'
            )

            if detail_res and 'getCloudPostgresqlInstanceDetailResponse' in detail_res:
                details = detail_res['getCloudPostgresqlInstanceDetailResponse'].get('cloudPostgresqlInstanceList', [])

                if details:
                    detail_item = details[0]

                    # ACG 정보
                    acg_no_list = detail_item.get("accessControlGroupNoList", [])
                    instance["accessControlGroupNoList"] = acg_no_list
                    instance["accessControlGroupNameList"] = [acg_no_map.get(no, no) for no in acg_no_list]

                    # Server 상세 정보
                    server_list = detail_item.get("cloudPostgresqlServerInstanceList", [])
                    for server in server_list:
                        s_vpc_no = server.get("vpcNo")
                        s_subnet_no = server.get("subnetNo")
                        server["vpcName"] = vpc_no_map.get(s_vpc_no, s_vpc_no)
                        server["subnetName"] = subnet_no_map.get(s_subnet_no, s_subnet_no)

                    instance["cloudPostgresqlServerInstanceList"] = server_list

                    if not instance.get('vpcName') and server_list:
                        first_server = server_list[0]
                        instance['vpcName'] = first_server.get('vpcName')
                        instance['subnetName'] = first_server.get('subnetName')

        except Exception as e:
            logger.error(f"PostgreSQL 상세 조회 실패 ({instance_no}): {e}")

        return instance

    run_parallel(auth_info, pgsql_list, _enrich, max_workers=8)

    # logger.info(f"[PostgreSQL 조회 결과]: {len(pgsql_list)} 건 (상세 정보 포함)")
    return response


# ---------------------------------------------------------
# PostgreSQL 생성
# ---------------------------------------------------------
def create_pgsql(auth_info: BaseAuthInfo, params: dict):
    """
    PostgreSQL 인스턴스 생성
    """
    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')
    service_name = params.get('cloudPostgresqlServiceName')

    user_name = params.get('cloudPostgresqlUserName')
    user_password = params.get('cloudPostgresqlUserPassword')

    engine_version_code = params.get('engineVersionCode')
    cpu = params.get('cpu')
    memory = params.get('memory')  # GB

    # 옵션 파싱
    def parse_bool(val):
        if val is None: return False
        if isinstance(val, bool): return val
        return str(val).strip().upper() in ["O", "Y", "YES", "TRUE"]

    is_ha = parse_bool(params.get('isHa'))
    is_backup = parse_bool(params.get('isBackup'))
    is_auto_backup = parse_bool(params.get('isAutomaticBackup'))

    if is_ha:
        if not is_backup:
            logger.info(f"HA 구성으로 인해 백업을 강제로 활성화합니다.")
        is_backup = True

    # 필수값 검증
    if not all([vpc_name, subnet_name, service_name, user_name, user_password]):
        raise ValueError("필수 입력값 누락 (VPC, Subnet, ServiceName, User, PW)")

    # ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)
    if not target_vpc_no: raise ValueError(f"VPC '{vpc_name}' 없음")

    subnet_map = get_subnet_id_map(auth_info, region_code)
    target_subnet_no = subnet_map.get(subnet_name)
    if not target_subnet_no: raise ValueError(f"Subnet '{subnet_name}' 없음")

    api_manager = APIManager(auth_info)

    # 상품 코드 조회
    image_code = _get_pgsql_image_product_code(api_manager, region_code, engine_version_code)
    if not image_code:
        raise ValueError(f"해당 버전({engine_version_code})의 PostgreSQL 이미지를 찾을 수 없습니다.")

    product_code = _get_pgsql_product_code(api_manager, region_code, image_code, cpu, memory)
    if not product_code:
        raise ValueError(f"해당 스펙(CPU: {cpu}, Mem: {memory}GB)의 상품 코드를 찾을 수 없습니다.")

    # 4. 중복 확인
    existing_pgsql = get_postgres(auth_info, target_vpc_no, region_code)
    existing_names = []
    if existing_pgsql and "getCloudPostgresqlInstanceListResponse" in existing_pgsql:
        existing_names = [
            p["cloudPostgresqlServiceName"] for p in
            existing_pgsql["getCloudPostgresqlInstanceListResponse"].get("cloudPostgresqlInstanceList", [])
        ]

    if service_name in existing_names:
        raise ValueError(f"PostgreSQL 서비스 이름('{service_name}')은(는) 이미 존재합니다.")

    # Body 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "subnetNo": target_subnet_no,
        "cloudPostgresqlImageProductCode": image_code,
        "cloudPostgresqlProductCode": product_code,
        "engineVersionCode": engine_version_code,
        "cloudPostgresqlServerNamePrefix": params.get("cloudPostgresqlServerNamePrefix"),
        "cloudPostgresqlServiceName": service_name,
        "dataStorageTypeCode": params.get("dataStorageTypeCode", "CB1"),
        "isHa": is_ha,
        "cloudPostgresqlUserName": user_name,
        "cloudPostgresqlUserPassword": user_password,
        "clientCidr": params.get("clientCidr", "0.0.0.0/0"),  # Postgres 고유
        "cloudPostgresqlPort": int(params.get("cloudPostgresqlPort", 5432)),
        "cloudPostgresqlDatabaseName": params.get("cloudPostgresqlDatabaseName"),
        "isBackup": is_backup,
        "isAutomaticBackup": is_auto_backup
    }

    if is_backup: # 백업 활성화 시
        request_body["backupFileRetentionPeriod"] = params.get("backupFileRetentionPeriod", 14)

    if not is_auto_backup:
        request_body["backupTime"] = params.get("backupTime", "02:00")

    # API 호출
    response = api_manager.send_request('POST', '/vpostgresql/v2/createCloudPostgresqlInstance?responseFormatType=json',
                                        request_body)

    logger.info(f"[PostgreSQL 생성 결과]: {service_name}")
    return response