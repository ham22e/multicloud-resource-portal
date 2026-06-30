from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map
from common.logger import logger


def get_region_list(auth_info: BaseAuthInfo):
    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', '/vserver/v2/getRegionList?responseFormatType=json')

    # if response and 'getRegionListResponse' in response:
    #     return response['getRegionListResponse'].get('regionList', [])

    return response


def get_vpc(auth_info: BaseAuthInfo, region_code="KR"):
    """
    VPC 목록 조회
    """
    api_manager = APIManager(auth_info)
    response = api_manager.send_request('GET', f'/vpc/v2/getVpcList?'
                                           f'responseFormatType=json'
                                           f'&regionCode={region_code}')

    return response


def create_vpc(auth_info: BaseAuthInfo, params: dict):
    """
    VPC 생성
    """
    # 파라미터 추출
    region_code = params.get('regionCode')
    vpc_name = params.get('vpcName')
    ipv4_cidr_block = params.get('ipv4CidrBlock')

    # 필수 값 검즘
    if not all([region_code, vpc_name, ipv4_cidr_block]):
        missing = [k for k, v in
                   {"regionCode": region_code, "vpcName": vpc_name, "ipv4CidrBlock": ipv4_cidr_block}.items() if not v]
        raise ValueError(f"필수 입력값이 누락되었습니다: {missing}")

    # 중복 확인
    vpc_map = get_vpc_id_map(auth_info)

    if vpc_name in vpc_map:
        raise ValueError(f"VPC('{vpc_name}')은 이미 존재합니다.")

    request_body = {
        "regionCode": region_code,
        "vpcName": vpc_name,
        "ipv4CidrBlock": ipv4_cidr_block
    }

    # API 호출
    api_manager = APIManager(auth_info)
    response_data = api_manager.send_request('POST', '/vpc/v2/createVpc?responseFormatType=json', request_body)

    logger.info(f"[VPC 생성 성공]: {vpc_name}")
    return response_data