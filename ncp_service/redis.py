from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_subnet_id_map, get_acg_id_map
from ncp_service.parallel import run_parallel
from common.logger import logger

# ---------------------------------------------------------
# [Debug] 이미지/스펙 목록 조회 (라우터용)
# ---------------------------------------------------------
def get_cache_image_product_list(auth_info: BaseAuthInfo, region_code="KR"):
    api_manager = APIManager(auth_info)
    return api_manager.send_request('GET',
                                    f'/vcache/v2/getCloudCacheImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3')

def get_cache_product_list(auth_info: BaseAuthInfo, image_product_code, region_code="KR"):
    api_manager = APIManager(auth_info)
    return api_manager.send_request('GET',
                                    f'/vcache/v2/getCloudCacheProductList?responseFormatType=json&regionCode={region_code}&cloudCacheImageProductCode={image_product_code}')


# ---------------------------------------------------------
# [Internal] 상품 코드 찾기 Helper
# ---------------------------------------------------------
def _get_cache_image_product_code(api_manager, region_code, engine_version_code, db_kind_code="REDIS"):
    """
    engineVersionCode (e.g., "7.2.11" or "REDIS_7.2.11") 와
    dbKindCode (e.g., "REDIS", "VALKEY") 가 일치하는 이미지 코드 반환
    """
    # API 호출
    response = api_manager.send_request('GET',
                                        f'/vcache/v2/getCloudCacheImageProductList?responseFormatType=json&regionCode={region_code}&generationCode=G3')

    # DB 종류: "REDIS" -> "redis" (소문자 변환)
    target_kind = db_kind_code.lower()

    if response and "getCloudCacheImageProductListResponse" in response:
        product_list = response["getCloudCacheImageProductListResponse"].get("productList", [])

        for product in product_list:
            api_version = product.get("engineVersionCode")  # 예: "7.2.11"
            api_name = product.get("productName", "").lower()  # 예: "Redis" -> "redis"

            # 두 조건이 모두 일치하는지 확인
            if api_version == engine_version_code and api_name == target_kind:
                return product["productCode"]

    logger.warning(f"이미지 찾기 실패 - Version: {engine_version_code}, DB Type: {target_kind}")
    return None

def _get_cache_product_code(api_manager, region_code,  image_product_code, memory):
    url = f'/vcache/v2/getCloudCacheProductList?responseFormatType=json&regionCode={region_code}&cloudCacheImageProductCode={image_product_code}'
    response = api_manager.send_request('GET', url)

    if response and "getCloudCacheProductListResponse" in response:
        product_list = response["getCloudCacheProductListResponse"].get("productList", [])

        # 입력값 정규화 (문자열)
        target_mem_str = str(memory).strip()

        # Product Name 기반 매칭
        # 예: "Memory 1.5GB (AMD)" -> "1.5GB" 포함 여부 확인
        target_pattern = f"Memory {target_mem_str}GB"

        for product in product_list:
            p_name = product.get("productName", "")

            # 정확한 패턴 매칭
            if target_pattern in p_name:
                return product["productCode"]

        # Byte 단위 계산 매칭 (입력값이 정확히 일치하지 않을 때)
        # 1.5 GB = 1.5 * 1024 * 1024 * 1024
        try:
            target_mem_bytes = float(memory) * 1024 * 1024 * 1024

            # 오차 범위 허용 (약 5% 내외)
            margin = target_mem_bytes * 0.05

            for product in product_list:
                p_mem = product.get("memorySize", 0)
                if abs(p_mem - target_mem_bytes) < margin:
                    return product["productCode"]
        except ValueError:
            pass  # 숫자가 아닌 경우 패스

    return None

