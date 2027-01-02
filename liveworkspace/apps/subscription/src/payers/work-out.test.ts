// The payers of subscriptions from before they were kept (subscription.md "Whose card pays"): found from what Stripe and
// the database hold, safely again and again, and never guessed.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, stripeSub } from '../billing/stripe/test-stripe';
import type { SubscriptionRow } from '../subscriptions/state';
import { sweepSubscriptions } from '../sweep';
import { accountsStub, call, DAY, fromPage, signer, subscribe, type Signer } from '../test-kit';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { readPayer } from './store';
import { workOutPayers } from './work-out';

const NOW = Date.UTC(2026, 11, 31, 12);
const TEAM = 't:team_1' as const;

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});
let db: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
let accounts: ReturnType<typeof accountsStub>;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  accounts = accountsStub(keys, {
    team_1: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
    ],
  });
  db = testDb({ ...keys.env, ...accounts.env, ...STRIPE_ENV });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Since when their card pays: Stripe's own start of it, never when this was worked out. */
const STARTED = NOW - 90 * DAY;
/** A subscription as the Worker before this one left it. */
async function old(
  owner: 't:team_1' | 'p:user_zoe',
  metadata: Record<string, string>,
  row: Partial<SubscriptionRow> = {},
  card: number | null = 0,
) {
  await subscribe(db.env, owner, NOW, {
    provider: 'stripe',
    provider_ref: 'sub_1',
    subscribed_by: metadata.by ?? '',
    ...row,
  });
  const sub = stripe.put(
    stripeSub(owner, NOW, { created: STARTED / 1000, metadata: { owner, ...metadata } }),
  );
  if (card !== null) {
    sub.default_payment_method = 'pm_1';
    stripe.state.cards.set('pm_1', { id: 'pm_1', created: sub.created + card });
  }
  return sub;
}
const found = () => readPayer(db.env.SUBSCRIPTION_DB, 'sub_1');
const work = (now = NOW) => workOutPayers(db.env, now, stripe.fetcher);

