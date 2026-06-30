from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo
from ktc_service.ktc_util import get_vm_name_map
from common.logger import logger

# ---------------------------------------------------------
# Public IP 조회
# ---------------------------------------------------------
def get_public_ip(auth_info: KtcAuthInfo):
    api_manager = KtcAPIManager(auth_info)
    response = api_manager.send_request('GET', f'/nsm/v1/publicIp?size=2000')

    vm_map = get_vm_name_map(auth_info)  # 내부 IP ➝ VM 이름 매핑

    if response and isinstance(response, dict) and "data" in response:
        for ip in response["data"]:
            if ip.get("type") == "STATICNAT" and ip.get("staticNats"):
                guest_ip = ip["staticNats"][0].get("mappedIp")
                ip["vmName"] = vm_map.get(guest_ip, "-")
            else:
                for vip in ip.get("portForwardings", []):
                    guest_ip = vip.get("mappedIp")
                    if guest_ip:
                        vip["vmName"] = vm_map.get(guest_ip, "-")

    return response


def create_public_ip(auth_info: KtcAuthInfo):
    try:
        api_manager = KtcAPIManager(auth_info)
        response = api_manager.send_request('POST', '/nsm/v1/publicIp')

        logger.info("Public IP 생성 성공")
        return response

    except Exception as e:
        raise Exception(f"{str(e)}")

