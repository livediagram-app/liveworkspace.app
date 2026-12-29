import type { ApiToken } from '../types';

// Whether the token list flags a token as not used lately (liveworkspace/docs/specs/003-accounts/accounts.md
// "API tokens", Work Tracker 2034): its last use, or when it was made if it was never used, is this many days ago or
// more. A check to suggest, not a fault: some tokens are used rarely on purpose.
export const UNUSED_TOKEN_DAYS = 14;
const DAY_MS = 86_400_000;

export interface TokenIdle {
  /** Whole days since its last use (or since it was made). */
  days: number;
  /** It has never been used. */
  neverUsed: boolean;
}

/** Null while the token has been used (or was made) within the last 14 days. */
export function tokenIdle(
  token: Pick<ApiToken, 'createdAt' | 'lastUsedAt'>,
  now: number,
): TokenIdle | null {
  const since = token.lastUsedAt ?? token.createdAt;
  const idleMs = now - since;
  if (idleMs < UNUSED_TOKEN_DAYS * DAY_MS) return null;
  return { days: Math.floor(idleMs / DAY_MS), neverUsed: token.lastUsedAt === null };
}

/** The flag in words: how long it has gone unused. */
export function idleWords({ days, neverUsed }: TokenIdle): string {
  return neverUsed ? `Not used in the ${days} days since it was made` : `Not used for ${days} days`;
}
