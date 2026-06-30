"""
공용 HTTP 클라이언트.

외부 클라우드 API(NCP/KT) 호출용 requests.Session을 프로세스 단위로 공유한다.

- connection keep-alive(pool)로 매 호출 TLS 핸드셰이크 비용을 제거한다.
- 연결 오류 / 5xx / 429 에만 backoff 재시도한다. **생성(POST) API는 재시도 대상이
  아니다** (네트워크 타이밍에 따른 중복 생성 방지). PUT/DELETE 등 idempotent 메서드만
  재시도한다.
- 모든 호출에 timeout을 강제해(아래 DEFAULT_TIMEOUT) 워커가 무한 대기하지 않게 한다.
"""
import os

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from common.logger import logger


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return float(default)


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return int(default)


# (connect, read) 초. env로 조정 가능.
# read 27초는 gunicorn --timeout 120 보다 충분히 작아 워커가 강제 종료되기 전에
# 요청이 정리되도록 한다.
DEFAULT_TIMEOUT = (
    _env_float("HTTP_CONNECT_TIMEOUT", 3.05),
    _env_float("HTTP_READ_TIMEOUT", 27.0),
)

_RETRY_STATUS = frozenset({429, 500, 502, 503, 504})
# 기본 idempotent 메서드만 재시도(POST 제외 → 생성 중복 방지)
_RETRY_METHODS = frozenset({"GET", "HEAD", "OPTIONS", "PUT", "DELETE", "TRACE"})

_POOL_MAXSIZE = _env_int("HTTP_POOL_MAXSIZE", 20)


class _LoggingRetry(Retry):
    """재시도가 발생할 때마다 경고 로그를 남겨, 429/일시 오류를 운영에서 관측 가능하게 한다."""

    def increment(self, method=None, url=None, response=None, error=None, _pool=None, _stacktrace=None):
        try:
            if response is not None:
                status = getattr(response, "status", None)
                if status == 429:
                    logger.warning(f"[HTTP 429] 호출 한도 초과로 재시도: {method or ''} {url or ''}".strip())
                else:
                    logger.warning(f"[HTTP Retry] status={status} 재시도: {method or ''} {url or ''}".strip())
            elif error is not None:
                logger.warning(f"[HTTP Retry] 연결 오류 재시도: {method or ''} {url or ''} ({error})".strip())
        except Exception:
            pass  # 로깅 실패가 재시도 동작을 막지 않도록
        return super().increment(
            method=method, url=url, response=response, error=error,
            _pool=_pool, _stacktrace=_stacktrace,
        )


def _build_retry() -> Retry:
    return _LoggingRetry(
        total=3,
        connect=3,
        read=3,
        backoff_factor=0.5,
        status_forcelist=_RETRY_STATUS,
        allowed_methods=_RETRY_METHODS,
        respect_retry_after_header=True,
        raise_on_status=False,
    )


def build_session(pool_maxsize: int = _POOL_MAXSIZE) -> requests.Session:
    """Retry/connection pool이 설정된 requests.Session을 생성한다."""
    session = requests.Session()
    adapter = HTTPAdapter(
        pool_connections=pool_maxsize,
        pool_maxsize=pool_maxsize,
        max_retries=_build_retry(),
    )
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    return session


# 프로세스 단위 공유 세션 (requests.Session은 thread-safe).
_SESSION = build_session()


def get_session() -> requests.Session:
    """프로세스 공유 세션을 반환한다."""
    return _SESSION
