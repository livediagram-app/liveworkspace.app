// @vitest-environment jsdom
import { describeAccountsBridge } from '@liveworkspace/editor-suites/accounts-bridge-suite';
import { vi, afterEach, describe, expect, it } from 'vitest';

// The signed-in session (docs/specs/014-identity/auth-and-guest-access.md "Signing in"), over this editor's bridge.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/accounts-bridge-suite'));
vi.mock('@liveworkspace/auth-client/silent', async () => (await suite()).silentSignInMock());
vi.mock('@/lib/recent-designs-snapshot', async () =>
  (await suite()).recentItemsMock('forgetRecentDesigns'),
);
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());
const forgetPreviews = vi.hoisted(() => vi.fn());
vi.mock('@/lib/photo-editor/owed-previews-key', () => ({ forgetOwedPreviews: forgetPreviews }));

const { AccountsBridge, namesOf, resetAccountsSessionForTests } = await import('./AccountsBridge');
const { notePictureSettingSaved, ownPicture, resetOwnPicture, tokenPredatesPictureSetting } =
  await import('@/lib/own-picture');
const { announceProfileSaved } = await import('@liveworkspace/settings-ui/profile-events');

const {
  fetchMock,
  mount,
  user: USER,
} = describeAccountsBridge({
  AccountsBridge,
  namesOf,
  resetAccountsSessionForTests,
  hintCookie: 'ldes_signed_in',
  alsoForgets: [forgetPreviews],
  blankNames: {},
});

describe('AccountsBridge and Show My Google Picture', () => {
  const PICTURE = 'https://lh3.googleusercontent.com/a/me';
  const session = (token: string, tokenAgeMs: number, pictureHidden: boolean) =>
    new Response(
      JSON.stringify({
        signedIn: true,
        accessToken: token,
        expiresAt: Date.now() + 3_600_000,
        tokenAgeMs,
        user: { ...USER, picture: PICTURE, pictureHidden },
      }),
      { status: 200 },
    );
  afterEach(() => {
    localStorage.clear();
    resetOwnPicture();
  });

  // docs/specs/014-identity/profile-and-email-notifications.md "Avatars": another tab hid the picture 5 s ago, and
  // this tab's refresh replays a response minted 20 s ago, before the save.
  it('refreshes again when the token predates the last save, so a hidden picture stays hidden', async () => {
    notePictureSettingSaved(Date.now() - 5_000);
    fetchMock
      .mockResolvedValueOnce(session('replayed', 20_000, false))
      .mockResolvedValueOnce(session('fresh', 0, true));
    const state = await mount();
    expect(await state.getToken()).toBe('fresh');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(ownPicture().shown).toBe(false);
  });

  it('asks once when the token is newer than the save', async () => {
    notePictureSettingSaved(Date.now() - 30_000);
    fetchMock.mockResolvedValueOnce(session('fresh', 1_000, true));
    const state = await mount();
    expect(await state.getToken()).toBe('fresh');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('notes a Show My Google Picture save made anywhere on the page', async () => {
    fetchMock.mockResolvedValueOnce(session('fresh', 0, true));
    await mount();
    announceProfileSaved({
      patch: { showPicture: false },
      name: null,
      color: null,
      showPicture: false,
    });
    expect(tokenPredatesPictureSetting(5_000)).toBe(true);
  });
});
