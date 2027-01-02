// The client a page holds (subscription.md "The subscription Worker"): public prices, signed-in reads that ask
// nothing when nobody is signed in, and the way into checkout, the portal and the mock provider's pages.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSubscriptionBrowserClient, SubscriptionRequestError } from './browser';
import { FILE_MAX_BYTES } from './image-sizes';
import { TIER_LIMITS } from './tiers';

type Seen = { url: string; init: RequestInit };

function setup(
  answer: (url: string) => Response,
  options: { token?: string | null; origin?: string } = {},
) {
  const seen: Seen[] = [];
  const client = createSubscriptionBrowserClient({
    origin: options.origin,
    getToken: async () => (options.token === undefined ? 'token-1' : options.token),
    fetch: (async (url: string, init: RequestInit = {}) => {
      seen.push({ url, init });
      return answer(url);
    }) as typeof fetch,
  });
  return { client, seen };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a page', () => {
  it('reads the prices without a token, on its own origin when none is given', async () => {
    const prices = { prices: { currency: 'GBP', pro: 8, team: 6 } };
    const { client, seen } = setup(() => Response.json(prices));
    expect(await client.prices()).toEqual(prices);
    expect(seen).toEqual([
      { url: '/api/subscription/prices', init: { method: 'GET', headers: {}, body: undefined } },
    ]);
  });

  it("reads its own subscription and an owner with the account's token, across origins", async () => {
    const { client, seen } = setup(() => Response.json({ ok: true }), {
      origin: 'http://localhost:3000//',
    });
    await client.me();
    await client.ownerView('t:team_1');
    expect(seen.map((call) => call.url)).toEqual([
      'http://localhost:3000/api/subscription/me',
      'http://localhost:3000/api/subscription/owner?scope=t%3Ateam_1',
    ]);
    expect(seen[0]!.init.headers).toEqual({ Authorization: 'Bearer token-1' });
  });

  it('stays linear on an origin with a long run of slashes that is not at its end', async () => {
    // No timer: vitest's test timeout is the budget. `/\/+$/` takes minutes at this length, the scan a millisecond.
    const worst = `${'/'.repeat(200_000)}x`;
    const { client, seen } = setup(() => Response.json({ ok: true }), { origin: `${worst}//` });
    await client.me();
    expect(seen[0]!.url).toBe(`${worst}/api/subscription/me`);
  });

  it('fills in Largest File where a service deployed before it sent none, and keeps what one sent', async () => {
    const { fileMaxBytes: _, ...before } = TIER_LIMITS.free;
    const mine = { owner: 'p:user_ada', limits: before };
    const garden = { owner: 't:team_1', limits: { ...TIER_LIMITS.pro, fileMaxBytes: 7 } };
    const { client } = setup((url) =>
      Response.json(
        url.includes('/me')
          ? { personal: mine, teams: [garden] }
          : url.includes('/team')
            ? { team: mine }
            : url.includes('team_2')
              ? { owner: 't:team_2', limits: null }
              : mine,
      ),
    );
    const me = await client.me();
    expect(me?.personal.limits).toEqual(TIER_LIMITS.free);
    expect(me?.teams[0]?.limits.fileMaxBytes).toBe(7);
    expect((await client.ownerView('p:user_ada'))?.limits?.fileMaxBytes).toBe(FILE_MAX_BYTES);
    expect((await client.ownerView('t:team_2'))?.limits).toBeNull();
    expect((await client.team('team_1'))?.limits.fileMaxBytes).toBe(FILE_MAX_BYTES);
  });

  it('asks nothing when nobody is signed in: reads are null, writes are refused', async () => {
    const { client, seen } = setup(() => Response.json({}), { token: null });
    expect(await client.me()).toBeNull();
    expect(await client.ownerView('p:user_ada')).toBeNull();
    await expect(client.checkout('p:user_ada', 'https://x/')).rejects.toMatchObject({
      name: 'SubscriptionRequestError',
      status: 401,
      code: 'unauthorised',
    });
    await expect(client.portal('p:user_ada', 'https://x/')).rejects.toBeInstanceOf(
      SubscriptionRequestError,
    );
    expect(seen).toEqual([]);
  });

  it('starts a checkout and opens the portal with the owner and where to come back to', async () => {
    const { client, seen } = setup(() => Response.json({ url: 'https://pay.test/' }));
    expect(await client.checkout('p:user_ada', 'https://www.liveplanner.app/plan')).toEqual({
      url: 'https://pay.test/',
    });
    await client.portal('t:team_1', 'https://www.liveworkspace.app/settings');
    expect(seen.map((call) => [call.url, call.init.method, call.init.body])).toEqual([
      [
        '/api/subscription/checkout',
        'POST',
        '{"owner":"p:user_ada","returnTo":"https://www.liveplanner.app/plan"}',
      ],
      [
        '/api/subscription/portal',
        'POST',
        '{"owner":"t:team_1","returnTo":"https://www.liveworkspace.app/settings"}',
      ],
    ]);
    expect(seen[0]!.init.headers).toEqual({
      Authorization: 'Bearer token-1',
      'Content-Type': 'application/json',
    });
  });

  it('cancels what somebody else’s card pays for, as another admin', async () => {
    const { client, seen } = setup(() => Response.json({ ok: true }));
    expect(await client.cancel('t:team_1')).toBeUndefined();
    expect(seen.map((call) => [call.url, call.init.method, call.init.body])).toEqual([
      ['/api/subscription/cancel', 'POST', '{"owner":"t:team_1"}'],
    ]);
  });

  it('asks a team for Pro and dismisses the word that a tier ended, as the signed-in person', async () => {
    const { client, seen } = setup(() => Response.json({ sent: true, askedAt: 5 }));
    expect(await client.askTeam('t:team_1', 'aiCreditsPerMonth', 'Please')).toEqual({
      sent: true,
      askedAt: 5,
    });
    await client.askTeam('t:team_1');
    expect(await client.dismissEnded('p:user_ada')).toBeUndefined();
    expect(seen.map((call) => [call.url, call.init.method, call.init.body])).toEqual([
      [
        '/api/subscription/team-request',
        'POST',
        '{"owner":"t:team_1","limit":"aiCreditsPerMonth","note":"Please"}',
      ],
      ['/api/subscription/team-request', 'POST', '{"owner":"t:team_1","limit":null,"note":null}'],
      ['/api/subscription/ended/dismiss', 'POST', '{"owner":"p:user_ada"}'],
    ]);
    expect(seen[0]!.init.headers).toMatchObject({ Authorization: 'Bearer token-1' });
  });

  it("reads a team's plan and an organisation's billing, and changes its coverage and merges, as the signed-in person", async () => {
    const { client, seen } = setup(() =>
      Response.json({ team: { id: 't1' }, ok: true, moves: false }),
    );
    expect(await client.team('t/1')).toEqual({ id: 't1' });
    await client.organisation('o/1');
    await client.organisationCoverage('o1', { all: true });
    await client.organisationCoverage('o1', { team: 't1', on: false });
    await client.organisationMerge('o1', 'o2');
    await client.organisationMerge('o1', 'o2', true);
    expect(seen.map((call) => [call.url, call.init.method, call.init.body])).toEqual([
      ['/api/subscription/team?id=t%2F1', 'GET', undefined],
      ['/api/subscription/organisation?id=o%2F1', 'GET', undefined],
      ['/api/subscription/organisation/coverage', 'POST', '{"organisation":"o1","all":true}'],
      [
        '/api/subscription/organisation/coverage',
        'POST',
        '{"organisation":"o1","team":"t1","on":false}',
      ],
      ['/api/subscription/organisation/merge', 'POST', '{"from":"o1","into":"o2","check":false}'],
      ['/api/subscription/organisation/merge', 'POST', '{"from":"o1","into":"o2","check":true}'],
    ]);
    expect(seen[0]!.init.headers).toEqual({ Authorization: 'Bearer token-1' });
  });

  it('asks nothing for a team or an organisation when nobody is signed in, and refuses their writes', async () => {
    const { client, seen } = setup(() => Response.json({}), { token: null });
    expect(await client.team('t1')).toBeNull();
    expect(await client.organisation('o1')).toBeNull();
    await expect(client.organisationCoverage('o1', { all: false })).rejects.toMatchObject({
      status: 401,
    });
    await expect(client.organisationMerge('o1', 'o2')).rejects.toMatchObject({ status: 401 });
    expect(seen).toEqual([]);
  });

  it("reads and acts on the mock provider's pages by their id, with no token", async () => {
    const { client, seen } = setup(() => Response.json({ id: 'a/b' }), { token: null });
    await client.mockCheckout('a/b');
    await client.actOnMockCheckout('a/b', 'pay');
    await client.mockPortal('s1');
    await client.actOnMockPortal('s1', { action: 'set_seats', seats: 5 });
    expect(seen.map((call) => [call.url, call.init.method, call.init.body])).toEqual([
      ['/api/subscription/mock/checkout/a%2Fb', 'GET', undefined],
      ['/api/subscription/mock/checkout/a%2Fb', 'POST', '{"action":"pay"}'],
      ['/api/subscription/mock/portal/s1', 'GET', undefined],
      ['/api/subscription/mock/portal/s1', 'POST', '{"action":"set_seats","seats":5}'],
    ]);
    expect(seen[1]!.init.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it("throws a refusal with the service's code", async () => {
    const { client } = setup(() => Response.json({ error: 'not_team_admin' }, { status: 403 }));
    const refusal = await client
      .checkout('t:team_1', 'https://x/')
      .catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(SubscriptionRequestError);
    expect(refusal).toMatchObject({ status: 403, code: 'not_team_admin' });
    expect((refusal as Error).message).toBe('Subscription request failed: 403 not_team_admin');
  });

  it('throws an unknown refusal when the answer says nothing it can read', async () => {
    for (const answer of [
      () => new Response('<html>', { status: 502 }),
      () => Response.json({ error: 7 }, { status: 500 }),
      () => Response.json(null, { status: 500 }),
      () => Response.json('no', { status: 404 }),
    ]) {
      const { client } = setup(answer);
      await expect(client.prices()).rejects.toMatchObject({ code: 'unknown' });
    }
  });

  it("uses the page's own fetch when given none", async () => {
    const fetched = vi.fn(async () => Response.json({ prices: {} }));
    vi.stubGlobal('fetch', fetched);
    const client = createSubscriptionBrowserClient({ getToken: async () => null });
    await client.prices();
    expect(fetched).toHaveBeenCalledWith('/api/subscription/prices', expect.anything());
  });
});
