from ncp_service.api_manager import APIManager
from ncp_service.auth_info import BaseAuthInfo
from ncp_service.vpc_util import get_vpc_id_map, get_subnet_id_map
from common.logger import logger


# ---------------------------------------------------------
# 1. NAT Gateway 조회
# ---------------------------------------------------------
def get_natgw(auth_info: BaseAuthInfo, region_code="KR", vpc_no=None):
    """
    NAT Gateway 목록 조회
    """
    api_manager = APIManager(auth_info)

    # 기본 URL
    url = f'/vpc/v2/getNatGatewayInstanceList?responseFormatType=json&regionCode={region_code}'

    # vpcNo가 있으면 vpcName으로 변환
    if vpc_no:
        # 1. 캐시된 맵 가져오기 ({ "vpcName": "vpcNo" })
        vpc_map = get_vpc_id_map(auth_info)

        # 2. Reverse Lookup (vpcNo -> vpcName 찾기)
        target_vpc_name = None
        for name, no in vpc_map.items():
            if no == vpc_no:
                target_vpc_name = name
                break

        if target_vpc_name:
            # NCP API는 vpcName으로 필터링 지원
            url += f'&vpcName={target_vpc_name}'
        else:
            # VPC 번호는 있는데 이름을 못 찾은 경우
            logger.warning(f"vpcNo({vpc_no})에 해당하는 VPC 이름을 찾을 수 없습니다.")

    # 3. API 호출
    response = api_manager.send_request('GET', url)

    return response


# ---------------------------------------------------------
# 2. NAT Gateway 생성
# ---------------------------------------------------------
def create_natgw(auth_info: BaseAuthInfo, params: dict):
    """
    NAT Gateway 생성
    params: { regionCode, vpcName, natGatewayName, zoneCode, publicIpInstanceNo(옵션) }
    """
    # 파라미터 추출
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    natgw_name = params.get('natGatewayName')
    subnet_name = params.get('subnetName')
    zone_code = params.get('zoneCode', 'KR-1')

    # 엑셀에서 넘어온 값 (번호가 있거나, 없거나, "O"이거나)
    public_ip_input = params.get('publicIpInstanceNo')

    # 필수 값 검증
    if not all([vpc_name, natgw_name, zone_code, subnet_name]):
        raise ValueError("필수 입력값 누락 (VPC이름, NATGW이름, Zone, Subnet이름)")

    # VPC Name -> VPC No 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)

    if not target_vpc_no:
        raise ValueError(f"VPC('{vpc_name}')을(를) 찾을 수 없습니다.")

    # Subnet Name -> Subnet No 변환
    subnet_map = get_subnet_id_map(auth_info, region_code)
    target_subnet_no = subnet_map.get(subnet_name)

    if not target_subnet_no:
        raise ValueError(f"Subnet('{subnet_name}')을(를) 찾을 수 없습니다.")

    api_manager = APIManager(auth_info)

    # 중복 확인 (NAT Gateway 이름)
    current_list = api_manager.send_request('GET', f'/vpc/v2/getNatGatewayInstanceList?'
                                                   f'responseFormatType=json&regionCode={region_code}&vpcName={vpc_name}')
    if current_list and 'getNatGatewayInstanceListResponse' in current_list:
        for gw in current_list['getNatGatewayInstanceListResponse'].get('natGatewayInstanceList', []):
            if gw['natGatewayName'] == natgw_name:
                raise ValueError(f"NAT Gateway('{natgw_name}')은(는) 이미 존재합니다.")

    # API 요청 구성 (Public IP 로직 적용)
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "subnetNo": target_subnet_no,
        "natGatewayName": natgw_name,
        "zoneCode": zone_code
    }

    # 값이 유효한 경우에만 파라미터 포함
    # 빈 문자열(""), None, "None", "null" 등이 아닐 때만 번호로 인식하여 추가
    if public_ip_input and str(public_ip_input).strip().lower() not in ["", "none", "null", "o"]:
        request_body["publicIpInstanceNo"] = public_ip_input
        logger.info(f"지정된 Public IP({public_ip_input})를 사용하여 NAT Gateway를 생성합니다.")
    else:
        logger.info(f"Public IP 미지정: 자동으로 공인 IP를 생성하여 할당합니다.")

    # 생성 요청
    response = api_manager.send_request('POST', '/vpc/v2/createNatGatewayInstance?responseFormatType=json',
                                        request_body)

    logger.info(f"[NAT Gateway 생성 성공]: {natgw_name}")
    return response


