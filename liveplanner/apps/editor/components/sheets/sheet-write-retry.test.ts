import { describe, expect, it } from 'vitest';
import { ApiError, SessionTokenUnavailableError } from '@/lib/api/core';
import {
  SHEET_WRITE_RETRY_MAX_MS,
  isTransientWriteError,
  sheetWriteRetryMs,
} from './sheet-write-retry';

describe('sheet write retries', () => {
  it('sends again after no answer, a timeout, a rate limit or a server error', () => {
    expect(isTransientWriteError(new TypeError('Failed to fetch'))).toBe(true);
    for (const status of [0, 408, 429, 500, 503])
      expect(isTransientWriteError(new ApiError('sheet write', status, null))).toBe(true);
  });

  it('sends again once a lapsed sign-in may be back', () => {
    expect(isTransientWriteError(new SessionTokenUnavailableError())).toBe(true);
    expect(isTransientWriteError(new ApiError('sheet write', 401, null))).toBe(true);
  });

  // The server answers it when several people write one sheet at once: taken for a refusal, it dropped the change.
  it('sends again when the sheet was busy with someone else’s writes', () => {
    expect(isTransientWriteError(new ApiError('sheet write', 409, 'sheet_busy'))).toBe(true);
  });

  it('never sends a refused write again', () => {
    for (const status of [400, 403, 404, 409, 413])
      expect(isTransientWriteError(new ApiError('sheet write', status, 'x'))).toBe(false);
  });

  it('doubles the wait up to its ceiling', () => {
    expect([0, 1, 2].map(sheetWriteRetryMs)).toEqual([500, 1000, 2000]);
    expect(sheetWriteRetryMs(10)).toBe(SHEET_WRITE_RETRY_MAX_MS);
    expect(sheetWriteRetryMs(10_000)).toBe(SHEET_WRITE_RETRY_MAX_MS);
  });
});
