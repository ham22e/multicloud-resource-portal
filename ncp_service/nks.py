from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_subnet_id_map
from ncp_service.parallel import run_parallel
from common.logger import logger
from urllib.parse import quote


# ---------------------------------------------------------
# NKS 클러스터 목록 조회
# ---------------------------------------------------------
def get_nks_list(auth_info: BaseAuthInfo, vpc_no=None, region_code="KR"):
    """
    NKS 클러스터 목록 조회
    - 각 클러스터별 노드 상세 정보(nodes) 추가 조회 및 매핑
    """
    api_manager = APIManager(auth_info)

    # 클러스터 목록 API 호출
    url = f'/vnks/v2/clusters'
    response = api_manager.send_request('GET', url)

    if not response or "clusters" not in response:
        return response

    cluster_list = response.get("clusters", [])
    if not cluster_list:
        # logger.info("[NKS 조회 결과]: 0 건")
        return response

    # 상세 조회(노드 정보)를 클러스터별로 병렬 처리(N+1 → 동시 호출).
    # 각 worker는 자신의 cluster dict만 in-place 갱신하고, auth_info는 worker별 사본.
    def _enrich(auth_copy, cluster):
        cluster_uuid = cluster.get("uuid")
        if not cluster_uuid:
            return cluster

        mgr = APIManager(auth_copy)
        try:
            detail_nodes = mgr.send_request('GET', f'/vnks/v2/clusters/{cluster_uuid}/nodes')
            worker_nodes = detail_nodes.get("nodes", [])

            # 노드 풀별로 노드 정보 정리
            node_pools = cluster.get("nodePool", [])
            for pool in node_pools:
                pool_name = pool.get("name")

                # 해당 풀에 속한 노드만 필터링하여 'nodes' 필드에 추가
                pool["nodes"] = [
                    {
                        "serverName": node.get("serverName"),
                        "nodePoolName": node.get("nodePoolName"),
                        "serverImageName": node.get("serverImageName"),
                        "serverSpec": node.get("serverSpec"),
                        "privateIp": node.get("privateIp"),
                        "statusName": node.get("statusName"),
                        "k8sStatus": node.get("k8sStatus"),
                    }
                    for node in worker_nodes
                    if node.get("nodePoolName") == pool_name
                ]
        except Exception as e:
            logger.error(f"NKS 노드 조회 실패 ({cluster_uuid}): {e}")

        return cluster

    run_parallel(auth_info, cluster_list, _enrich, max_workers=8)

    response["clusters"] = cluster_list
    # logger.info(f"[NKS 조회 결과]: {len(cluster_list)} 건 (노드 정보 포함)")
    return response

# ---------------------------------------------------------
# [Internal Helper] NKS 이미지 코드 조회
# ---------------------------------------------------------
def _get_nks_image_code(api_manager, hypervisor_code, software_code):
    url = f'/vnks/v2/option/server-image?hypervisorCode={hypervisor_code}'
    image_list = api_manager.send_request('GET', url)

    if isinstance(image_list, dict):
        image_list = image_list.get("images", [])

    if not image_list: return None

    for image in image_list:
        if image.get('label') == software_code:
            return image.get('value')

    return None


# ---------------------------------------------------------
# [Internal Helper] NKS 상품 코드 조회
# ---------------------------------------------------------
def _get_nks_product_code(api_manager, cpu, memory, image_code, zone_code, use_a_spec=True, hypervisor_code="KVM"):
    encoded_image_code = quote(image_code, safe='')
    url = f'/vnks/v2/option/server-product-code?softwareCode={encoded_image_code}&zoneCode={zone_code}'

    product_list = api_manager.send_request('GET', url)

    if isinstance(product_list, dict):
        product_list = product_list.get("products", [])

    if not product_list: return None

    matched_products = []

    for product in product_list:
        detail = product.get('detail', {})
        cpu_count = detail.get('cpuCount')
        memory_gb = detail.get('memorySizeGb')

        if str(cpu_count) == str(cpu) and str(memory_gb) == str(memory):
            matched_products.append(product)

    if not matched_products:
        logger.error(f"CPU: {cpu}, Memory: {memory} 조건에 맞는 상품이 없습니다.")
        return None

    # XEN은 'a' 타입 구분이 없음
    if hypervisor_code == "XEN":
        return matched_products[0].get('value')

    # KVM은 'a' 타입 구분
    filtered_products = [
        product for product in matched_products
        if ("a" in product.get('value', '').lower()) == use_a_spec
    ]

    if filtered_products:
        return matched_products[0].get('value')

    logger.error(f"{'a 사양' if use_a_spec else 'a 제외 사양'} 상품이 존재하지 않습니다. (CPU={cpu}, Memory={memory})")
    return None


# ---------------------------------------------------------
# [Internal Helper] K8s 버전 코드 조회
# ---------------------------------------------------------
def _get_nks_k8s_version_code(api_manager, hypervisor_code, input_version):
    """
    ex) 사용자 입력 버전(1.33.7)을 API Value(1.33.7-nks.2)로 변환
    """
    url = f'/vnks/v2/option/version?hypervisorCode={hypervisor_code}'
    response = api_manager.send_request('GET', url)

    version_list = []
    if isinstance(response, dict):
        version_list = response.get("k8sVersions", [])
    elif isinstance(response, list):
        version_list = response  # 리스트로 오는 경우 대비

    if not version_list:
        logger.warning(f"K8S 버전 목록 조회 실패 (Hypervisor: {hypervisor_code})")
        return None

    target = str(input_version).strip()

    for v in version_list:
        val = v.get("value", "")
        lbl = v.get("label", "")

        # 정확히 시작하거나, 라벨에 포함된 경우
        # 예: input="1.33.7" -> val="1.33.7-nks.2"
        if val.startswith(target) or target in lbl:
            return val

    return None

