// @vitest-environment jsdom
// Linking Google on liveworkspace.app (accounts.md "Sign-in Methods", onboarding.md "Connect"; Work Tracker 1776):
// every link names where a refusal comes back, so Google's `email_does_not_match` (or any other) lands back on the
// page it started from, never on Better Auth's error page.
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => [] as { path: string; body: unknown }[]);
const answer = vi.hoisted(() => ({ ok: true, data: { url: 'https://accounts.google.com/o/x' } }));
vi.mock('./accounts', () => ({
  call: vi.fn(async (path: string, body?: unknown) => {
    calls.push({ path, body });
    return answer;
  }),
}));

const { accountSecurity, connectGoogleToWelcome, linkGoogle, settingsLinkReturn, withoutRefusal } =
  await import('./account-security');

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
      settingsLinkReturn('https://lw.test/explorer/recent?section=cloud-sync&error=old&x=1'),
    ).toBe('/explorer/recent?x=1&settings=profile');
    expect(settingsLinkReturn('https://lw.test/pricing')).toBe('/explorer?settings=profile');
  });
});

describe('linkGoogle', () => {
  it('names the same page for a link and a refusal, and leaves for Google', async () => {
    const assign = stubLocation('https://lw.test/welcome?step=connect');
    expect(await linkGoogle('/welcome?step=connect')).toBe(true);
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
    expect(await linkGoogle('/welcome')).toBe(false);
    answer.ok = true;
    answer.data = {} as never;
    expect(await linkGoogle('/welcome')).toBe(false);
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
