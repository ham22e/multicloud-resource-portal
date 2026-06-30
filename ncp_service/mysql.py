from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_subnet_id_map, get_acg_id_map
from ncp_service.parallel import run_parallel
from common.logger import logger


# ---------------------------------------------------------
# [Debug] 이미지/스펙 목록 조회
# ---------------------------------------------------------
def get_mysql_image_product_list(auth_info: BaseAuthInfo, region_code="KR"):
    """
    MySQL 이미지 상품 목록 전체 반환
    """
    api_manager = APIManager(auth_info)
    url = f'/vmysql/v2/getCloudMysqlImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3'

    response = api_manager.send_request('GET', url)
    return response

def get_mysql_product_list(auth_info: BaseAuthInfo, image_product_code, region_code="KR"):
    """
    특정 이미지를 기반으로 선택 가능한 스펙(CPU/Mem/G3여부) 목록 반환
    """
    api_manager = APIManager(auth_info)
    url = f'/vmysql/v2/getCloudMysqlProductList?responseFormatType=json&regionCode={region_code}&cloudMysqlImageProductCode={image_product_code}'

    response = api_manager.send_request('GET', url)
    return response

# ---------------------------------------------------------
# MySQL 목록 조회
# ---------------------------------------------------------
def get_mysql(auth_info: BaseAuthInfo, vpc_no=None, region_code="KR"):
    """
    Cloud DB for MySQL 인스턴스 목록 조회
    """
    api_manager = APIManager(auth_info)

    # 기본 목록 조회
    url = f'/vmysql/v2/getCloudMysqlInstanceList?responseFormatType=json&regionCode={region_code}'
    if vpc_no:
        url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)

    if not response or 'getCloudMysqlInstanceListResponse' not in response:
        return response

    mysql_list = response['getCloudMysqlInstanceListResponse'].get('cloudMysqlInstanceList', [])
    if not mysql_list:
        # logger.info("[MySQL 조회 결과]: 0 건")
        return response

    vpc_no_map = {}
    subnet_no_map = {}
    acg_no_map = {}

    try:
        # VPC Map { Name -> ID } -> { ID -> Name }
        vpc_name_map = get_vpc_id_map(auth_info)
        vpc_no_map = {v: k for k, v in vpc_name_map.items()}  # { "vpcNo": "vpcName" }

        # Subnet Map (ID -> Name 역매핑)
        subnet_name_map = get_subnet_id_map(auth_info, region_code)
        subnet_no_map = {v: k for k, v in subnet_name_map.items()}

        # ACG Map (ID -> Name 역매핑)
        acg_name_map = get_acg_id_map(auth_info, region_code)
        acg_no_map = {v: k for k, v in acg_name_map.items()}

    except Exception as e:
        logger.warning(f"매핑 데이터 준비 중 오류: {e}")

    # 상세 조회 및 매핑 적용 (인스턴스별 N+1 → 병렬). 각 worker는 자신의 instance
    # dict만 in-place로 갱신하고, 위 맵들은 read-only로 공유한다. auth_info는
    # worker별 사본이 전달되므로 APIManager를 사본으로 새로 만든다.
    def _enrich(auth_copy, instance):
        mgr = APIManager(auth_copy)
        instance_no = instance.get('cloudMysqlInstanceNo')
        target_vpc_no = instance.get('vpcNo')
        target_subnet_no = instance.get('subnetNo')

        instance['vpcName'] = vpc_no_map.get(target_vpc_no, target_vpc_no)
        instance['subnetName'] = subnet_no_map.get(target_subnet_no, target_subnet_no)

        # 상세 정보 호출 (ACG, Server 정보 가져오기)
        try:
            detail_res = mgr.send_request(
                'GET',
                f'/vmysql/v2/getCloudMysqlInstanceDetail?responseFormatType=json&regionCode={region_code}&cloudMysqlInstanceNo={instance_no}'
            )

            if detail_res and 'getCloudMysqlInstanceDetailResponse' in detail_res:
                details = detail_res['getCloudMysqlInstanceDetailResponse'].get('cloudMysqlInstanceList', [])

                if details:
                    detail_item = details[0]

                    # ACG 정보 업데이트
                    acg_no_list = detail_item.get("accessControlGroupNoList", [])
                    instance["accessControlGroupNoList"] = acg_no_list  # 원본 번호 리스트
                    instance["accessControlGroupNameList"] = [acg_no_map.get(no, no) for no in acg_no_list]  # 이름 매핑

                    # Server 상세 정보 업데이트 (IP, Hostname 등)
                    server_list = detail_item.get("cloudMysqlServerInstanceList", [])

                    # 서버 목록 내의 VPC/Subnet 번호도 이름으로 변환
                    for server in server_list:
                        s_vpc_no = server.get("vpcNo")
                        s_subnet_no = server.get("subnetNo")
                        server["vpcName"] = vpc_no_map.get(s_vpc_no, s_vpc_no)
                        server["subnetName"] = subnet_no_map.get(s_subnet_no, s_subnet_no)

                    # 인스턴스 객체에 덮어쓰기
                    instance["cloudMysqlServerInstanceList"] = server_list

                    if not instance.get('vpcName') and server_list:
                        first_server = server_list[0]
                        instance['vpcName'] = first_server.get('vpcName')
                        instance['subnetName'] = first_server.get('subnetName')

        except Exception as e:
            logger.error(f"MySQL 상세 조회 실패 ({instance_no}): {e}")

        return instance

    run_parallel(auth_info, mysql_list, _enrich, max_workers=8)

    # logger.info(f"[MySQL 조회 결과]: {len(mysql_list)} 건 (상세 정보 포함)")
    return response


