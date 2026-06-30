import time
from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger


# ---------------------------------------------------------
# 전역 캐시 저장소 (리소스별 분리)
# 구조: { access_key: ( {data}, timestamp ) }
# ---------------------------------------------------------
VPC_MAP_CACHE = {}
NACL_MAP_CACHE = {}
SUBNET_MAP_CACHE = {}
ACG_MAP_CACHE = {}
SERVER_ID_MAP_CACHE = {}
LB_ID_MAP_CACHE = {}
OS_IMAGE_CACHE = {}

CACHE_TTL = 300  # 5분

# ---------------------------------------------------------
# 1. VPC 매핑 (VPC Name -> VPC No)
# ---------------------------------------------------------
def get_vpc_id_map(auth_info: BaseAuthInfo):
    """
    VPC 이름을 VPC 번호로 변환하는 맵 반환
    Returns: { "test-vpc": "12345", ... }
    """
    global VPC_MAP_CACHE
    key = auth_info.access_key

    # 캐시 유효성 검사
    if key in VPC_MAP_CACHE:
        data, timestamp = VPC_MAP_CACHE[key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', '/vpc/v2/getVpcList?responseFormatType=json')

    vpc_map = {}
    if response and "getVpcListResponse" in response:
        for vpc in response["getVpcListResponse"].get("vpcList", []):
            vpc_map[vpc["vpcName"]] = vpc["vpcNo"]

    # 캐시 갱신
    VPC_MAP_CACHE[key] = (vpc_map, time.time())

    return vpc_map


# ---------------------------------------------------------
# 2. NACL 매핑 (NACL Name -> ID / VPC ID -> Default NACL ID)
# ---------------------------------------------------------
def get_nacl_id_map(auth_info: BaseAuthInfo):
    """
    NACL 이름 변환 맵과 VPC별 Default NACL 맵 반환
    Returns:
        nacl_name_map: { "test-nacl": "55555" }
        vpc_default_nacl_map: { "vpc-no-12345": "default-nacl-no-999" }
    """
    global NACL_MAP_CACHE
    key = auth_info.access_key

    if key in NACL_MAP_CACHE:
        data, timestamp = NACL_MAP_CACHE[key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', '/vpc/v2/getNetworkAclList?responseFormatType=json')

    nacl_name_map = {}
    vpc_default_nacl_map = {}

    if response and "getNetworkAclListResponse" in response:
        for acl in response["getNetworkAclListResponse"].get("networkAclList", []):
            # 1) 이름 -> ID 매핑
            nacl_name_map[acl["networkAclName"]] = acl["networkAclNo"]

            # 2) Default NACL 매핑 (isDefault가 True인 경우)
            if acl.get("isDefault") is True:
                vpc_default_nacl_map[acl["vpcNo"]] = acl["networkAclNo"]

    NACL_MAP_CACHE[key] = ((nacl_name_map, vpc_default_nacl_map), time.time())

    return nacl_name_map, vpc_default_nacl_map


# ---------------------------------------------------------
# 3. Subnet 매핑 (Subnet Name -> Subnet No)
# ---------------------------------------------------------
def get_subnet_id_map(auth_info: BaseAuthInfo, region_code="KR"):
    """
    서브넷 이름을 서브넷 번호로 변환하는 맵 반환
    Returns: { "public-subnet-a": "98765", ... }
    """
    global SUBNET_MAP_CACHE
    cache_key = f"{auth_info.access_key}_{region_code}"

    if cache_key in SUBNET_MAP_CACHE:
        data, timestamp = SUBNET_MAP_CACHE[cache_key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET',
                                        f'/vpc/v2/getSubnetList?responseFormatType=json&regionCode={region_code}')

    subnet_map = {}
    if response and "getSubnetListResponse" in response:
        for sub in response["getSubnetListResponse"].get("subnetList", []):
            subnet_map[sub["subnetName"]] = sub["subnetNo"]

    SUBNET_MAP_CACHE[cache_key] = (subnet_map, time.time())
    return subnet_map


# ---------------------------------------------------------
# 4. ACG 매핑 (ACG Name -> ACG No)
# ---------------------------------------------------------
def get_acg_id_map(auth_info: BaseAuthInfo, region_code="KR"):
    """
    ACG 이름을 ACG 번호로 변환하는 맵 반환
    Returns: { "acg-test-name": "acg-no-12345", ... }
    """
    global ACG_MAP_CACHE
    cache_key = f"{auth_info.access_key}_{region_code}"

    if cache_key in ACG_MAP_CACHE:
        data, timestamp = ACG_MAP_CACHE[cache_key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)

    response = api_manager.send_request('GET',
                                        f'/vserver/v2/getAccessControlGroupList?responseFormatType=json&regionCode={region_code}')

    acg_map = {}
    if response and "getAccessControlGroupListResponse" in response:
        for acg in response["getAccessControlGroupListResponse"].get("accessControlGroupList", []):
            acg_map[acg["accessControlGroupName"]] = acg["accessControlGroupNo"]

    ACG_MAP_CACHE[cache_key] = (acg_map, time.time())
    return acg_map


# ---------------------------------------------------------
# 5. Server 매핑 (Server Name -> Server No)
# ---------------------------------------------------------
def get_server_id_map(auth_info, region_code="KR"):
    """
    Returns: { "test-vm01": "12345789", ... }
    """
    global SERVER_ID_MAP_CACHE
    cache_key = f"{auth_info.access_key}_{region_code}"

    if cache_key in SERVER_ID_MAP_CACHE:
        data, timestamp = SERVER_ID_MAP_CACHE[cache_key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET',
                                        f'/vserver/v2/getServerInstanceList?responseFormatType=json&regionCode={region_code}')

    server_map = {}
    if response and "getServerInstanceListResponse" in response:
        for s in response["getServerInstanceListResponse"].get("serverInstanceList", []):
            server_map[s["serverName"]] = s["serverInstanceNo"]

    SERVER_ID_MAP_CACHE[cache_key] = (server_map, time.time())
    return server_map


# ---------------------------------------------------------
# 6. Load Balancer 매핑 (LB Name -> LB Instance No)
# ---------------------------------------------------------
def get_load_balancer_id_map(auth_info: BaseAuthInfo, region_code="KR"):
    """
    로드밸런서 이름 -> 인스턴스 번호 매핑
    """
    global LB_ID_MAP_CACHE
    cache_key = f"{auth_info.access_key}_{region_code}"

    if cache_key in LB_ID_MAP_CACHE:
        data, timestamp = LB_ID_MAP_CACHE[cache_key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    url = f'/vloadbalancer/v2/getLoadBalancerInstanceList?responseFormatType=json&regionCode={region_code}'
    response = api_manager.send_request('GET', url)

    lb_map = {}
    if response and "getLoadBalancerInstanceListResponse" in response:
        for lb in response["getLoadBalancerInstanceListResponse"].get("loadBalancerInstanceList", []):
            lb_map[lb["loadBalancerName"]] = lb["loadBalancerInstanceNo"]

    LB_ID_MAP_CACHE[cache_key] = (lb_map, time.time())
    return lb_map


# ---------------------------------------------------------
# 7. Server OS Image 매핑 (Name -> ImageNo)
# ---------------------------------------------------------
def get_server_img_map(auth_info: BaseAuthInfo, region_code="KR"):
    global OS_IMAGE_CACHE
    cache_key = f"{auth_info.access_key}_{region_code}"

    if cache_key in OS_IMAGE_CACHE:
        data, timestamp = OS_IMAGE_CACHE[cache_key]
        if time.time() - timestamp < CACHE_TTL:
            return data

    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', f'/vserver/v2/getServerImageList?responseFormatType=json&regionCode={region_code}&hypervisorTypeCodeList.1=KVM')

    img_map = {}
    if response and "getServerImageListResponse" in response:
        for img in response["getServerImageListResponse"].get("serverImageList", []):
            img_map[img["serverImageName"]] = img["serverImageNo"]

    OS_IMAGE_CACHE[cache_key] = (img_map, time.time())
    return img_map


_OS_NAME_MAP: dict[str, str] = {
    "ubuntu":    "Ubuntu",
    "rocky":     "Rocky Linux",
    "centos":    "CentOS",
    "win":       "Windows Server",
    "almalinux": "AlmaLinux",
}
_RECOMMENDED_OS_CODES = {"ubuntu-24.04-base"}


def get_server_image_catalog(auth_info: BaseAuthInfo, region_code: str = "KR") -> list[dict]:
    """
    NCP getServerImageList → OSPickerCard용 구조체 리스트로 변환한다.
    get_server_img_map()의 캐시를 재활용하므로 추가 API 호출이 없다.
    """
    img_map = get_server_img_map(auth_info, region_code)

    result = []
    for name in img_map.keys():
        parts   = name.split("-")
        os_key  = parts[0].lower() if parts else name
        label   = _OS_NAME_MAP.get(os_key, os_key.capitalize())
        version = parts[1] if len(parts) >= 2 else ""
        result.append({
            "code":        name,
            "label":       label,
            "version":     version,
            "recommended": name in _RECOMMENDED_OS_CODES,
        })

    result.sort(key=lambda x: (x["label"], x["version"]))
    return result


# 캐시 초기화 함수
def clear_caches():
    global VPC_MAP_CACHE, NACL_MAP_CACHE, SUBNET_MAP_CACHE, ACG_MAP_CACHE
    VPC_MAP_CACHE.clear()
    NACL_MAP_CACHE.clear()
    SUBNET_MAP_CACHE.clear()
    ACG_MAP_CACHE.clear()
    logger.info("모든 VPC/ACG 관련 캐시가 초기화되었습니다.")