# ---------------------------------------------------------
# NKS 생성
# ---------------------------------------------------------
def create_nks(auth_info: BaseAuthInfo, params: dict):
    """
    NKS 클러스터 생성
    """
    api_manager = APIManager(auth_info)

    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    zone_code = params.get('zoneCode')
    vpc_name = params.get("vpcName")
    subnet_name = params.get("subnetName")  # Node Subnet

    lb_public_subnet_name = params.get("lbPublicSubnetName")
    lb_private_subnet_name = params.get("lbPrivateSubnetName")

    cluster_name = params.get("clusterName")
    login_key_name = params.get("loginKeyName")
    k8s_version_input = params.get("k8sVersion")
    hypervisor_code = params.get("hypervisorCode", "KVM")

    # 노드풀 설정
    nodepool_name = params.get("nodepool_name")
    node_count = params.get("nodepool_nodeCount")
    software_code = params.get("nodepool_softwareCode")
    cpu = params.get("nodepool_cpu")
    memory = params.get("nodepool_memory")
    storage_size = params.get("nodepool_storageSize")

    # Public Network 값 파싱 로직
    # Public, O -> True / Private, X -> False
    def parse_public_network(val):
        if val is None: return False
        s = str(val).strip().upper()
        if s in ["PUBLIC", "O", "TRUE", "Y", "YES"]:
            return True
        return False  # Private, X, False

    # Audit Log 값 파싱
    # O -> True / X -> False
    def parse_audit(val):
        if val is None: return False
        s = str(val).strip().upper()
        return s in ["O", "TRUE", "Y", "YES"]

    # useASpec 처리
    use_a_spec = params.get('useASpec', True)
    if isinstance(use_a_spec, str):
        use_a_spec = use_a_spec.upper() in ["Y", "YES", "TRUE", "O"]

    # 필수값 검증
    if not all([vpc_name, subnet_name, cluster_name, cpu, memory]):
        raise ValueError("필수 입력값 누락 (VPC, Subnet, ClusterName, CPU, Memory)")

    # ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)
    if not target_vpc_no: raise ValueError(f"VPC('{vpc_name}')를 찾을 수 없습니다.")

    subnet_map = get_subnet_id_map(auth_info, region_code)
    node_subnet_no = subnet_map.get(subnet_name)
    if not node_subnet_no: raise ValueError(f"Node Subnet('{subnet_name}')를 찾을 수 없습니다.")

    lb_pub_no = subnet_map.get(lb_public_subnet_name)
    lb_pri_no = subnet_map.get(lb_private_subnet_name)
    if not lb_pub_no or not lb_pri_no:
        raise ValueError(f"LB Subnet를 찾을 수 없습니다.")

    # 이미지/상품 코드 조회 (Helper 호출)
    image_code = _get_nks_image_code(api_manager, hypervisor_code, software_code)
    if not image_code:
        raise ValueError(f"이미지 코드를 찾을 수 없습니다. ({software_code})")

    product_code = _get_nks_product_code(api_manager, cpu, memory, image_code, zone_code, use_a_spec, hypervisor_code)
    if not product_code:
        raise ValueError(f"상품 코드를 찾을 수 없습니다. (CPU:{cpu}, Mem:{memory})")

    # K8S 버전 코드 조회
    k8s_version = _get_nks_k8s_version_code(api_manager, hypervisor_code, k8s_version_input)
    if not k8s_version:
        raise ValueError(f"지원하지 않는 K8S 버전입니다: {k8s_version_input}")

    # 중복 확인
    existing_nks = api_manager.send_request('GET', '/vnks/v2/clusters')
    existing_names = [nks["name"] for nks in existing_nks.get("clusters", [])]

    if cluster_name in existing_names:
        raise ValueError(f"NKS 클러스터('{cluster_name}')는 이미 존재합니다.")

    # Body 구성
    nodepool_spec_key = "serverSpecCode" if hypervisor_code == "KVM" else "productCode"
    is_public_network = parse_public_network(params.get("publicNetwork"))
    is_audit_enabled = parse_audit(params.get("log_audit"))

    request_body = {
        "regionCode": region_code,
        "zoneCode": zone_code,
        "vpcNo": int(target_vpc_no),
        "loginKeyName": login_key_name,
        "subnetNoList": [int(node_subnet_no)],
        "lbPublicSubnetNo": int(lb_pub_no),
        "publicNetwork": is_public_network,
        "name": cluster_name,
        "hypervisorCode": hypervisor_code,
        "k8sVersion": k8s_version,
        "log": {
            "audit": is_audit_enabled,
        },
        "authType": "CONFIG_MAP", # 클러스터 인증 방식: ConfigMap 지정
        "nodePool": [
            {
                "name": nodepool_name,
                "nodeCount": int(node_count),
                "subnetNoList": [int(node_subnet_no)],
                "softwareCode": image_code,
                nodepool_spec_key: product_code,
                "storageSize": int(storage_size)
            }
        ]
    }

    if lb_pri_no: request_body["lbPrivateSubnetNo"] = int(lb_pri_no)

    # API 호출
    response = api_manager.send_request('POST', '/vnks/v2/clusters', request_body)

    if response and "error" in response:
        error_msg = response["error"].get("message", "알 수 없는 오류")
        raise ValueError(f"[NKS 생성 실패]: {error_msg}")

    logger.info(f"[NKS 생성 성공]: {cluster_name}")
    return response