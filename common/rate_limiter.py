"""
access_key별 token-bucket rate limiter.

NCP API rate limit을 준수하기 위해, 기존 api_sender의 무조건 ``time.sleep(1)``을
대체한다. 호출이 한도 근처일 때만 대기하므로 단일/소량 호출은 즉시 통과한다.

설계 노트:
- ``threading.Lock`` 안에서 토큰만 계산하고, 실제 sleep은 락 밖에서 수행한다.
- 토큰을 음수까지 허용해 동시 대기자를 순서대로 직렬화한다(음수 = 예약 대기열 깊이).
- limiter는 프로세스(=gunicorn 워커) 단위로 분리된다. 클러스터 전체 한도가 G면
  워커당 rate = G / 워커수 로 설정해야 한다(env ``NCP_API_RATE_PER_SEC``).
- **진짜 안전망은 common.http_client의 429 backoff-retry다.** 이 limiter는 429
  발생 빈도를 낮추는 선제적 throttle 역할이다.
"""
import os
import threading
import time

from common.logger import logger


class TokenBucketLimiter:
    def __init__(self, rate_per_sec, burst=None, *, clock=time.monotonic, sleep=time.sleep):
        self.rate = float(rate_per_sec)
        cap = burst if burst is not None else max(1.0, rate_per_sec)
        self.capacity = float(cap)
        self._clock = clock
        self._sleep = sleep
        self._lock = threading.Lock()
        # key -> [available_tokens, last_ts]
        self._buckets = {}

    def acquire(self, key, tokens=1.0):
        """``key`` 버킷에서 토큰을 확보한다. 부족하면 충전될 때까지 대기한다."""
        if self.rate <= 0:
            return  # 비활성화

        with self._lock:
            now = self._clock()
            state = self._buckets.get(key)
            if state is None:
                state = [self.capacity, now]
                self._buckets[key] = state

            avail, last = state
            # 경과 시간만큼 토큰 충전(상한 capacity)
            avail = min(self.capacity, avail + (now - last) * self.rate)
            # 토큰 소비(음수 허용 → 대기 예약)
            avail -= tokens
            state[0] = avail
            state[1] = now

            wait = 0.0 if avail >= 0 else (-avail) / self.rate

        if wait > 0:
            self._sleep(wait)


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return float(default)


# 워커당 초당 요청 수. 기존 sleep(1)=1rps 대비 기본 5배. 클러스터 한도/워커수로 조정.
_RATE = _env_float("NCP_API_RATE_PER_SEC", 5.0)
_BURST = _env_float("NCP_API_RATE_BURST", max(1.0, _RATE))

_NCP_LIMITER = TokenBucketLimiter(_RATE, _BURST)

# 워커 시작 시 설정값을 1회 로그로 남겨 튜닝을 돕는다(워커별 분리 한도임을 명시).
logger.info(
    f"[RateLimit] NCP_API_RATE_PER_SEC={_RATE}/worker, NCP_API_RATE_BURST={_BURST} "
    f"(클러스터 한도 ≈ rate×워커수 / 429는 자동 backoff 재시도)"
)


def acquire_ncp(access_key) -> None:
    """NCP API 호출 직전에 access_key별 토큰을 확보한다."""
    _NCP_LIMITER.acquire(access_key or "__noauth__")