describe('working out a payer', () => {
  it('takes My Work’s as its owner', async () => {
    await old('p:user_zoe', { by: 'someone' });
    expect(await work()).toBe(1);
    expect(await found()).toMatchObject({ account: 'user_zoe', customer: 'cus_1' });
  });

  it('takes whoever started the checkout whose card is still on it', async () => {
    await old(TEAM, { by: 'user_ada' }, {}, -20);
    await work();
    expect(await found()).toMatchObject({
      account: 'user_ada',
      unknown_why: null,
      paying_since: STARTED,
    });
    // Again changes nothing, and asks Stripe nothing.
    const calls = stripe.state.calls.length;
    expect(await work(NOW + 2 * DAY)).toBe(0);
    expect(stripe.state.calls).toHaveLength(calls);
  });

  it('does not say who when the card was changed since', async () => {
    await old(TEAM, { by: 'user_ada' }, {}, 3 * 86_400);
    expect(await work()).toBe(0);
    expect(await found()).toMatchObject({ account: null, unknown_why: 'card_changed' });
  });

  it('stops one whose payer left before this was kept, when the card is theirs', async () => {
    await old(TEAM, { by: 'user_gone' });
    await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect(await found()).toMatchObject({ account: 'user_gone', stopped_at: NOW });
    expect(stripe.state.subscriptions.get('sub_1')?.cancel_at_period_end).toBe(true);
  });

  /** user_gone runs the organisation the space is in, and has a row in it that ended then. */
  const organiserLeft = (at: number) => {
    accounts.state.entered.user_gone = ['team_1'];
    accounts.state.left.team_1 = [{ userId: 'user_gone', at }];
  };

  it('stops one who left while they paid, though they still run its organisation', async () => {
    await old(TEAM, { by: 'user_gone' });
    organiserLeft(STARTED + DAY);
    await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect(await found()).toMatchObject({ account: 'user_gone', stopped_at: NOW });
    expect(stripe.state.subscriptions.get('sub_1')?.cancel_at_period_end).toBe(true);
  });

  it.each([0, null])(
    'keeps one who had left before they paid, as its organisation’s admin (card: %s)',
    async (card) => {
      await old(TEAM, { by: 'user_gone' }, {}, card);
      organiserLeft(STARTED - DAY);
      await sweepSubscriptions(db.env, NOW, stripe.fetcher);
      expect(await found()).toMatchObject({ account: 'user_gone', left_at: null });
      expect(stripe.state.subscriptions.get('sub_1')?.cancel_at_period_end).toBe(false);
    },
  );

  it('lists rather than stops one who left and runs its organisation, when nothing shows the card is theirs', async () => {
    await old(TEAM, { by: 'user_gone' }, {}, null);
    organiserLeft(STARTED + DAY);
    await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect(await found()).toMatchObject({ account: null, unknown_why: 'left_unconfirmed' });
  });

  it('leaves such a one alone when nothing shows the card is', async () => {
    await old(TEAM, { by: 'user_gone' }, {}, null);
    await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect(await found()).toMatchObject({ account: null, unknown_why: 'left_unconfirmed' });
    expect(stripe.state.subscriptions.get('sub_1')?.cancel_at_period_end).toBe(false);
    expect(accounts.state.notices).toEqual([]);
  });

  it('goes by who started it where the key may not read cards', async () => {
    await old(TEAM, { by: 'user_ada' });
    stripe.state.forbidden = ['expand cards'];
    await work();
    expect((await found())?.account).toBe('user_ada');
  });

  it('matches the customer’s address to one joined member when nobody is named', async () => {
    await old(TEAM, {});
    stripe.state.customers.set('cus_1', { id: 'cus_1', email: 'User_Bea@example.com' });
    await work();
    // Theirs by the address alone: since when, nobody can say.
    expect(await found()).toMatchObject({ account: 'user_bea', paying_since: null });
  });

  it('says so when the address is nobody’s, or can’t be read', async () => {
    await old(TEAM, {});
    stripe.state.customers.set('cus_1', { id: 'cus_1', email: 'else@example.com' });
    await work();
    expect(await found()).toMatchObject({ account: null, unknown_why: 'nobody_named' });
    stripe.state.forbidden = ['GET /customers'];
    await work(NOW + DAY);
    expect((await found())?.account).toBeNull();
  });

  it('writes nothing down while Stripe or accounts can’t answer', async () => {
    await old(TEAM, { by: 'user_ada' }, {}, null);
    accounts.state.down = true;
    await work();
    expect(await found()).toBeNull();
    accounts.state.down = false;
    accounts.state.standing = () => Response.json({ payers: ['unknown'] });
    await work();
    expect(await found()).toBeNull();
    accounts.state.standing = null;
    stripe.state.down = true;
    await work();
    expect(await found()).toBeNull();
    stripe.state.down = false;
    expect(await work()).toBe(1);
  });

  it('takes a payer set at Stripe by hand for one it couldn’t say', async () => {
    const sub = await old(TEAM, { by: 'user_ada' }, {}, 3 * 86_400);
    await work();
    sub.metadata.payer = 'user_bea';
    await work(NOW + DAY);
    expect(await found()).toMatchObject({
      account: 'user_bea',
      unknown_why: null,
      // Their card came some time after the checkout.
      paying_since: null,
    });
  });

  it('never takes one whose start isn’t known to have left while they run its organisation, until it is set', async () => {
    const sub = await old(TEAM, { by: 'user_ada' }, {}, 3 * 86_400);
    sub.metadata.payer = 'user_gone';
    organiserLeft(NOW - DAY);
    for (const at of [NOW, NOW + DAY, NOW + 2 * DAY])
      await sweepSubscriptions(db.env, at, stripe.fetcher);
    expect(await found()).toMatchObject({
      account: 'user_gone',
      paying_since: null,
      left_at: null,
    });
    expect(stripe.state.subscriptions.get('sub_1')?.cancel_at_period_end).toBe(false);
    // The owner looks it up, and says: a day, beside the payer.
    sub.metadata.paying_since = 'not a day';
    await sweepSubscriptions(db.env, NOW + 3 * DAY, stripe.fetcher);
    expect((await found())?.paying_since).toBeNull();
    sub.metadata.paying_since = '2026-11-03';
    await sweepSubscriptions(db.env, NOW + 4 * DAY, stripe.fetcher);
    await sweepSubscriptions(db.env, NOW + 4 * DAY + 3_600_000, stripe.fetcher);
    expect(await found()).toMatchObject({ paying_since: Date.UTC(2026, 10, 3) });
    expect((await found())?.left_at).not.toBeNull();
  });

  it('stops one whose start isn’t known once they are out altogether', async () => {
    const sub = await old(TEAM, { by: 'user_ada' }, {}, 3 * 86_400);
    sub.metadata.payer = 'user_gone';
    await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect((await found())?.left_at).toBe(NOW);
  });

  it('takes the mock’s as whoever pressed Pay', async () => {
    const mock = testDb({ ...keys.env, ...accounts.env });
    await subscribe(mock.env, TEAM, NOW, { provider_ref: 'm1', subscribed_by: 'user_bea' });
    await workOutPayers(mock.env, NOW, stripe.fetcher);
    expect((await readPayer(mock.env.SUBSCRIPTION_DB, 'm1'))?.account).toBe('user_bea');
  });
});

it('lets any admin open the billing page of one it couldn’t work out, as before', async () => {
  await old(TEAM, { by: 'user_ada' }, {}, 3 * 86_400);
  db.sql
    .prepare("INSERT INTO stripe_customers (owner, customer, updated_at) VALUES (?, 'cus_1', 0)")
    .run(TEAM);
  const bea = await keys.token('user_bea', { teams: [{ id: 'team_1', name: 'T', role: 'admin' }] });
  const portal = () =>
    call(db.env, '/portal', fromPage(bea, { owner: TEAM, returnTo: 'http://localhost:3000/x' }));
  // Before the sweep has looked, and after.
  expect((await portal()).status).toBe(200);
  await work();
  expect((await portal()).status).toBe(200);
  const me = (await (await call(db.env, '/me', fromPage(bea))).json()) as {
    teams: { payer?: unknown }[];
  };
  expect(me.teams[0]!.payer).toEqual({
    who: 'unknown',
    name: null,
    left: false,
    manage: true,
    addCard: false,
    chargedFrom: null,
    cancel: false,
    takenOn: false,
  });
});
