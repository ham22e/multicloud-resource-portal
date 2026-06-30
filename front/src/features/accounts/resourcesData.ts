import type { AccountResource } from "./types";

export const ACCOUNT_RESOURCES: AccountResource[] = [
  // DB 기반 데이터 사용으로 정적 샘플 리소스를 제거
  // (필요 시 테스트/목업 데이터는 별도 fixture 경로로 분리)
];

export function getResourcesByAccount(accountId: string) {
  return ACCOUNT_RESOURCES.find((x) => x.accountId === accountId)?.resources ?? [];
}