# ---------------------------------------------------------
# Cache 목록 조회
# ---------------------------------------------------------
def get_cache(auth_info: BaseAuthInfo, vpc_no=None, region_code="KR"):
    """
    Cloud DB for Cache 목록 조회
    """
    api_manager = APIManager(auth_info)

    # URL (Cloud DB for Cache 기준)
    url = f'/vcache/v2/getCloudCacheInstanceList?responseFormatType=json&regionCode={region_code}'
    if vpc_no:
        url += f'&vpcNo={vpc_no}'

    response = api_manager.send_request('GET', url)

    if not response or 'getCloudCacheInstanceListResponse' not in response:
        return response

    cache_list = response['getCloudCacheInstanceListResponse'].get('cloudCacheInstanceList', [])
    if not cache_list:
        # logger.info(f"[Cache 조회 결과]: 0 건")
        return response

    vpc_no_map = {}
    subnet_no_map = {}
    acg_no_map = {}

    try:
        # VPC Map
        vpc_name_map = get_vpc_id_map(auth_info)
        vpc_no_map = {v: k for k, v in vpc_name_map.items()}  # {ID: Name}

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
        target_vpc_no = instance.get('vpcNo')
        target_subnet_no = instance.get('subnetNo')
        instance_no = instance.get('cloudCacheInstanceNo')

        instance['vpcName'] = vpc_no_map.get(target_vpc_no, target_vpc_no)
        instance['subnetName'] = subnet_no_map.get(target_subnet_no, target_subnet_no)

        try:
            # 상세 조회 호출
            detail_res = mgr.send_request(
                'GET',
                f'/vcache/v2/getCloudCacheInstanceDetail?responseFormatType=json&regionCode={region_code}&cloudCacheInstanceNo={instance_no}'
            )

            if detail_res and 'getCloudCacheInstanceDetailResponse' in detail_res:
                details = detail_res['getCloudCacheInstanceDetailResponse'].get('cloudCacheInstanceList', [])

                if details:
                    detail_item = details[0]

                    # ACG 정보 업데이트
                    acg_no_list = detail_item.get("accessControlGroupNoList", [])
                    instance["accessControlGroupNoList"] = acg_no_list
                    instance["accessControlGroupNameList"] = [acg_no_map.get(no, no) for no in acg_no_list]

                    # Config Group Name
                    instance["configGroupName"] = detail_item.get("configGroupName", "-")

                    # Server 상세 정보 및 Zone 정보 매핑
                    server_list = detail_item.get("cloudCacheServerInstanceList", [])

                    # 서버별 Zone 정보 매핑용
                    server_zone_map = {}

                    for server in server_list:
                        s_no = server.get("cloudCacheServerInstanceNo")
                        s_vpc_no = server.get("vpcNo")
                        s_subnet_no = server.get("subnetNo")
                        server["vpcName"] = vpc_no_map.get(s_vpc_no, s_vpc_no)
                        server["subnetName"] = subnet_no_map.get(s_subnet_no, s_subnet_no)

                        # Private Domain / IP는 이미 포함되어 있음
                        # Zone Code 추출 (없으면 "-")
                        z_code = server.get("zoneCode", "-")
                        server["zoneCode"] = z_code

                        if s_no:
                            server_zone_map[s_no] = z_code

                    instance["cloudCacheServerInstanceList"] = server_list

                    if not instance.get('vpcName') and server_list:
                        first_server = server_list[0]
                        instance['vpcName'] = first_server.get('vpcName')
                        instance['subnetName'] = first_server.get('subnetName')

        except Exception as e:
            logger.error(f"Cache 상세 조회 실패 ({instance_no}): {e}")

        return instance

    run_parallel(auth_info, cache_list, _enrich, max_workers=8)

    # logger.info(f"[Cache 조회 결과]: {len(cache_list)} 건 (상세 정보 포함)")
    return response

# ---------------------------------------------------------
# [Helper] Redis/Valkey Config Group 조회
# ---------------------------------------------------------
def _get_cache_config_group(api_manager, region_code, config_group_name):
    """
    Config Group 이름으로 Config Group No 조회
    """
    url = f'/vcache/v2/getCloudCacheConfigGroupList?responseFormatType=json&regionCode={region_code}&configGroupName={config_group_name}'

    response = api_manager.send_request('GET', url)

    if response and "getCloudCacheConfigGroupListResponse" in response:
        config_list = response["getCloudCacheConfigGroupListResponse"].get("cloudCacheConfigGroupList", [])
        for config in config_list:
            if config["configGroupName"] == config_group_name:
                return config["configGroupNo"]

    return None

# ---------------------------------------------------------
# [Helper] Cache Config Group 생성
# ---------------------------------------------------------
def _create_cache_config_group(api_manager, region_code, config_group_name, cache_version,
                              db_kind_code="Redis"):
    """
    Config Group 생성
    db_kind_code: "Redis" or "Valkey"
    cache_version: "7.2.11-simple" (Valkey|Redis)
    """
    # 기존 존재 여부 확인
    existing_no = _get_cache_config_group(api_manager, region_code, config_group_name)
    if existing_no:
        logger.info(f"기존 Config Group 사용: {config_group_name} ({existing_no})")
        return existing_no

    input_code_upper = str(db_kind_code).strip().upper()
    if input_code_upper == "VALKEY":
        final_dbms_code = "Valkey"
    else:
        # 기본값은 Redis로 처리 (입력이 이상하거나 REDIS인 경우)
        final_dbms_code = "Redis"

    # 생성 요청
    request_body = {
        "regionCode": region_code,
        "configGroupName": config_group_name,
        "cloudCacheVersion": cache_version,
        "cloudCacheDbmsCode": final_dbms_code,  # [추가] REDIS / VALKEY 구분
    }

    # API 호출 (POST)
    response = api_manager.send_request('POST', '/vcache/v2/createCloudCacheConfigGroup?responseFormatType=json',
                                        request_body)

    if response and "createCloudCacheConfigGroupResponse" in response:
        config_list = response["createCloudCacheConfigGroupResponse"].get("cloudCacheConfigGroupList", [])
        if config_list:
            new_no = config_list[0]["configGroupNo"]
            logger.info(f"[Config Group 생성 성공]: {config_group_name} ({new_no})")
            return new_no

    logger.error(f"[Config Group 생성 실패]: {response}")
    return None

