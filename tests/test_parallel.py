"""
ncp_service.parallel.run_parallel 특성 테스트.

검증 포인트(무회귀 핵심):
- 결과가 입력 순서대로 복원된다
- 항목별 예외가 격리된다(전체 실패로 번지지 않음)
- auth_info는 항목마다 별도 사본이 전달된다(원본 mutate race 방지)
- Flask 요청 컨텍스트 없이도 동작한다
"""
from ncp_service.parallel import run_parallel


class DummyAuth:
    def __init__(self):
        self.val = "orig"


def test_preserves_input_order():
    auth = DummyAuth()
    items = [1, 2, 3, 4, 5]
    out = run_parallel(auth, items, lambda a, x: x * 10, max_workers=4)
    assert out == [10, 20, 30, 40, 50]


def test_empty_items_returns_empty():
    assert run_parallel(DummyAuth(), [], lambda a, x: x) == []


def test_per_item_exception_isolated_to_none():
    def worker(a, x):
        if x == 3:
            raise ValueError("boom")
        return x

    out = run_parallel(DummyAuth(), [1, 2, 3, 4], worker, max_workers=4)
    assert out == [1, 2, None, 4]


def test_on_error_callback_used():
    def worker(a, x):
        if x % 2 == 0:
            raise RuntimeError("even")
        return x

    out = run_parallel(
        DummyAuth(), [1, 2, 3, 4], worker,
        on_error=lambda item, exc: {"error": str(exc), "item": item},
    )
    assert out[0] == 1
    assert out[1] == {"error": "even", "item": 2}
    assert out[2] == 3
    assert out[3] == {"error": "even", "item": 4}


def test_auth_info_is_deep_copied_per_item():
    auth = DummyAuth()
    seen_ids = []

    def worker(a, x):
        seen_ids.append(id(a))
        a.val = f"mutated-{x}"  # 사본을 변형해도 원본/타 항목에 영향 없어야
        return a.val

    out = run_parallel(auth, [1, 2, 3], worker, max_workers=3)
    assert sorted(out) == ["mutated-1", "mutated-2", "mutated-3"]
    # 원본은 변형되지 않음
    assert auth.val == "orig"
    # 각 항목은 서로 다른 사본을 받음
    assert len(set(seen_ids)) == 3


def test_runs_without_flask_request_context():
    # 앱 컨텍스트 fixture 없이 호출 — has_request_context() False 경로
    out = run_parallel(DummyAuth(), ["a", "b"], lambda a, x: x.upper())
    assert out == ["A", "B"]


def test_runs_inside_and_nested_request_context(app):
    """요청 컨텍스트 안(copy_current_request_context 경로)과 중첩 호출(acg.py 패턴)에서도 동작."""
    with app.test_request_context("/"):
        out = run_parallel(DummyAuth(), [1, 2, 3], lambda a, x: x + 1)
        assert out == [2, 3, 4]

        # 워커 안에서 다시 run_parallel 호출 (acg.py가 get_mysql 등을 부르는 중첩 시나리오)
        def nested(a, x):
            inner = run_parallel(a, [x, x], lambda a2, y: y * 2)
            return sum(inner)

        out2 = run_parallel(DummyAuth(), [1, 2], nested)
        assert out2 == [4, 8]
