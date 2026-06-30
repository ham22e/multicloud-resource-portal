from flask import session
from models import KtcCloudAccount
from datetime import datetime, timezone


class KtcAuthInfo:
    def __init__(self, user_id, password, zone='gd1', token=None):
        self.user_id = user_id
        self.password = password
        self.zone = zone
        self.token = token
        self.url = None
        self.req_path = None
        self.method = None
        self.http_body = None


def get_ktc_auth_info():
    user_id = session.get('user_id')
    active_id = session.get('active_account_id')
    active_provider = session.get('active_provider')

    # Provider가 KTC인지 확인
    if user_id and active_id and active_provider in ['KTC', 'KT Cloud']:
        account = KtcCloudAccount.query.filter_by(id=active_id, user_id=user_id).first()

        if account:
            token = session.get('ktc_token')
            expires_at_str = session.get('ktc_token_expires_at')

            if token and expires_at_str:
                try:
                    clean_str = expires_at_str.replace('Z', '+00:00')
                    expires_at = datetime.fromisoformat(clean_str)
                    now = datetime.now(timezone.utc)

                    # 남은 시간이 300초(5분) 미만이면 재발급
                    if (expires_at - now).total_seconds() < 300:
                        token = None

                except Exception as e:
                    token = None

            # 암호화된 비밀번호 복호화
            password = account.get_password()
            return KtcAuthInfo(
                user_id=account.ktc_user_id,
                password=password,
                zone=account.ktc_zone,
                token=token
            )

    return None