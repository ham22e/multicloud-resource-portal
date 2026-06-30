import { useMemo, useSyncExternalStore } from "react";
import {
  ACTIVE_ACCOUNT_EVENT,
  getActiveAccountFromStorage,
  getActiveAccountId,
  type LocalAccountRecord,
} from "./accountStorage";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(ACTIVE_ACCOUNT_EVENT, callback);
  window.addEventListener("storage", callback); // 다른 탭에서의 전환도 동기화(보너스)
  return () => {
    window.removeEventListener(ACTIVE_ACCOUNT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/**
 * 활성 계정 id를 reactive하게 구독한다. 전환 시(accountStorage의 writer가
 * notifyActiveAccountChanged 발생) 구독 컴포넌트가 자동 재렌더된다.
 *
 * ⚠️ useSyncExternalStore의 getSnapshot은 변경이 없으면 동일 참조를 반환해야
 *    무한 렌더 루프가 나지 않는다. getActiveAccountId()는 string|null이라 안전하다.
 *    매번 새 객체를 만드는 getActiveAccountFromStorage()를 스냅샷으로 직접 쓰면 안 된다.
 */
export function useActiveAccountId(): string | null {
  return useSyncExternalStore(subscribe, getActiveAccountId, () => null);
}

/** 활성 계정 레코드를 reactive하게 구독한다. id 변경 시에만 새 객체를 파생한다. */
export function useActiveAccount(): LocalAccountRecord | null {
  const id = useActiveAccountId();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- id가 바뀔 때만 storage를 다시 읽는다.
  return useMemo(() => getActiveAccountFromStorage(), [id]);
}
