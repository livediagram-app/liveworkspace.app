// @vitest-environment jsdom
import { describeAccountsBridge } from '@liveworkspace/editor-suites/accounts-bridge-suite';
import { render, waitFor } from '@testing-library/react';
import type { DeferredAuthState } from '@liveworkspace/workbench/components/providers/deferred-auth';
import { vi, describe, expect, it } from 'vitest';

// The signed-in session (docs/specs/014-identity/auth-and-guest-access.md "Signing in"), over this editor's bridge.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/accounts-bridge-suite'));
vi.mock('@liveworkspace/auth-client/silent', async () => (await suite()).silentSignInMock());
vi.mock('@/lib/recent-diagrams-snapshot', async () =>
  (await suite()).recentItemsMock('forgetRecentDiagrams'),
);
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());

const { AccountsBridge, namesOf, resetAccountsSessionForTests } = await import('./AccountsBridge');

const { fetchMock, signedIn, mount } = describeAccountsBridge({
  AccountsBridge,
  namesOf,
  resetAccountsSessionForTests,
  hintCookie: 'ld_signed_in',
  alsoForgets: [],
  blankNames: {},
});

describe('AccountsBridge', () => {
  // The boot script sent the first ask as the page started (lib/early-token-ask.ts): the bridge takes its answer rather
  // than asking again, so the page makes one session request and a signed-in warm open waits only for that one.
  it('adopts the ask the boot script sent, once, and asks for itself after that', async () => {
    const holder = window as { __ldiaToken?: Promise<Response> };
    holder.__ldiaToken = Promise.resolve(signedIn('early-1', 30_000)); // inside the margin
    const state = await mount();
    expect(state).toMatchObject({ authLoaded: true, isSignedIn: true, userId: 'user_abc' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(holder.__ldiaToken).toBeUndefined();

    fetchMock.mockResolvedValueOnce(signedIn('access-2'));
    expect(await state.getToken()).toBe('access-2');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks again when the early ask fails, never settling as a guest on it', async () => {
    const failed = Promise.reject(new TypeError('offline'));
    failed.catch(() => {});
    (window as { __ldiaToken?: Promise<Response> }).__ldiaToken = failed;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fetchMock.mockResolvedValueOnce(signedIn('access-1'));
      const onState = vi.fn<(s: DeferredAuthState) => void>();
      render(<AccountsBridge onState={onState} />);
      await vi.advanceTimersByTimeAsync(1_000);
      await waitFor(() =>
        expect(onState).toHaveBeenLastCalledWith(
          expect.objectContaining({ authLoaded: true, isSignedIn: true }),
        ),
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