# ---------------------------------------------------------
# 2. Redis/Valkey 생성 (Config Group 자동 생성 포함)
# ---------------------------------------------------------
def create_cache(auth_info: BaseAuthInfo, params: dict):
    """
    Cloud DB for Cache (Redis or Valkey) 생성
    """
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')
    service_name = params.get('cloudCacheServiceName')
    memory = params.get('memory')

    user_name = params.get('cloudCacheUserName')
    user_password = params.get('cloudCacheUserPassword')

    # 엔진 버전 코드
    engine_version_code = params.get('engineVersionCode') # 7.2.11

    # DB 종류 코드 (REDIS / VALKEY)
    db_kind_code = params.get('cloudCacheDbmsCode')
    input_code_upper = str(db_kind_code).strip().upper()

    if input_code_upper == "VALKEY":
        final_dbms_code = "Valkey"
    else:
        # 기본값은 Redis로 처리
        final_dbms_code = "Redis"

    mode_code = params.get('cloudCacheModeCode', 'SIMPLE')  # SIMPLE

    # Config Group 이름
    config_group_name = params.get('configGroupNo')
    if not config_group_name:
        config_group_name = f"{service_name}-config"

    # 옵션 파싱
    def parse_bool(val):
        if val is None: return False
        if isinstance(val, bool): return val
        return str(val).strip().upper() in ["O", "Y", "YES", "TRUE"]

    is_ha = parse_bool(params.get('isHa'))
    is_backup = parse_bool(params.get('isBackup'))
    is_auto_backup = parse_bool(params.get('isAutomaticBackup'))

    # 필수값 검증
    if not all([vpc_name, subnet_name, service_name, db_kind_code, user_name, user_password]):
        raise ValueError("필수 입력값 누락 (VPC, Subnet, ServiceName, DBMS, User, PW)")

    # ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)
    if not target_vpc_no: raise ValueError(f"VPC('{vpc_name}')를 찾을 수 없습니다.")

    subnet_map = get_subnet_id_map(auth_info, region_code)
    target_subnet_no = subnet_map.get(subnet_name)
    if not target_subnet_no: raise ValueError(f"Subnet('{subnet_name}')를 찾을 수 없습니다.")

    api_manager = APIManager(auth_info)

    # Config Group 준비
    config_cache_version = f"{engine_version_code}-{mode_code.lower()}"  # "7.2.11-simple"
    config_group_no = _create_cache_config_group(api_manager, region_code, config_group_name, config_cache_version,
                                                final_dbms_code)
    if not config_group_no:
        raise ValueError(f"Config Group('{config_group_name}') 준비 실패")

    # 상품 코드 조회
    image_code = _get_cache_image_product_code(api_manager, region_code, engine_version_code, final_dbms_code)
    if not image_code:
        raise ValueError(f"해당 버전({engine_version_code}) 및 종류({db_kind_code})의 이미지를 찾을 수 없습니다.")

    product_code = _get_cache_product_code(api_manager, region_code, image_code, memory)
    if not product_code:
        raise ValueError("상품 코드를 조회할 수 없습니다.")

    # 중복 확인
    existing = get_cache(auth_info, target_vpc_no, region_code)
    if existing and "getCloudCacheInstanceListResponse" in existing:
        names = [r["cloudCacheServiceName"] for r in
                 existing["getCloudCacheInstanceListResponse"].get("cloudCacheInstanceList", [])]
        if service_name in names:
            raise ValueError(f"Cache 서비스 이름('{service_name}')은(는) 이미 존재합니다.")

    # Body 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "subnetNo": target_subnet_no,
        "cloudCacheModeCode": mode_code,
        "cloudCacheServerNamePrefix": params.get('cloudCacheServerNamePrefix'),
        "cloudCacheServiceName": service_name,
        "cloudCacheDbmsCode": final_dbms_code,
        "engineVersionCode": engine_version_code,
        "cloudCacheImageProductCode": image_code,
        "cloudCacheProductCode": product_code,
        "isHa": is_ha,
        "configGroupNo": config_group_no,
        "cloudCacheUserName": user_name,
        "cloudCacheUserPassword": user_password,
        "cloudCachePort": int(params.get('cloudCachePort', 6379)),
        "isBackup": is_backup,
        "isAutomaticBackup": is_auto_backup
    }

    if is_backup:
        request_body["backupFileRetentionPeriod"] = int(params.get("backupFileRetentionPeriod", 7))

    if not is_auto_backup:
        request_body["backupTime"] = params.get("backupTime", "02:00")

    # API 호출
    response = api_manager.send_request('POST', '/vcache/v2/createCloudCacheInstance?responseFormatType=json',
                                        request_body)

    logger.info(f"[Cache 생성 결과]: {service_name}")
    return response