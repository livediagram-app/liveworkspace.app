import { describe, expect, it, vi } from 'vitest';
import { createAuth, RENEW_BEFORE_MS, type Held } from './auth';

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const jwt = (claims: object) => `h.${b64(claims)}.s`;

function setup(answers: Array<{ status?: number; body?: unknown }>, start: Held | null = null) {
  let stored = start;
  let clock = 1_000_000;
  const fetch = vi.fn(async () => {
    const next = answers.shift() ?? { body: { kind: 'guest' } };
    return new Response(JSON.stringify(next.body ?? {}), { status: next.status ?? 200 });
  });
  const store = {
    get: vi.fn(async () => stored),
    set: vi.fn(async (h: Held | null) => void (stored = h)),
  };
  const auth = createAuth({
    fetch: fetch as unknown as typeof globalThis.fetch,
    now: () => clock,
    store,
  });
  return { auth, fetch, store, tick: (ms: number) => (clock += ms), stored: () => stored };
}

const account = (exp = 1_000_000 + 15 * 60_000) => ({
  body: {
    kind: 'account',
    token: jwt({ email: 'sam@example.com', teams: [] }),
    sub: 'u1',
    expiresAt: exp,
  },
});

describe('auth', () => {
  it('asks liveworkspace.app with the browser’s cookies and holds the answer', async () => {
    const { auth, fetch, stored } = setup([account()]);
    expect(await auth.session()).toEqual({
      signedIn: true,
      sub: 'u1',
      email: 'sam@example.com',
      teams: [],
    });
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/api\/auth\/workspace-token$/), {
      credentials: 'include',
      cache: 'no-store',
    });
    expect(stored()?.sub).toBe('u1');
    await auth.token();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('treats a guest, or a malformed answer, as signed out', async () => {
    const { auth } = setup([
      { body: { kind: 'guest', token: 'x', sub: 'g' } },
      { body: { kind: 'account' } },
    ]);
    expect(await auth.session()).toEqual({ signedIn: false });
    expect(await auth.session(true)).toEqual({ signedIn: false });
    await expect(auth.require()).rejects.toMatchObject({ code: 'signed_out' });
  });

  it('renews a minute before the token runs out, and shares one request', async () => {
    const { auth, fetch, tick } = setup([account(1_000_000 + 2 * RENEW_BEFORE_MS), account(9e9)]);
    await auth.token();
    tick(RENEW_BEFORE_MS + 1);
    await Promise.all([auth.token(), auth.token()]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('starts from the session store and forgets on sign-out', async () => {
    const held: Held = { token: jwt({}), sub: 'u2', email: null, expiresAt: 9e9 };
    const { auth, fetch, stored } = setup([], held);
    expect(await auth.token()).toBe(held.token);
    expect(fetch).not.toHaveBeenCalled();
    await auth.forget();
    expect(stored()).toBeNull();
    expect(await auth.token()).toBeNull();
  });

  it('fails on a refusal, as refused when it is rate limited', async () => {
    const { auth } = setup([{ status: 429 }, { status: 500 }]);
    await expect(auth.token()).rejects.toMatchObject({ code: 'refused', status: 429 });
    await expect(auth.token()).rejects.toMatchObject({ code: 'failed', status: 500 });
  });

  it('tells listeners when someone signs in or out, not on renewals', async () => {
    const { auth, tick } = setup([
      account(1_000_000 + 2 * RENEW_BEFORE_MS),
      account(9e9),
      { body: { kind: 'guest' } },
    ]);
    const seen: boolean[] = [];
    const off = auth.onChange((s) => seen.push(s));
    await auth.token();
    tick(RENEW_BEFORE_MS + 1);
    await auth.token();
    await auth.token(true);
    expect(seen).toEqual([true, false]);
    off();
  });

  it('defaults the expiry and reads no email from a token it cannot decode', async () => {
    const { auth, stored } = setup([{ body: { kind: 'account', token: 'opaque', sub: 'u3' } }]);
    await auth.token();
    expect(stored()).toMatchObject({ email: null, expiresAt: 1_000_000 + 5 * 60_000 });
  });

  it('keeps the token in chrome.storage.session by default', async () => {
    const auth = createAuth({
      fetch: (async () => new Response(JSON.stringify(account().body))) as unknown as typeof fetch,
    });
    await auth.token();
    expect(chrome.storage.session.set).toHaveBeenCalledWith({
      workspaceToken: expect.objectContaining({ sub: 'u1' }),
    });
    await auth.forget();
    expect(chrome.storage.session.remove).toHaveBeenCalledWith('workspaceToken');
  });
});
