"""
pytest 공용 fixture 및 테스트 환경 설정.

- 테스트는 반드시 가상환경(.venv) 안에서 실행한다.
- DB는 sqlite in-memory로 오버라이드하여 MySQL 의존을 제거한다.
- app/client fixture는 지연 import로 두어, Flask 앱을 쓰지 않는 순수 테스트는
  서드파티 의존 없이도 수집/실행된다.
"""
import os

# 프로젝트(config.py 등) import 이전에 테스트용 환경값을 고정한다.
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key")

import pytest


@pytest.fixture
def base_json():
    """WEB 서버 1대 기본 구성 (patch/summary 특성 테스트 공용)."""
    return {
        "meta": {"customer": "acme", "project": "shop", "env": "dev", "regionCode": "KR"},
        "vpc": [{"vpcName": "acme-shop-dev-vpc", "ipv4CidrBlock": "10.0.0.0/16"}],
        "subnet": [{"subnetName": "acme-shop-dev-sub-pub", "subnet": "10.0.1.0/24",
                    "subnetTypeCode": "PUBLIC", "zoneCode": "KR-1"}],
        "server": [{"serverName": "acme-shop-dev-vm-web1",
                    "vCPU": 2, "memory": 4,
                    "blockStorageMappingList_1_blockStorageSize": 50,
                    "networkInterface_1_ip": "10.0.1.10",
                    "associateWithPublicIp": "Y",
                    "loginKeyName": "acme-shop-key"}],
        "acg": [{"accessControlGroupName": "acme-shop-dev-acg-web"}],
        "acg_rule": {
            "inbound": [
                {"portRange": "22",  "protocolTypeCode": "TCP", "sourceData": "0.0.0.0/0", "regionCode": "KR", "vpcNo": "", "accessControlGroupNo": "acme-shop-dev-acg-web", "acgRuleDescription": "SSH"},
                {"portRange": "80",  "protocolTypeCode": "TCP", "sourceData": "0.0.0.0/0", "regionCode": "KR", "vpcNo": "", "accessControlGroupNo": "acme-shop-dev-acg-web", "acgRuleDescription": "HTTP"},
                {"portRange": "443", "protocolTypeCode": "TCP", "sourceData": "0.0.0.0/0", "regionCode": "KR", "vpcNo": "", "accessControlGroupNo": "acme-shop-dev-acg-web", "acgRuleDescription": "HTTPS"},
            ],
            "outbound": [],
        },
    }


@pytest.fixture
def app():
    """sqlite in-memory로 동작하는 Flask 앱 인스턴스 (라우터 특성 테스트용).

    health_check 라우트/미들웨어/에러 핸들러가 app.py 모듈 레벨 싱글톤에만
    붙어 있어, create_app() 대신 모듈 레벨 app을 사용해야 운영과 동일하다.
    in-memory sqlite는 커넥션마다 별도 DB라 테이블이 사라지므로 StaticPool로 공유.
    """
    from sqlalchemy.pool import StaticPool
    import app as app_module
    from models import db

    application = app_module.app
    application.config.update(
        TESTING=True,
        SQLALCHEMY_DATABASE_URI="sqlite://",
        SQLALCHEMY_ENGINE_OPTIONS={
            "connect_args": {"check_same_thread": False},
            "poolclass": StaticPool,
        },
    )
    with application.app_context():
        db.create_all()
        try:
            yield application
        finally:
            db.session.remove()
            db.drop_all()


@pytest.fixture
def client(app):
    """인증/세션 조작이 가능한 Flask test client."""
    return app.test_client()
