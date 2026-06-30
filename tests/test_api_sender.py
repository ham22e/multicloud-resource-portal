"""
ncp_service.api_sender.APISender 특성 테스트 (실제 네트워크 미사용).

- 공유 세션을 사용하고 모든 호출에 timeout을 전달하는지 검증
- HMAC-SHA256 v2 서명이 결정적으로 생성되는지 검증
"""
import pytest

from ncp_service import api_sender as sender_mod
from ncp_service.api_sender import APISender
from common.http_client import DEFAULT_TIMEOUT


class _FakeAuth:
    access_key = "test-access-key"
    api_key = "test-api-key"
    secret_key = "test-secret-key"
    url = "https://example.com"
    req_path = "/vserver/v2/getServerInstanceList?responseFormatType=json"
    method = "GET"
    http_body = None


class _FakeResp:
    status_code = 200


class _FakeSession:
    def __init__(self):
        self.calls = []

    def request(self, method, url, headers=None, timeout=None, **kw):
        self.calls.append(
            {"method": method, "url": url, "headers": headers, "timeout": timeout, "kw": kw}
        )
        return _FakeResp()


@pytest.fixture
def fake_session(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(sender_mod, "get_session", lambda: fake)
    # sleep이 호출되면 즉시 드러나도록 기록(무조건 sleep(1) 회귀 방지)
    fake.sleeps = []
    monkeypatch.setattr(sender_mod.time, "sleep", lambda s=0, *_a, **_k: fake.sleeps.append(s))
    # rate limiter 호출 기록(실제 대기는 하지 않음)
    fake.limiter_keys = []
    monkeypatch.setattr(sender_mod, "acquire_ncp", lambda key: fake.limiter_keys.append(key))
    return fake


def test_make_request_uses_shared_session_with_timeout(fake_session):
    resp = APISender(_FakeAuth()).make_request("GET")
    assert isinstance(resp, _FakeResp)
    assert len(fake_session.calls) == 1
    call = fake_session.calls[0]
    assert call["timeout"] == DEFAULT_TIMEOUT
    assert call["method"] == "GET"
    assert call["url"] == "https://example.com/vserver/v2/getServerInstanceList?responseFormatType=json"


def test_make_request_sets_ncp_auth_headers(fake_session):
    APISender(_FakeAuth()).make_request("GET")
    headers = fake_session.calls[0]["headers"]
    assert headers["x-ncp-iam-access-key"] == "test-access-key"
    assert headers["x-ncp-apigw-api-key"] == "test-api-key"
    assert "x-ncp-apigw-signature-v2" in headers
    assert "x-ncp-apigw-timestamp" in headers


def test_rate_limiter_called_with_access_key(fake_session):
    APISender(_FakeAuth()).make_request("GET")
    assert fake_session.limiter_keys == ["test-access-key"]


def test_no_unconditional_sleep(fake_session):
    """무조건 time.sleep(1) 회귀 방지 — make_request는 sleep을 호출하지 않는다."""
    APISender(_FakeAuth()).make_request("GET")
    assert fake_session.sleeps == []


def test_signature_is_deterministic():
    s = APISender(_FakeAuth())
    sig1 = s.make_signature("1700000000000")
    sig2 = s.make_signature("1700000000000")
    assert sig1 == sig2
    assert isinstance(sig1, (bytes, bytearray))
