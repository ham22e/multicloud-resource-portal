export function getScopedAccountId(accountId?: string | null) {
  return accountId && accountId.trim() ? accountId : "no-account";
}
