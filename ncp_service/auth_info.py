from flask import session
from models import NcpCloudAccount


class BaseAuthInfo:
    def __init__(self, access_key, secret_key, ncp_type='gov'):
        self.access_key = access_key
        self.secret_key = secret_key
        self.ncp_type = ncp_type
        self.url = None
        self.method = None
        self.req_path = None
        self.http_body = None
        self.api_key = None


def get_auth_info():
    user_id = session.get('user_id')
    active_id = session.get('active_account_id')

    if user_id and active_id:
        # DB에서 해당 계정 정보 조회
        account = NcpCloudAccount.query.filter_by(id=active_id, user_id=user_id).first()

        if account:
            # 암호화된 키를 복호화하여 반환
            ak, sk = account.get_keys()
            return BaseAuthInfo(
                access_key=ak,
                secret_key=sk,
                ncp_type=account.ncp_type
            )

    # 인증 정보 없음
    return None