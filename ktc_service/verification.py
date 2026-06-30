from ktc_service.auth_info import KtcAuthInfo
from ktc_service.api_token import KtcTokenManager


def is_valid_ktc_credentials(user_id, password, zone='gd1'):
    try:
        auth_info = KtcAuthInfo(
            user_id=user_id,
            password=password,
            zone=zone
        )

        token_manager = KtcTokenManager(auth_info)
        token = token_manager.get_token()

        if token:
            return True

        return False

    except Exception as e:
        return False