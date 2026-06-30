import time
from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo

# TTL 설정 (초 단위, 5분)
CACHE_TTL = 300

# 계정별 캐시: { "user_id_zone": (data, timestamp) }
VM_NAME_CACHE = {}
SERVER_NAME_CACHE = {}
TIER_CACHE = {}
IMAGE_CACHE = {}
FLAVOR_CACHE = {}


def _get_cache_key(auth_info: KtcAuthInfo):
    return f"{auth_info.user_id}_{auth_info.zone}"

# ---------------------------------------------------------
# 1. VM IP ➝ VM 이름 매핑
# ---------------------------------------------------------
def get_vm_name_map(auth_info: KtcAuthInfo, force_refresh=False, include_lb=True):
    global VM_NAME_CACHE
    cache_key = f"{_get_cache_key(auth_info)}_lb_{include_lb}"

    # 캐시 확인
    if not force_refresh and cache_key in VM_NAME_CACHE:
        data, cached_time = VM_NAME_CACHE[cache_key]
        if time.time() - cached_time < CACHE_TTL:
            return data

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', '/server/servers/detail')
    vms = response.get("servers", []) if isinstance(response, dict) else []

    vm_map = {}
    for vm in vms:
        name = vm.get("name")
        addresses = vm.get("addresses", {})
        for net_name, nic_list in addresses.items():
            for nic in nic_list:
                ip = nic.get("addr")
                if ip:
                    vm_map[ip] = name

    # LoadBalancer IP 매핑
    if include_lb:
        lb_response = api_manager.send_request('GET', '/loadbalancers')
        if isinstance(lb_response, dict):
            lbs = lb_response.get("data", [])

            for lb in lbs:
                lb_name = lb.get("loadbalancerName")
                lb_ip = lb.get("serviceIp")

                if lb_name and lb_ip:
                    if lb_ip in vm_map and f"[LB] {lb_name}" not in vm_map[lb_ip]:
                        vm_map[lb_ip] += f", [LB] {lb_name}"
                    else:
                        vm_map[lb_ip] = f"[LB] {lb_name}"

    VM_NAME_CACHE[cache_key] = (vm_map, time.time())
    return vm_map


# ---------------------------------------------------------
# 2. Server id ➝ Server 이름 매핑
# ---------------------------------------------------------
def get_server_name_map(auth_info: KtcAuthInfo, force_refresh=False):
    global SERVER_NAME_CACHE
    cache_key = _get_cache_key(auth_info)

    if not force_refresh and cache_key in SERVER_NAME_CACHE:
        data, cached_time = SERVER_NAME_CACHE[cache_key]
        if time.time() - cached_time < CACHE_TTL:
            return data

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request("GET", "/server/servers/detail")
    servers = response.get("servers", []) if isinstance(response, dict) else []

    name_map = {srv["id"]: srv["name"] for srv in servers if "id" in srv and "name" in srv}
    SERVER_NAME_CACHE[cache_key] = (name_map, time.time())

    return name_map

# ---------------------------------------------------------
# 3. Tier name ➝ Network id 매핑
# ---------------------------------------------------------
def get_tier_map(auth_info: KtcAuthInfo, force_refresh=False):
    global TIER_CACHE
    cache_key = _get_cache_key(auth_info)

    if not force_refresh and cache_key in TIER_CACHE:
        data, cached_time = TIER_CACHE[cache_key]
        if time.time() - cached_time < CACHE_TTL:
            return data

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', '/nsm/v1/network')
    networks = response.get("data", []) if isinstance(response, dict) else []

    tier_map = {net["refName"]: net["refId"] for net in networks if "refName" in net and "refId" in net}
    TIER_CACHE[cache_key] = (tier_map, time.time())

    return tier_map


# ---------------------------------------------------------
# 4. Image Name ➝ Image ID 매핑
# ---------------------------------------------------------
def get_image_map(auth_info: KtcAuthInfo, force_refresh=False):
    global IMAGE_CACHE
    cache_key = _get_cache_key(auth_info)

    if not force_refresh and cache_key in IMAGE_CACHE:
        data, cached_time = IMAGE_CACHE[cache_key]
        if time.time() - cached_time < CACHE_TTL:
            return data

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', '/image/images?limit=200')
    images = response.get("images", []) if isinstance(response, dict) else []

    image_map = {img["name"]: img["id"] for img in images if img.get("status") == "active"}
    IMAGE_CACHE[cache_key] = (image_map, time.time())

    return image_map


# ---------------------------------------------------------
# 5. Flavor 매핑
# ---------------------------------------------------------
def get_flavor_map(auth_info: KtcAuthInfo, force_refresh=False):
    global FLAVOR_CACHE
    cache_key = _get_cache_key(auth_info)

    if not force_refresh and cache_key in FLAVOR_CACHE:
        data, cached_time = FLAVOR_CACHE[cache_key]
        if time.time() - cached_time < CACHE_TTL:
            return data

    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', '/server/flavors/detail')
    flavors = response.get("flavors", []) if isinstance(response, dict) else []

    flavor_map = {f.get('name', '').lower(): f.get('id') for f in flavors}

    FLAVOR_CACHE[cache_key] = (flavor_map, time.time())
    return flavor_map