# ---------------------------------------------------------
# [Helper] 이미지 상품 코드 조회 (G3)
# ---------------------------------------------------------
def _get_mysql_image_product_code(api_manager, region_code, engine_version_code):
    """
    MySQL 엔진 버전에 맞는 Image Product Code 조회 (G3)
    """
    response = api_manager.send_request('GET',
                                        f'/vmysql/v2/getCloudMysqlImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3')

    if response and "getCloudMysqlImageProductListResponse" in response:
        product_list = response["getCloudMysqlImageProductListResponse"].get("productList", [])
        for product in product_list:
            # engineVersionCode가 정확히 일치하는지 확인
            if product.get("engineVersionCode") == engine_version_code:
                return product["productCode"]

    logger.warning(f"MySQL Engine Version Code({engine_version_code})와 일치하는 이미지를 찾을 수 없습니다.")
    return None


# ---------------------------------------------------------
# [Helper] 스펙 상품 코드 조회 (CPU/Memory 기반)
# ---------------------------------------------------------
def _get_mysql_product_code(api_manager, region_code, image_product_code, cpu_count, memory_size_gb):
    """
    CPU, Memory 조건에 맞는 MySQL Product Code 조회 (G3)
    """
    url = f'/vmysql/v2/getCloudMysqlProductList?responseFormatType=json&regionCode={region_code}&cloudMysqlImageProductCode={image_product_code}'
    response = api_manager.send_request('GET', url)

    target_mem_bytes = int(memory_size_gb) * 1024 * 1024 * 1024

    if response and "getCloudMysqlProductListResponse" in response:
        product_list = response["getCloudMysqlProductListResponse"].get("productList", [])
        for product in product_list:
            if product.get("cpuCount") == int(cpu_count) and product.get("memorySize") == target_mem_bytes:
                return product["productCode"]

    return None


# ---------------------------------------------------------
# MySQL 생성
# ---------------------------------------------------------
def create_mysql(auth_info: BaseAuthInfo, params: dict):
    """
    Cloud DB for MySQL 생성
    """
    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')
    service_name = params.get('cloudMysqlServiceName')

    user_name = params.get('cloudMysqlUserName')
    user_password = params.get('cloudMysqlUserPassword')

    # 스펙 관련
    engine_version = params.get('engineVersionCode')
    cpu = params.get('cpu')
    memory = params.get('memory')  # GB

    # 옵션 (O/X or True/False)
    def parse_bool(val):
        if val is None:
            return False

        return str(val).upper() in ["O", "Y", "YES", "TRUE"]

    is_ha = parse_bool(params.get('isHa'))
    is_private_sub_domain = parse_bool(params.get('isPrivateSubDomain'))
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

    # 상품 코드 조회 (매칭)
    # 이미지 코드 (버전)
    image_product_code = _get_mysql_image_product_code(api_manager, region_code, engine_version)
    if not image_product_code:
        raise ValueError(f"해당 버전({engine_version})의 MySQL 이미지를 찾을 수 없습니다.")

    # 스펙 상품 코드 (CPU/Mem)
    product_code = _get_mysql_product_code(api_manager, region_code, image_product_code, cpu, memory)
    if not product_code:
        raise ValueError(f"해당 스펙(CPU: {cpu}, Mem: {memory}GB)의 상품 코드를 찾을 수 없습니다.")

    # 중복 확인
    current_list = get_mysql(auth_info, target_vpc_no, region_code)
    if current_list and 'getCloudMysqlInstanceListResponse' in current_list:
        for item in current_list['getCloudMysqlInstanceListResponse'].get('cloudMysqlInstanceList', []):
            if item['cloudMysqlServiceName'] == service_name:
                raise ValueError(f"MySQL 서비스 이름('{service_name}')은(는) 이미 존재합니다.")

    # 생성 요청 Body 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "subnetNo": target_subnet_no,
        "cloudMysqlImageProductCode": image_product_code,
        "cloudMysqlProductCode": product_code,
        "engineVersionCode": engine_version,
        "cloudMysqlServerNamePrefix": params.get("cloudMysqlServerNamePrefix"),
        "cloudMysqlServiceName": service_name,
        "dataStorageTypeCode": params.get("dataStorageTypeCode", 'CB1'),
        "isHa": is_ha,
        "isPrivateSubDomain": is_private_sub_domain,
        "cloudMysqlUserName": user_name,
        "cloudMysqlUserPassword": user_password,
        "hostIp": params.get("hostIp"),
        "cloudMysqlPort": int(params.get('cloudMysqlPort', 3306)),
        "cloudMysqlDatabaseName": params.get("cloudMysqlDatabaseName"),
        "isBackup": is_backup,
        "isAutomaticBackup": is_auto_backup
    }

    # 선택 옵션 처리
    if is_backup:
        request_body["backupFileRetentionPeriod"] = params.get("backupFileRetentionPeriod", 14)

    if not is_auto_backup:
        request_body["backupTime"] = params.get("backupTime", "02:00")

    private_sub_domain_prefix = params.get('privateSubDomainPrefix')
    if is_private_sub_domain: request_body['privateSubDomainPrefix'] = private_sub_domain_prefix

    # API 호출
    response = api_manager.send_request('POST', '/vmysql/v2/createCloudMysqlInstance?responseFormatType=json',
                                        request_body)

    logger.info(f"[MySQL 생성 성공]: {service_name}")
    return response