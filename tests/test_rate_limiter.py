"""
common.rate_limiter.TokenBucketLimiter 특성 테스트.

fake clock/sleep을 주입해 결정적으로 검증한다(실제 시간 대기 없음).
"""
import threading

from common.rate_limiter import TokenBucketLimiter


class FakeClock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t

    def advance(self, dt):
        self.t += dt


def _make(rate, burst, clk=None):
    clk = clk or FakeClock()
    sleeps = []
    lim = TokenBucketLimiter(rate, burst, clock=clk, sleep=sleeps.append)
    return lim, sleeps, clk


def test_burst_passes_without_wait():
    lim, sleeps, _ = _make(rate=5, burst=5)
    for _ in range(5):
        lim.acquire("k")
    assert sleeps == []


def test_exceeding_burst_waits():
    lim, sleeps, _ = _make(rate=5, burst=5)
    for _ in range(5):
        lim.acquire("k")  # 버스트 소진
    lim.acquire("k")      # 6번째 → 0.2초 대기
    assert len(sleeps) == 1
    assert abs(sleeps[-1] - 0.2) < 1e-9


def test_back_to_back_waits_grow():
    lim, sleeps, _ = _make(rate=5, burst=1)
    lim.acquire("k")  # 1→0, 대기 없음
    lim.acquire("k")  # 0→-1, 0.2초
    lim.acquire("k")  # -1→-2, 0.4초
    assert [round(s, 6) for s in sleeps] == [0.2, 0.4]


def test_refill_over_time():
    lim, sleeps, clk = _make(rate=10, burst=1)
    lim.acquire("k")  # 1→0
    lim.acquire("k")  # 0→-1, 0.1초 대기
    assert abs(sleeps[-1] - 0.1) < 1e-9
    clk.advance(1.0)  # 완전 충전
    sleeps.clear()
    lim.acquire("k")  # 다시 통과
    assert sleeps == []


def test_keys_are_independent():
    lim, sleeps, _ = _make(rate=1, burst=1)
    lim.acquire("a")
    lim.acquire("b")  # 다른 버킷 → 대기 없음
    assert sleeps == []


def test_rate_zero_disables_limiter():
    lim, sleeps, _ = _make(rate=0, burst=0)
    for _ in range(100):
        lim.acquire("k")
    assert sleeps == []


def test_thread_safe_no_crash():
    lim = TokenBucketLimiter(1000, 1000, sleep=lambda *_: None)
    errors = []

    def worker():
        try:
            for _ in range(200):
                lim.acquire("shared")
        except Exception as e:  # pragma: no cover
            errors.append(e)

    threads = [threading.Thread(target=worker) for _ in range(8)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []
