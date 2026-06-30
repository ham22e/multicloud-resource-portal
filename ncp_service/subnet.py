from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc import get_vpc
# [변경] 분리된 함수들 임포트
from ncp_service.vpc_util import get_vpc_id_map, get_nacl_id_map
from common.logger import logger


# ---------------------------------------------------------
# Subnet 조회
# ---------------------------------------------------------
def get_subnet(auth_info: BaseAuthInfo, vpc_no: str, region_code="KR"):
    """
    Subnet 목록 조회
    """
    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', f'/vpc/v2/getSubnetList?'
                                               f'responseFormatType=json'
                                               f'&regionCode={region_code}'
                                               f'&vpcNo={vpc_no}')
    try:
        vpc_data = get_vpc(auth_info, region_code)
        vpc_map = {}
        if vpc_data and 'getVpcListResponse' in vpc_data:
            for v in vpc_data['getVpcListResponse'].get('vpcList', []):
                vpc_map[v['vpcNo']] = v['vpcName']

        if response and 'getSubnetListResponse' in response:
            subnet_list = response['getSubnetListResponse'].get('subnetList', [])
            for subnet in subnet_list:
                target_vpc_no = subnet.get('vpcNo')
                subnet['vpcName'] = vpc_map.get(target_vpc_no, target_vpc_no)

    except Exception as e:
        logger.warning(f"Subnet VPC 매핑 오류: {e}")

    return response


# ---------------------------------------------------------
# Subnet 생성
# ---------------------------------------------------------
def create_subnet(auth_info: BaseAuthInfo, params: dict):
    # 1. 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    subnet_name = params.get('subnetName')
    subnet_cidr = params.get('subnet')
    zone_code = params.get('zoneCode', 'KR-1')
    nacl_name = params.get('networkAclName')
    if nacl_name == "": nacl_name = None

    subnet_type_code = params.get('subnetTypeCode', 'PUBLIC')
    usage_type_code = params.get('usageTypeCode', 'GEN')

    if not all([vpc_name, subnet_name, subnet_cidr, zone_code]):
        raise ValueError("필수 입력값 누락")

    # VPC 이름 → ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)

    if not target_vpc_no:
        raise ValueError(f"VPC('{vpc_name}')을(를) 찾을 수 없습니다.")

    # NACL ID 결정
    # NACL 정보 가져오기
    nacl_name_map, vpc_default_nacl_map = get_nacl_id_map(auth_info)

    target_nacl_no = None

    if nacl_name:
        target_nacl_no = nacl_name_map.get(nacl_name)
        if not target_nacl_no:
            logger.info(f"캐시에서 Network ACL({nacl_name}) 못 찾음. API 재조회 시도")
            raise ValueError(f"Network ACL('{nacl_name}')을 찾을 수 없습니다.")
    else:
        target_nacl_no = vpc_default_nacl_map.get(target_vpc_no)
        if not target_nacl_no:
            raise ValueError(f"VPC('{vpc_name}')의 기본 NACL 정보를 찾을 수 없습니다.")

    # Subnet 중복 확인 (이름 & CIDR)
    api_manager = APIManager(auth_info)
    current_subnets = api_manager.send_request('GET',
                                               f'/vpc/v2/getSubnetList?responseFormatType=json&regionCode={region_code}&vpcNo={target_vpc_no}')

    if current_subnets and 'getSubnetListResponse' in current_subnets:
        for sub in current_subnets['getSubnetListResponse'].get('subnetList', []):
            if sub['subnetName'] == subnet_name:
                raise ValueError(f"Subnet('{subnet_name}')은 이미 존재합니다.")
            if sub['subnet'] == subnet_cidr:
                raise ValueError(f"Subnet CIDR('{subnet_cidr}')는 이미 존재합니다.")

    # 생성 요청
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "subnetName": subnet_name,
        "subnet": subnet_cidr,
        "zoneCode": zone_code,
        "networkAclNo": target_nacl_no,
        "subnetTypeCode": subnet_type_code,
        "usageTypeCode": usage_type_code
    }

    response = api_manager.send_request('POST', '/vpc/v2/createSubnet?responseFormatType=json', request_body)

    logger.info(f"[Subnet 생성 성공]: {subnet_name}")
    return response