from common.urls import ncp_gov, ncp_pub
from ncp_service import BaseAuthInfo
from ncp_service.api_sender import APISender


def is_valid_ncp_credentials(access_key, secret_key, ncp_type='gov'):
    try:
        auth_info = BaseAuthInfo(
            access_key=access_key,
            secret_key=secret_key,
            ncp_type=ncp_type
        )

        auth_info.url = ncp_gov if ncp_type == 'gov' else ncp_pub
        auth_info.method = "GET"
        auth_info.req_path = "/vserver/v2/getRegionList?responseFormatType=json"

        sender = APISender(auth_info)
        response = sender.make_request("GET")

        if response and response.status_code == 200:
            return True

        return False

    except Exception as e:
        return False