"""
NCP N+1 조회를 병렬화하기 위한 공용 헬퍼.

기존 ``ncp_service/acg.py``의 ThreadPool 패턴(``@copy_current_request_context`` +
``copy.deepcopy(auth_info)``)을 한 곳으로 추출했다. 인스턴스/리소스마다 추가 API를
직렬 호출하던 루프를 이 헬퍼로 감싸 동시 호출로 전환한다.

무회귀 보장:
- 결과는 **입력 순서대로** 복원한다(병렬 실행이 호출부 동작을 바꾸지 않도록).
- 항목별 예외는 격리한다(기존의 "인스턴스별 try/except 후 계속 진행" 동작 보존).
- ``auth_info``는 항목마다 ``deepcopy``하여 전달한다. ``APIManager.send_request``가
  ``auth_info``를 mutate하므로, 스레드 간 공유 시 race가 발생하기 때문이다.

동시성은 ``api_sender``의 rate limiter가 access_key 토큰을 공유하므로 자연히
throttle된다(병렬도와 무관하게 설정된 rps로 수렴).
"""
import concurrent.futures
import copy

from flask import copy_current_request_context, has_request_context

from common.logger import logger


def run_parallel(auth_info, items, worker_fn, *, max_workers=4, on_error=None):
    """``items``의 각 원소를 ``worker_fn(auth_copy, item)``으로 병렬 처리한다.

    Args:
        auth_info: NCP 인증 정보. 항목마다 deepcopy되어 worker로 전달된다.
        items: 처리할 항목들(iterable).
        worker_fn: ``(auth_copy, item) -> result`` 콜러블.
        max_workers: 최대 동시 실행 수.
        on_error: ``(item, exc) -> fallback`` 콜백. 미지정 시 실패 항목은 None.

    Returns:
        입력 순서가 보존된 결과 리스트.
    """
    items = list(items)
    if not items:
        return []

    results = [None] * len(items)
    use_ctx = has_request_context()
    workers = max(1, min(max_workers, len(items)))

    def _build_task(item):
        # 메인 스레드에서 사본을 만들어 전달(스레드 간 공유 mutate 방지)
        auth_copy = copy.deepcopy(auth_info)

        def _task():
            return worker_fn(auth_copy, item)

        # 요청 컨텍스트가 있을 때만 래핑(테스트/배치 등 컨텍스트 밖에서도 동작)
        return copy_current_request_context(_task) if use_ctx else _task

    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as executor:
        future_to_idx = {
            executor.submit(_build_task(item)): (idx, item)
            for idx, item in enumerate(items)
        }
        for future in concurrent.futures.as_completed(future_to_idx):
            idx, item = future_to_idx[future]
            try:
                results[idx] = future.result()
            except Exception as exc:
                logger.warning(f"[parallel] 항목 처리 실패(idx={idx}): {exc}")
                results[idx] = on_error(item, exc) if on_error else None

    return results