# ---------------------------------------------------------
# [Helper] Private Route Table ID 찾기
# ---------------------------------------------------------
def _get_private_route_table_no(api_manager, region_code, vpc_no):
    """
    해당 VPC에서 'PRIVATE' 서브넷 타입을 지원하는 Route Table No 찾기
    """
    response = api_manager.send_request('GET',
                                        f'/vpc/v2/getRouteTableList?responseFormatType=json&regionCode={region_code}&vpcNo={vpc_no}')

    if response and "getRouteTableListResponse" in response:
        route_table_list = response["getRouteTableListResponse"].get("routeTableList", [])

        for rt in route_table_list:
            subnet_type_obj = rt.get("supportedSubnetType", {})

            if isinstance(subnet_type_obj, dict) and subnet_type_obj.get("code") == "PRIVATE":
                return rt["routeTableNo"]

    return None


# ---------------------------------------------------------
# 3. Private Route Table에 NAT Gateway 추가
# ---------------------------------------------------------
def add_route_to_private_table(auth_info: BaseAuthInfo, params: dict):
    """
    Private Route Table에 NAT Gateway 경로(0.0.0.0/0) 추가
    """
    region_code = params.get('regionCode', 'KR')
    vpc_name = params.get('vpcName')
    natgw_name = params.get('natGatewayName')
    natgw_no = params.get('natGatewayInstanceNo')

    if not vpc_name or not natgw_name:
        raise ValueError("VPC 이름과 NAT Gateway 이름은 필수입니다.")

    # VPC ID 변환
    vpc_map = get_vpc_id_map(auth_info)
    target_vpc_no = vpc_map.get(vpc_name)
    if not target_vpc_no:
        raise ValueError(f"VPC('{vpc_name}')를 찾을 수 없습니다.")

    api_manager = APIManager(auth_info)

    # NAT Gateway 번호 찾기 (번호가 없을 경우 이름으로 조회)
    if not natgw_no:
        nat_list = api_manager.send_request('GET',
                                            f'/vpc/v2/getNatGatewayInstanceList?responseFormatType=json&regionCode={region_code}&vpcNo={target_vpc_no}')
        if nat_list and 'getNatGatewayInstanceListResponse' in nat_list:
            for gw in nat_list['getNatGatewayInstanceListResponse'].get('natGatewayInstanceList', []):
                if gw['natGatewayName'] == natgw_name:
                    natgw_no = gw['natGatewayInstanceNo']
                    break

        if not natgw_no:
            raise ValueError(f"NAT Gateway({natgw_name})를 찾을 수 없습니다.")

    # Private Route Table 찾기
    target_route_table_no = _get_private_route_table_no(api_manager, region_code, target_vpc_no)

    if not target_route_table_no:
        raise ValueError(f"해당 VPC({vpc_name})에 'PRIVATE' 타입의 Route Table이 존재하지 않습니다.")

    # 중복 경로 확인
    route_list_res = api_manager.send_request('GET',
                                              f'/vpc/v2/getRouteList?responseFormatType=json&regionCode={region_code}&routeTableNo={target_route_table_no}&vpcNo={target_vpc_no}')

    if route_list_res and "getRouteListResponse" in route_list_res:
        for route in route_list_res["getRouteListResponse"].get("routeList", []):
            current_target_type = route.get("targetType", {})
            current_code = None

            if isinstance(current_target_type, dict):
                current_code = current_target_type.get("code")
            else:
                current_code = route.get("targetTypeCode")

            # 조건 검사: 0.0.0.0/0 이면서 대상이 NATGW 인지
            if route.get("destinationCidrBlock") == "0.0.0.0/0" and current_code == "NATGW":

                # 이미 설정된 대상이 내가 연결하려는 NAT GW인지 확인
                if route.get("targetNo") == natgw_no:
                    logger.info(f"이미 설정된 라우트입니다. (Route Table: {target_route_table_no})")
                    return {"success": True, "message": "Already configured"}
                else:
                    raise ValueError(f"이미 다른 NAT Gateway가 설정되어 있습니다.")

    # 5. Route 추가 요청 (NCP API 포맷: routeList.1.xxx)
    request_body = {
        "regionCode": region_code,
        "vpcNo": target_vpc_no,
        "routeTableNo": target_route_table_no,
        "routeList.1.destinationCidrBlock": "0.0.0.0/0",
        "routeList.1.targetTypeCode": "NATGW",
        "routeList.1.targetName": natgw_name,
        "routeList.1.targetNo": natgw_no
    }

    # API 호출
    response = api_manager.send_request('POST', '/vpc/v2/addRoute?responseFormatType=json', request_body)

    logger.info(f"Route Table({target_route_table_no})에 NAT Gateway 연결 완료")

    return response