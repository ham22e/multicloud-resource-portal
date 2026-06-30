"""
common.http_client 특성 테스트 (실제 네트워크 미사용).

- build_session()이 timeout/Retry/connection pool을 올바르게 구성하는지 검증
- 생성(POST) API가 자동 재시도 대상에서 제외되는지(중복 생성 방지) 검증
"""
import requests

from common import http_client


def test_default_timeout_is_connect_read_tuple():
    t = http_client.DEFAULT_TIMEOUT
    assert isinstance(t, tuple) and len(t) == 2
    assert all(isinstance(x, (int, float)) for x in t)
    assert t[0] > 0 and t[1] > 0


def test_env_float_falls_back_on_bad_value(monkeypatch):
    monkeypatch.setenv("X_TEST_TIMEOUT", "not-a-number")
    assert http_client._env_float("X_TEST_TIMEOUT", 9.0) == 9.0
    monkeypatch.setenv("X_TEST_TIMEOUT", "1.5")
    assert http_client._env_float("X_TEST_TIMEOUT", 9.0) == 1.5


def test_build_session_returns_session_with_adapters():
    s = http_client.build_session()
    try:
        assert isinstance(s, requests.Session)
        assert s.get_adapter("https://example.com") is not None
        assert s.get_adapter("http://example.com") is not None
    finally:
        s.close()


def test_retry_config_backoff_and_status_forcelist():
    s = http_client.build_session()
    try:
        retry = s.get_adapter("https://x").max_retries
        assert retry.total == 3
        assert retry.backoff_factor == 0.5
        assert 429 in retry.status_forcelist
        assert 503 in retry.status_forcelist
        assert retry.respect_retry_after_header is True
    finally:
        s.close()


def test_post_is_not_retried_get_is():
    """생성(POST)은 재시도 안 함, 조회(GET)는 재시도 함."""
    s = http_client.build_session()
    try:
        allowed = s.get_adapter("https://x").max_retries.allowed_methods
        assert "GET" in allowed
        assert "POST" not in allowed
    finally:
        s.close()


def test_shared_session_is_singleton():
    assert http_client.get_session() is http_client.get_session()
    assert isinstance(http_client.get_session(), requests.Session)


def test_adapter_uses_logging_retry():
    s = http_client.build_session()
    try:
        retry = s.get_adapter("https://x").max_retries
        assert isinstance(retry, http_client._LoggingRetry)
    finally:
        s.close()


def test_logging_retry_warns_on_429(monkeypatch):
    warnings = []
    monkeypatch.setattr(http_client.logger, "warning", lambda m, *a, **k: warnings.append(m))
    # 부모 increment를 무력화해 로깅 분기만 검증
    monkeypatch.setattr(http_client.Retry, "increment", lambda self, **kw: "sentinel")

    class FakeResp:
        status = 429

        def get_redirect_location(self):
            return False

    r = http_client._LoggingRetry(total=3)
    out = r.increment(method="GET", url="/x", response=FakeResp())
    assert out == "sentinel"
    assert any("429" in w for w in warnings)
