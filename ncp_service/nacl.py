from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc import get_vpc
from common.logger import logger


# ---------------------------------------------------------
# Network ACL 조회
# ---------------------------------------------------------
def get_nacl(auth_info: BaseAuthInfo, vpc_no: str, region_code="KR"):
    """
    NACL 목록 조회
    """
    api_manager = APIManager(auth_info)

    # API 호출
    response = api_manager.send_request('GET', f'/vpc/v2/getNetworkAclList?'
                                               f'responseFormatType=json'
                                               f'&regionCode={region_code}'
                                               f'&vpcNo={vpc_no}')

    # VPC 목록 조회 (vpcNo -> vpcName 변환)
    try:
        vpc_response = get_vpc(auth_info, region_code)
        vpc_map = {}

        if vpc_response and 'getVpcListResponse' in vpc_response:
            for vpc in vpc_response['getVpcListResponse'].get('vpcList', []):
                vpc_map[vpc['vpcNo']] = vpc['vpcName']

        # NACL 리스트에 vpcName 주입
        if response and 'getNetworkAclListResponse' in response:
            nacl_list = response['getNetworkAclListResponse'].get('networkAclList', [])
            for nacl in nacl_list:
                target_vpc_no = nacl.get('vpcNo')
                nacl['vpcName'] = vpc_map.get(target_vpc_no, target_vpc_no)

    except Exception as e:
        logger.warning(f"VPC 이름 매핑 중 오류 발생: {e}")

    return response


# ---------------------------------------------------------
# Network ACL 생성
# ---------------------------------------------------------
def create_nacl(auth_info: BaseAuthInfo, params: dict):
    """
    Network ACL 생성
    """
    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    nacl_name = params.get('networkAclName')

    # 필수 값 검증
    if not vpc_name or not nacl_name:
        raise ValueError("VPC 이름과 NACL 이름은 필수 입력값입니다.")

    # VPC Name -> VPC No 변환 (Reverse Lookup)
    vpc_list_data = get_vpc(auth_info, region_code)
    target_vpc_no = None

    if vpc_list_data and 'getVpcListResponse' in vpc_list_data:
        for vpc in vpc_list_data['getVpcListResponse'].get('vpcList', []):
            if vpc['vpcName'] == vpc_name:
                target_vpc_no = vpc['vpcNo']
                break

    if not target_vpc_no:
        raise ValueError(f"'{vpc_name}'을(를) 찾을 수 없습니다. 존(Region)이나 이름을 확인해주세요.")

    # 중복 확인
    api_manager = APIManager(auth_info)

    # NACL 목록 조회
    nacl_list_response = api_manager.send_request('GET', f'/vpc/v2/getNetworkAclList?'
                                                         f'responseFormatType=json'
                                                         f'&regionCode={region_code}'
                                                         f'&vpcNo={target_vpc_no}')

    if nacl_list_response and 'getNetworkAclListResponse' in nacl_list_response:
        nacl_list = nacl_list_response['getNetworkAclListResponse'].get('networkAclList', [])

        # 중복 검사
        existing_names = [nacl['networkAclName'] for nacl in nacl_list]
        if nacl_name in existing_names:
            raise ValueError(f"Network ACL('{nacl_name}')은(는) 이미 존재합니다.")

    # API 요청 구성
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "networkAclName": nacl_name
    }

    # NACL 생성 요청
    response_data = api_manager.send_request('POST',
                                             '/vpc/v2/createNetworkAcl?responseFormatType=json',
                                             request_body)

    logger.info(f"[Network ACL 생성 성공]: {nacl_name}")

    return response_data