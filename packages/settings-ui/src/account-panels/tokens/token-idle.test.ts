import { describe, expect, it } from 'vitest';
import { idleWords, tokenIdle, UNUSED_TOKEN_DAYS } from './token-idle';

// The token list's 14-day rule (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens", Work Tracker 2034).
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
const MADE = NOW - 90 * DAY;

describe('tokenIdle', () => {
  it('flags at 14 days and not at 13', () => {
    expect(UNUSED_TOKEN_DAYS).toBe(14);
    expect(tokenIdle({ createdAt: MADE, lastUsedAt: NOW - 13 * DAY }, NOW)).toBeNull();
    expect(tokenIdle({ createdAt: MADE, lastUsedAt: NOW - 14 * DAY + 1 }, NOW)).toBeNull();
    expect(tokenIdle({ createdAt: MADE, lastUsedAt: NOW - 14 * DAY }, NOW)).toEqual({
      days: 14,
      neverUsed: false,
    });
  });

  it('counts a token never used from when it was made', () => {
    expect(tokenIdle({ createdAt: NOW - 13 * DAY, lastUsedAt: null }, NOW)).toBeNull();
    expect(tokenIdle({ createdAt: NOW - 20 * DAY - 5, lastUsedAt: null }, NOW)).toEqual({
      days: 20,
      neverUsed: true,
    });
  });

  it('never flags a token just made', () => {
    expect(tokenIdle({ createdAt: NOW, lastUsedAt: null }, NOW)).toBeNull();
  });

  it('clears the flag once the token is used again', () => {
    const stale = { createdAt: MADE, lastUsedAt: NOW - 30 * DAY };
    expect(tokenIdle(stale, NOW)).not.toBeNull();
    expect(tokenIdle({ ...stale, lastUsedAt: NOW - 60_000 }, NOW)).toBeNull();
  });

  it('says how long in words', () => {
    expect(idleWords({ days: 20, neverUsed: false })).toBe('Not used for 20 days');
    expect(idleWords({ days: 20, neverUsed: true })).toBe(
      'Not used in the 20 days since it was made',
    );
  });
});
