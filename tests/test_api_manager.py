"""
ncp_service.api_manager.APIManager 특성 테스트.

- 재시도 후에도 429가 지속되면 명확한 throttle 경고를 남기는지 검증(튜닝 신호).
"""
import pytest

from ncp_service import api_manager as mod


class FakeAuth:
    def __init__(self):
        self.url = "https://example.com"
        self.ncp_type = "gov"
        self.access_key = "ak"
        self.secret_key = "sk"
        self.api_key = "apik"
        self.method = None
        self.req_path = None
        self.http_body = None


def test_api_manager_warns_on_persistent_429(monkeypatch):
    warnings = []
    monkeypatch.setattr(mod.logger, "warning", lambda m, *a, **k: warnings.append(m))

    class FakeResp:
        status_code = 429
        text = "throttled"

        def json(self):
            return {}

    class FakeSender:
        def __init__(self, auth):
            pass

        def make_request(self, method):
            return FakeResp()

    monkeypatch.setattr(mod, "APISender", FakeSender)

    # 429는 >= 400 이므로 예외로 전파(기존 동작 보존). 그 전에 경고가 남아야 한다.
    with pytest.raises(Exception):
        mod.APIManager(FakeAuth()).send_request(
            "GET", "/vserver/v2/getServerInstanceList?responseFormatType=json"
        )

    assert any("429" in w for w in warnings)
