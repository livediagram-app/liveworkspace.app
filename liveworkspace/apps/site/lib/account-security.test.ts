// @vitest-environment jsdom
// Linking Google or GitHub on liveworkspace.app (accounts.md "Sign-in Methods", onboarding.md "Connect"; Work Tracker
// 1776, 2046): every link names where a refusal comes back, so `email_does_not_match` (or any other) lands back on
// the page it started from, never on Better Auth's error page.
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => [] as { path: string; body: unknown }[]);
const answer = vi.hoisted(() => ({ ok: true, data: { url: 'https://accounts.google.com/o/x' } }));
vi.mock('./accounts', () => ({
  call: vi.fn(async (path: string, body?: unknown) => {
    calls.push({ path, body });
    return answer;
  }),
}));

const {
  accountSecurity,
  connectGoogleToWelcome,
  linkSignInMethod,
  settingsLinkReturn,
  withoutRefusal,
} = await import('./account-security');

function stubLocation(href: string) {
  const assign = vi.fn();
  const url = new URL(href);
  vi.spyOn(window, 'location', 'get').mockReturnValue({
    href: url.href,
    origin: url.origin,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    assign,
  } as unknown as Location);
  return assign;
}

afterEach(() => {
  calls.length = 0;
  answer.ok = true;
  answer.data = { url: 'https://accounts.google.com/o/x' };
  vi.restoreAllMocks();
});

describe('where a link comes back to', () => {
  it('takes an earlier refusal off the welcome’s own address', () => {
    expect(
      withoutRefusal('https://lw.test/welcome?step=connect&error=email_does_not_match#x'),
    ).toBe('/welcome?step=connect#x');
  });

  it('is the Explorer with Settings open on the Profile, from the Explorer or any other page', () => {
    expect(
      settingsLinkReturn('https://lw.test/explorer/recent?section=your-devices&error=old&x=1'),
    ).toBe('/explorer/recent?x=1&settings=profile');
    expect(settingsLinkReturn('https://lw.test/pricing')).toBe('/explorer?settings=profile');
  });

  it('names GitHub on its way back, and never carries a method over from an earlier trip', () => {
    expect(settingsLinkReturn('https://lw.test/explorer?method=github&error=x', 'github')).toBe(
      '/explorer?settings=profile&method=github',
    );
    expect(settingsLinkReturn('https://lw.test/explorer?method=github')).toBe(
      '/explorer?settings=profile',
    );
  });
});

describe('linkSignInMethod', () => {
  it('names the same page for a link and a refusal, and leaves for Google', async () => {
    const assign = stubLocation('https://lw.test/welcome?step=connect');
    expect(await linkSignInMethod('/welcome?step=connect')).toBe(true);
    expect(calls).toEqual([
      {
        path: '/link-social',
        body: {
          provider: 'google',
          callbackURL: '/welcome?step=connect',
          errorCallbackURL: '/welcome?step=connect',
        },
      },
    ]);
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/x');
  });

  it('answers false, going nowhere, when the link can’t start', async () => {
    const assign = stubLocation('https://lw.test/welcome');
    answer.ok = false;
    expect(await linkSignInMethod('/welcome')).toBe(false);
    answer.ok = true;
    answer.data = {} as never;
    expect(await linkSignInMethod('/welcome')).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('comes back to the welcome’s Connect step from the welcome, and to Settings from Settings', async () => {
    stubLocation('https://lw.test/welcome?step=connect&error=email_does_not_match');
    await connectGoogleToWelcome();
    stubLocation('https://lw.test/explorer?settings=profile&error=access_denied');
    await accountSecurity.connectGoogle();
    expect(calls.map((c) => (c.body as { errorCallbackURL: string }).errorCallbackURL)).toEqual([
      '/welcome?step=connect',
      '/explorer?settings=profile',
    ]);
  });
});

describe('GitHub in Settings on liveworkspace.app', () => {
  it('links GitHub through /link-social, back to Settings naming GitHub', async () => {
    const assign = stubLocation('https://lw.test/explorer/recent?settings=profile');
    answer.data = { url: 'https://github.com/login/oauth/authorize?x=1' };
    expect(await accountSecurity.connectGitHub()).toBe(true);
    expect(calls).toEqual([
      {
        path: '/link-social',
        body: {
          provider: 'github',
          callbackURL: '/explorer/recent?settings=profile&method=github',
          errorCallbackURL: '/explorer/recent?settings=profile&method=github',
        },
      },
    ]);
    expect(assign).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?x=1');
  });

  it('reads each provider as connected, available or off', async () => {
    const { call } = await import('./accounts');
    const answers = (accounts: unknown, options: unknown) =>
      vi
        .mocked(call)
        .mockImplementation(async (path: string) =>
          path === '/list-accounts'
            ? { ok: true, status: 200, data: accounts as never }
            : { ok: true, status: 200, data: options as never },
        );
    answers([{ providerId: 'github' }], { google: true, github: false });
    expect(await accountSecurity.signInMethods()).toEqual({
      google: 'available',
      github: 'connected',
    });
    answers([], { google: false, github: true });
    expect(await accountSecurity.signInMethods()).toEqual({ google: 'off', github: 'available' });
    answers([{ provider: 'google' }], {});
    expect(await accountSecurity.signInMethods()).toEqual({ google: 'connected', github: 'off' });
  });
});
