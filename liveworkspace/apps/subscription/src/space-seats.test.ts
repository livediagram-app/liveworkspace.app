// What a space is charged for (subscription.md "Price", "Tiers and limits"): its joined members, one for a space of one
// and all of them past two hundred, at the checkout and again after a sweep, for My Work and any other space, on
// either provider. With what stays Pro on other terms: a complimentary space, and one on the price sold before.
import {
  limitsFor,
  type Entitlement,
  type MeResponse,
  type OwnerScope,
  type OwnerView,
  type RedirectResponse,
} from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, stripeSub, webhookInit } from './billing/stripe/test-stripe';
import { forgetMembers } from './seats';
import { spaceOfOwner } from './spaces';
import { readSubscription } from './subscriptions/store';
import { sweepSubscriptions } from './sweep';
import {
  accountsStub,
  asApp,
  call,
  DAY,
  fromPage,
  signer,
  subscribe,
  type Signer,
} from './test-kit';
import { testDb, type TestDb } from './test-sqlite-d1';
import { withRetired } from './retired-limits';

const NOW = Date.UTC(2026, 10, 20, 12);
const HOUR = 60 * 60 * 1000;
const BACK = 'http://localhost:3000/settings/subscription';
const MINE = 'p:user_ada';
const TEAM = 't:team_1';

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let db: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
let accounts: ReturnType<typeof accountsStub>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  forgetMembers();
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  accounts = accountsStub(keys, {});
  db = testDb({ ...keys.env, ...accounts.env });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** The space holds `count` joined people, Ada first, who runs it, and one invitation, which is never charged for. */
function holds(owner: OwnerScope, count: number): void {
  accounts.state.teams[spaceOfOwner(owner)] = [
    { userId: 'user_ada', role: 'admin' },
    ...Array.from({ length: count - 1 }, (_, i) => ({ userId: `user_${i}` })),
    { userId: 'user_invited', status: 'invited' },
  ];
}

const page = async (path: string, body?: unknown) => {
  const ada = await keys.token('user_ada', {
    email: 'ada@example.com',
    teams: [{ id: 'team_1', name: 'Design', role: 'admin' }],
  });
  const res = await call(db.env, path, fromPage(ada, body));
  expect(res.status, path).toBe(200);
  return res.json();
};
const checkout = async (owner: OwnerScope) =>
  ((await page('/checkout', { owner, returnTo: BACK })) as RedirectResponse).url;
const hook = async (type = 'customer.subscription.updated') => {
  const init = await webhookInit({ type, object: { id: 'sub_1' } }, Date.now());
  expect((await call(db.env, '/stripe/webhook', init)).status).toBe(200);
};
const row = (owner: OwnerScope) => readSubscription(db.env.SUBSCRIPTION_DB, owner);
const entitlement = async (owner: OwnerScope) =>
  (await (await asApp(db.env, '/entitlement', { owner })).json()) as Entitlement;
const shown = async (owner: OwnerScope) => {
  const me = (await page('/me')) as MeResponse;
  return owner === MINE ? me.personal : me.teams[0]!;
};
async function sweepAt(at: number) {
  vi.setSystemTime(at);
  forgetMembers();
  return sweepSubscriptions(db.env, at);
}

/** Charged for `count`, and given what `count` members pool. */
async function isFor(owner: OwnerScope, count: number): Promise<void> {
  expect(await row(owner)).toMatchObject({ tier: 'pro', seats: count, unit_amount: 6 });
  expect(await entitlement(owner)).toEqual({
    owner,
    tier: 'pro',
    seats: count,
    limits: withRetired(limitsFor('pro', count)),
  });
  expect(await shown(owner)).toMatchObject({ seats: count, members: count, amount: 6 * count });
}

