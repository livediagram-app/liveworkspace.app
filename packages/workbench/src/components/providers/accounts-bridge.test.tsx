// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announceProfileSaved } from '@liveworkspace/settings-ui/profile-events';

const retrySilentSignIn = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/auth-client/silent', () => ({ retrySilentSignIn }));
import { resetPageAccountForTests } from '../../lib/api/page-account';
import { ownPicture, resetOwnPictureForTests } from '../../lib/own-picture';
import { createAccountsBridge } from './accounts-bridge';
import type { DeferredAuthState } from './deferred-auth';

const KEY = 'app:picture-saved-at';
const HOUR = 3_600_000;
const fetchMock = vi.fn<typeof fetch>();
const forgetAccount = vi.fn(async () => {});

const session = (accessToken: string, over: object = {}, user: object = {}) =>
  Response.json({
    signedIn: true,
    accessToken,
    expiresAt: Date.now() + HOUR,
    user: { id: 'user_abc', email: 'ada@example.com', name: 'Ada Lovelace', ...user },
    ...over,
  });
const signedOut = () => Response.json({ signedIn: false }, { status: 401 });

async function mount(hint = true): Promise<DeferredAuthState> {
  const Bridge = createAccountsBridge({
    readSignedInHint: () => hint,
    pictureSavedAtKey: KEY,
    forgetAccount,
  });
  const onState = vi.fn<(s: DeferredAuthState) => void>();
  render(<Bridge onState={onState} />);
  await waitFor(() => expect(onState).toHaveBeenCalled());
  return onState.mock.lastCall![0];
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.clearAllMocks();
  fetchMock.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetPageAccountForTests();
  resetOwnPictureForTests();
});

describe('the session an editor asks its api for', () => {
  it('asks nothing without the hint', async () => {
    expect(await mount(false)).toMatchObject({ authLoaded: true, isSignedIn: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(forgetAccount).not.toHaveBeenCalled();
  });
  it('says who is signed in and holds the token until it nears its end', async () => {
    fetchMock.mockResolvedValueOnce(session('one', { expiresAt: Date.now() + HOUR }));
    const state = await mount();
    expect(state).toMatchObject({ isSignedIn: true, userId: 'user_abc' });
    expect(await state.getToken()).toBe('one');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValueOnce(session('two'));
    expect(await state.getToken({ skipCache: true })).toBe('two');
  });
  it('forgets the account’s work before it looks for a session again', async () => {
    fetchMock.mockResolvedValue(signedOut());
    expect(await mount()).toMatchObject({ authLoaded: true, isSignedIn: false });
    expect(forgetAccount.mock.invocationCallOrder[0]).toBeLessThan(
      retrySilentSignIn.mock.invocationCallOrder[0]!,
    );
  });
});

describe('Show My Google Picture', () => {
  const PICTURE = 'https://lh3.googleusercontent.com/a/me';
  it('asks again when the token is older than the last save', async () => {
    localStorage.setItem(KEY, String(Date.now() - 5_000));
    fetchMock
      .mockResolvedValueOnce(session('old', { tokenAgeMs: 20_000 }, { picture: PICTURE }))
      .mockResolvedValueOnce(
        session('new', { tokenAgeMs: 0 }, { picture: PICTURE, pictureHidden: true }),
      );
    expect(await (await mount()).getToken()).toBe('new');
    expect(ownPicture()).toEqual({ picture: PICTURE, hidden: true });
  });
  it('notes a save made anywhere on the page', async () => {
    fetchMock.mockResolvedValueOnce(session('one'));
    await mount();
    announceProfileSaved({
      patch: { showPicture: false },
      name: null,
      color: null,
      showPicture: false,
    });
    expect(Number(localStorage.getItem(KEY))).toBeGreaterThan(0);
  });
});
