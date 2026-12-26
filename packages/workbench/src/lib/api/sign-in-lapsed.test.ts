// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { createApiCore, SessionTokenUnavailableError, type TokenProvider } from './core';
import { saveFailureStatus } from './save-failure';
import { isSignInLapsedError } from './sign-in-lapsed';
import { noteTokenAnswer, noteTokenMissing, resetTokenAnswerForTests } from './token-answer-note';

// liveworkspace/docs/specs/003-accounts/accounts.md "A token the API won't take".

afterEach(() => {
  resetTokenAnswerForTests();
  vi.useRealTimers();
});

const REFUSED = new ApiError('save tab', 400, 'auth_required');

function coreWith(guest: string | null, provider: TokenProvider | null = null) {
  const core = createApiCore({
    readGuestToken: () => (guest ? { token: guest } : null),
    report: {
      apiError: vi.fn(),
      apiWarning: vi.fn(),
      networkError: vi.fn(),
      noSessionToken: vi.fn(),
      markReported: vi.fn(),
    },
    withGrant: async (_base, _input, init) => init,
    noteResponse: vi.fn(),
    sharePasswordCachePrefix: 'app:',
  });
  core.setTokenProvider(provider);
  return core;
}

describe('isSignInLapsedError', () => {
  it('is no token to send, a 401, or a Bearer the api could not verify', async () => {
    await coreWith('guest-jwt').apiHeaders('guest_1');
    expect(isSignInLapsedError(new SessionTokenUnavailableError())).toBe(true);
    expect(isSignInLapsedError(new ApiError('save', 401, null))).toBe(true);
    expect(isSignInLapsedError(REFUSED)).toBe(true);
    expect(isSignInLapsedError(new ApiError('save', 400, 'bad_request'))).toBe(false);
    expect(isSignInLapsedError(new TypeError('Failed to fetch'))).toBe(false);
  });

  it('is not a visitor with no identity to send, nor a link asking for its password again', async () => {
    await coreWith(null).apiHeaders('visitor');
    expect(isSignInLapsedError(REFUSED)).toBe(false);
    expect(isSignInLapsedError(new ApiError('save', 401, 'password_required'))).toBe(false);
    expect(saveFailureStatus(new ApiError('save', 401, 'password_required'))).toBe('error');
  });
});

describe('saveFailureStatus over a refused Bearer', () => {
  it('names the sign-in to a signed-in person, and stays a failed save to a guest', async () => {
    await coreWith('guest-jwt').apiHeaders('guest_1');
    expect(saveFailureStatus(REFUSED)).toBe('error');
    noteTokenAnswer('signed-in');
    expect(saveFailureStatus(REFUSED)).toBe('unauthenticated');
  });
});

describe('a Bearer the api refused', () => {
  it('is asked for afresh before the next request, and not on every one after', async () => {
    vi.useFakeTimers();
    let minted = 0;
    const provider = vi.fn(async (opts?: { skipCache?: boolean }) => {
      if (opts?.skipCache) minted++;
      return `jwt-${minted}`;
    });
    const core = coreWith(null, provider);
    const refuse = () =>
      core
        .expectOk(Response.json({ error: 'auth_required' }, { status: 400 }), 'save')
        .catch(() => null);
    const bearer = async () =>
      ((await core.apiHeaders('user_1')) as Record<string, string>).Authorization;
    expect(await bearer()).toBe('Bearer jwt-0');
    await refuse();
    expect(await bearer()).toBe('Bearer jwt-1');
    expect(await bearer()).toBe('Bearer jwt-1');
    // Refused again (no key to verify any with): not another ask for each request.
    await refuse();
    expect(await bearer()).toBe('Bearer jwt-1');
    vi.advanceTimersByTime(30_000);
    expect(await bearer()).toBe('Bearer jwt-2');
  });
});

describe('a page whose session ended', () => {
  it('asks once by itself as it comes back into view, so its banner goes with nothing to save', async () => {
    const provider = vi.fn(async () => {
      noteTokenAnswer('signed-in');
      return 'jwt';
    });
    coreWith(null, provider);
    noteTokenAnswer('signed-out');
    window.dispatchEvent(new Event('focus'));
    // No request has gone without a token: nothing to put right.
    expect(provider).not.toHaveBeenCalled();
    noteTokenAnswer('signed-out');
    noteTokenMissing(true);
    window.dispatchEvent(new Event('focus'));
    expect(provider).toHaveBeenCalledTimes(1);
  });
});