describe('a space is charged for its joined members', () => {
  // Each at its checkout, then as it is an hour later.
  const SIZES = [
    [1, 2],
    [2, 1],
    [2, 250],
    [250, 251],
  ] as const;
  for (const owner of [MINE, TEAM] as const) {
    for (const [first, later] of SIZES) {
      const what = `${owner === MINE ? 'My Work' : 'a team'} of ${first}, then ${later}`;

      it(`${what}, through the mock`, async () => {
        holds(owner, first);
        const id = new URL(await checkout(owner)).searchParams.get('session')!;
        const session = `/mock/checkout/${id}`;
        expect(await page(session)).toMatchObject({
          seats: first,
          unitAmount: 6,
          amount: 6 * first,
        });
        await page(session, { action: 'pay' });
        await isFor(owner, first);
        holds(owner, later);
        expect((await sweepAt(NOW + HOUR)).seats).toBe(1);
        await isFor(owner, later);
      });

      it(`${what}, through Stripe`, async () => {
        Object.assign(db.env, STRIPE_ENV);
        holds(owner, first);
        await checkout(owner);
        const form = stripe.callsTo('POST', '/checkout/sessions')[0]!.form;
        expect(form.get('line_items[0][quantity]')).toBe(String(first));
        expect(form.get('line_items[0][price]')).toBe('price_pro');
        stripe.put(stripeSub(owner, NOW, { quantity: first }));
        await hook('customer.subscription.created');
        await isFor(owner, first);
        holds(owner, later);
        expect((await sweepAt(NOW + HOUR)).seats).toBe(1);
        const set = stripe.callsTo('POST', '/subscriptions/sub_1');
        expect(set.map((c) => c.form.get('items[0][quantity]'))).toEqual([String(later)]);
        await isFor(owner, later);
      });
    }
  }

  it('one for a My Work nobody was ever added to, and the sweep leaves it so', async () => {
    Object.assign(db.env, STRIPE_ENV);
    await checkout(MINE);
    const form = stripe.callsTo('POST', '/checkout/sessions')[0]!.form;
    expect(form.get('line_items[0][quantity]')).toBe('1');
    expect(form.get('subscription_data[description]')).toBe('Pro: My Work');
    stripe.put(stripeSub(MINE, NOW));
    await hook('customer.subscription.created');
    expect((await sweepAt(NOW + HOUR)).seats).toBe(0);
    expect(stripe.callsTo('POST', '/subscriptions/')).toEqual([]);
    await isFor(MINE, 1);
  });
});

describe('a complimentary space', () => {
  for (const owner of [MINE, TEAM] as const) {
    it(`stays Pro at nothing whatever its seats become, and Stripe never hears of it (${owner})`, async () => {
      Object.assign(db.env, STRIPE_ENV);
      await subscribe(db.env, owner, NOW - 40 * DAY, {
        provider: 'complimentary',
        unit_amount: 0,
        seats: 1,
        period_end: NOW + 3650 * DAY,
      });
      for (const [run, count] of [3, 250, 1].entries()) {
        holds(owner, count);
        expect((await sweepAt(NOW + run * HOUR)).seats).toBe(1);
        expect(await row(owner)).toMatchObject({
          state: 'active',
          provider: 'complimentary',
          unit_amount: 0,
          seats: count,
        });
        expect(await shown(owner)).toMatchObject({ tier: 'pro', amount: 0, seats: count });
        expect((await entitlement(owner)).limits).toEqual(withRetired(limitsFor('pro', count)));
      }
      expect(stripe.state.calls).toEqual([]);
    });
  }
});

describe('a subscription on the price sold before', () => {
  it('stays Pro at 8, and shows 6 once Stripe holds it on Pro’s Price', async () => {
    Object.assign(db.env, STRIPE_ENV);
    const metadata = { owner: MINE, by: 'user_ada', unit_amount: '8' };
    const sub = stripe.put(stripeSub(MINE, NOW, { price: 'price_old', metadata }));
    await hook();
    expect(await shown(MINE)).toMatchObject({ tier: 'pro', state: 'active', seats: 1, amount: 8 });
    // The sweeps that follow, a day's silence among them, change nothing about it.
    await sweepAt(NOW + 2 * DAY);
    expect(await row(MINE)).toMatchObject({ tier: 'pro', state: 'active', unit_amount: 8 });
    // Moved by hand in Stripe, its metadata as it was.
    sub.items.data[0]!.price.id = 'price_pro';
    await hook();
    expect(await row(MINE)).toMatchObject({ tier: 'pro', state: 'active', unit_amount: 6 });
    expect(await shown(MINE)).toMatchObject({ tier: 'pro', amount: 6 });
    expect(stripe.callsTo('POST', '/')).toEqual([]);
  });
});

describe('a row of the tier a team’s Pro had before', () => {
  it('is Pro in every answer, and its seats still follow its members', async () => {
    await subscribe(db.env, TEAM, NOW - 2 * DAY, { tier: 'team' as never, seats: 3 });
    holds(TEAM, 3);
    const spend = async () =>
      (await asApp(db.env, '/spend', { owner: TEAM, meter: 'aiCredits', amount: 1 })).json();
    expect(await entitlement(TEAM)).toMatchObject({
      tier: 'pro',
      limits: withRetired(limitsFor('pro', 3)),
    });
    expect(await spend()).toEqual({ ok: true, used: 1, limit: 900, tier: 'pro' });
    expect(await shown(TEAM)).toMatchObject({ tier: 'pro', state: 'active', amount: 18 });
    expect((await page(`/owner?scope=${TEAM}`)) as OwnerView).toMatchObject({
      tier: 'pro',
      action: 'manage',
    });
    holds(TEAM, 2);
    expect((await sweepAt(NOW + HOUR)).seats).toBe(1);
    expect(await spend()).toEqual({ ok: true, used: 2, limit: 600, tier: 'pro' });
    expect(await shown(TEAM)).toMatchObject({ tier: 'pro', seats: 2, amount: 12 });
    expect(JSON.stringify([await entitlement(TEAM), await page('/me')])).not.toContain('"team"');
  });
});
