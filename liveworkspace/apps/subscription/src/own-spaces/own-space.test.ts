// A My Work becomes an ordinary space (003-accounts/own-space.md), through the Worker's own doors and against a Stripe that
// bills as time passes. What is checked is the money and the use: that nobody is charged again or loses Pro on the way,
// that nothing used is lost or counted twice, and that all of it can be put back.
import {
  limitsFor,
  type Entitlement,
  type MeResponse,
  type OwnerView,
  type RedirectResponse,
  type SpendResult,
} from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, stripeSub, webhookInit } from '../billing/stripe/test-stripe';
import { readPayer } from '../payers/store';
import { forgetMembers } from '../seats';
import type { SubscriptionRow } from '../subscriptions/state';
import { SUBSCRIPTION_COLUMNS } from '../subscriptions/store';
import { sweepSubscriptions } from '../sweep';
import { accountsStub, asApp, call, DAY, fromPage, rowOf, signer, type Signer } from '../test-kit';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { withRetired } from '../retired-limits';

const START = Date.UTC(2027, 0, 10, 12);
const MONTH = Date.UTC(2027, 1, 10, 12);
const HOUR = DAY / 24;
const OLD = 'p:user_ada' as const;
const NEW = 't:my_user_ada' as const;
const BACK = 'https://www.liveworkspace.app/explorer?settings=subscription';

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let db: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
let accounts: ReturnType<typeof accountsStub>;
/** What accounts answers of an owner that isn't here. */
let standings: Record<string, string>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
  forgetMembers();
  stripe = fakeStripe();
  standings = {};
  accounts = accountsStub(keys, {
    my_user_ada: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
      { userId: 'user_cy' },
    ],
  });
  const inner = accounts.env.ACCOUNTS!;
  const ACCOUNTS: typeof inner = {
    fetch: async (input: string | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.url;
      if (!url.endsWith('/owners/gone')) return inner.fetch(input as string, init);
      const { owners } = JSON.parse(String(init?.body)) as { owners: string[] };
      return Response.json({
        owners: Object.fromEntries(owners.map((owner) => [owner, standings[owner] ?? 'here'])),
      });
    },
  };
  vi.stubGlobal('fetch', stripe.fetcher);
  db = testDb({
    ...keys.env,
    ...accounts.env,
    ACCOUNTS,
    ...STRIPE_ENV,
    ENVIRONMENT: 'production',
  });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type Told = {
  ok?: boolean;
  counts: Record<string, number> & { plan?: string };
  stripe?: string;
};
async function tell(op: string, ownSpaceId = 'my_user_ada', personId = 'user_ada'): Promise<Told> {
  const body = { personId, ownSpaceId, op };
  const res = await asApp(db.env, '/own-space', body, 'liveworkspace.app', 'lw-key');
  expect(res.status, await res.clone().text()).toBe(200);
  return (await res.json()) as Told;
}

/** Someone's token. Ada's names her own space; the others' name it as any other. */
const token = (user: string, role = user === 'user_cy' ? 'member' : 'admin') =>
  keys.token(user, {
    email: `${user}@example.com`,
    teams: [
      {
        id: 'my_user_ada',
        name: 'Ada’s Space',
        role,
        ...(user === 'user_ada' ? { own: true } : {}),
      },
    ],
  });
const as = async <T>(user: string, path: string, body?: unknown, role?: string) => {
  const res = await call(db.env, path, fromPage(await token(user, role), body));
  return { status: res.status, body: (await res.json()) as T & { error?: string } };
};
const opens = async (user: string, owner: string) => {
  const { status, body } = await as<RedirectResponse>(user, '/checkout', { owner, returnTo: BACK });
  expect(status, JSON.stringify(body)).toBe(200);
  return body.url.split('/').at(-1)!;
};
const hears = async (id: string, type = 'customer.subscription.updated') => {
  const object = type === 'checkout.session.completed' ? { subscription: id } : { id };
  const res = await call(
    db.env,
    '/stripe/webhook',
    await webhookInit({ type, object }, Date.now()),
  );
  expect(res.status).toBe(200);
};
/** Ada subscribes the space, as My Work or since. */
async function subscribes(id = 'sub_a', owner: string = OLD) {
  stripe.complete(await opens('user_ada', owner), { id });
  await hears(id, 'checkout.session.completed');
}
async function on(to: number) {
  vi.setSystemTime(to);
  forgetMembers();
  stripe.advance(to);
  return sweepSubscriptions(db.env, to);
}
const spend = async (owner: string, amount = 1) =>
  (await (
    await asApp(db.env, '/spend', { owner, meter: 'aiCredits', amount })
  ).json()) as SpendResult;
const publish = (owner: string, key: string, op = 'add') =>
  asApp(db.env, '/gauge', { owner, gauge: 'publicRoadmaps', op, key });
const entitlement = async (owner: string) =>
  (await (await asApp(db.env, '/entitlement', { owner })).json()) as Entitlement;

const rows = <T = SubscriptionRow>(sql: string, ...binds: string[]) =>
  db.sql
    .prepare(sql)
    .all(...binds)
    .map((row) => ({ ...row })) as T[];
const row = (owner: string) => rows('SELECT * FROM subscriptions WHERE owner = ?', owner)[0];
const TABLES = [
  'subscriptions',
  'stripe_customers',
  'subscription_payers',
  'spend_counters',
  'item_usage',
  'gauge_entries',
  'team_requests',
];
/** Everything kept but how far Stripe has got, to compare before and after. */
const everything = () => Object.fromEntries(TABLES.map((t) => [t, rows(`SELECT * FROM ${t}`)]));
const ownersIn = () =>
  TABLES.flatMap((table) =>
    rows<{ owner: string }>(
      `SELECT DISTINCT ${table === 'team_requests' ? 'team AS owner' : 'owner'} FROM ${table}`,
    ).map(({ owner }) => owner),
  );
function insertRow(owner: string, patch: Partial<SubscriptionRow>) {
  const made = { ...rowOf(OLD, START), ...patch, owner } as SubscriptionRow;
  db.sql
    .prepare(
      `INSERT INTO subscriptions (${SUBSCRIPTION_COLUMNS.join(', ')}) VALUES (${SUBSCRIPTION_COLUMNS.map(() => '?').join(', ')})`,
    )
    .run(...SUBSCRIPTION_COLUMNS.map((column) => made[column]));
}
const uses = (table: 'spend_counters' | 'item_usage', owner: string, what: string, used: number) =>
  db.sql.prepare(`INSERT INTO ${table} VALUES (?, 'aiCredits', ?, ?, ?)`).run(owner, what, used, 5);

describe('converting a My Work that is on Pro', () => {
  beforeEach(async () => {
    await subscribes();
    await spend(OLD, 40);
    await publish(OLD, 'plan_1');
    uses('item_usage', OLD, 'plan_1', 3);
    db.sql
      .prepare('INSERT INTO team_requests VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(OLD, 'user_cy', '2027-01-10', 'Cy', null, 'Us?', START);
  });

  it('moves every row, takes no new payment and leaves it on Pro', async () => {
    const before = await tell('count');
    expect(before.counts).toMatchObject({ plan: 'pro', spend_counters: 40, requests: 1 });
    const charges = [...stripe.state.charges];
    const said = await tell('convert');
    expect(said).toEqual({
      ok: true,
      counts: {
        stopped: 0,
        customers: 1,
        subscriptions: 1,
        payers: 1,
        spend_counters: 1,
        item_usage: 1,
        gauge_entries: 1,
        requests: 1,
      },
      stripe: 'done',
    });
    expect(new Set(ownersIn())).toEqual(new Set([NEW]));
    for (const owner of [OLD, NEW])
      expect(await entitlement(owner)).toEqual({
        owner,
        tier: 'pro',
        seats: 3,
        limits: withRetired(limitsFor('pro', 3)),
      });
    expect(await spend(OLD)).toMatchObject({ ok: true, used: 41, tier: 'pro' });
    expect(await spend(NEW)).toMatchObject({ ok: true, used: 42, tier: 'pro' });
    // The job compares these: only what was used meanwhile is new.
    expect((await tell('count')).counts).toEqual({ ...before.counts, spend_counters: 42 });
    expect(stripe.state.charges).toEqual(charges);
    expect(stripe.callsTo('POST', '/checkout/sessions')).toHaveLength(1);
    expect(stripe.state.subscriptions.get('sub_a')).toMatchObject({
      metadata: { owner: NEW, by: 'user_ada', payer: 'user_ada' },
      description: 'Pro: T',
    });
    // And it renews as it would have: once, for its members.
    await on(MONTH + 2 * HOUR);
    expect(stripe.state.charges.slice(charges.length)).toEqual([
      { customer: 'cus_sub_a', amount: 1800, at: MONTH + HOUR },
    ]);
    expect(row(NEW)).toMatchObject({ state: 'active', provider_ref: 'sub_a' });
  });

  it('changes nothing done twice, nor by two at once', async () => {
    const [first, second] = await Promise.all([tell('convert'), tell('convert')]);
    expect(first.counts.subscriptions! + second.counts.subscriptions!).toBe(1);
    const after = everything();
    expect(after.spend_counters).toMatchObject([{ owner: NEW, used: 40 }]);
    expect((await tell('convert')).counts).toMatchObject({ subscriptions: 0, spend_counters: 0 });
    expect(everything()).toEqual(after);
    // What it was is still kept as it was the first time.
    await tell('put_back');
    expect(new Set(ownersIn())).toEqual(new Set([OLD]));
  });

  it('is Pro at every step: a spend in the same moment finds it under one name or the other', async () => {
    const answers = await Promise.all([
      ...[OLD, NEW, OLD].map((owner) => spend(owner)),
      tell('convert'),
      ...[OLD, NEW, NEW].map((owner) => spend(owner)),
    ]);
    for (const answer of answers) if ('tier' in answer) expect(answer.tier).toBe('pro');
    expect(await spend(NEW)).toMatchObject({ used: 47, tier: 'pro' });
    expect(rows('SELECT * FROM spend_counters')).toHaveLength(1);
  });

  it('is done again at Stripe after a crash or an outage, by a repeat or by the sweep', async () => {
    stripe.state.down = true;
    expect((await tell('convert')).stripe).toBe('pending');
    expect(row(NEW)?.state).toBe('active');
    expect((await entitlement(NEW)).tier).toBe('pro');
    stripe.state.down = false;
    // An event meanwhile names it the old way, and is this space's.
    await hears('sub_a');
    expect(row(OLD)).toBeUndefined();
    expect(row(NEW)?.provider_ref).toBe('sub_a');
    expect((await tell('convert')).stripe).toBe('done');
    expect(stripe.state.subscriptions.get('sub_a')!.metadata.owner).toBe(NEW);

    await tell('put_back');
    stripe.state.down = true;
    expect((await tell('convert')).stripe).toBe('pending');
    stripe.state.down = false;
    expect(await on(START + HOUR)).toMatchObject({ named: 1 });
    expect(stripe.state.subscriptions.get('sub_a')!.metadata.owner).toBe(NEW);
    const calls = stripe.state.calls.length;
    expect((await tell('convert')).stripe).toBe('done');
    expect(stripe.state.calls).toHaveLength(calls);
  });

  it('is put back exactly as it was', async () => {
    const back = everything();
    for (let times = 0; times < 2; times++) {
      await tell('convert');
      const said = await tell('put_back');
      expect(said).toMatchObject({ ok: true, stripe: 'done', counts: { subscriptions: 1 } });
      expect(everything()).toEqual(back);
    }
    expect(new Set(ownersIn())).toEqual(new Set([OLD]));
    expect(back.spend_counters).toMatchObject([{ used: 40, updated_at: START }]);
    expect(back.team_requests).toMatchObject([{ name: 'Cy', note: 'Us?' }]);
    expect(stripe.state.subscriptions.get('sub_a')).toMatchObject({
      metadata: { owner: OLD },
      description: 'Pro: My Work',
    });
    for (const table of ['own_spaces', 'own_space_undo', 'own_space_stripe'])
      expect(rows(`SELECT * FROM ${table}`), table).toEqual([]);
    expect(await spend(NEW)).toMatchObject({ used: 41, tier: 'pro' });
    // Done again, there is nothing to put back.
    expect((await tell('put_back')).counts).toMatchObject({ subscriptions: 0, spend_counters: 0 });
    expect(row(OLD)?.state).toBe('active');
  });

  it('is put back with what was used, published, taken down and paid since', async () => {
    await publish(OLD, 'plan_2');
    await tell('convert');
    await spend(NEW, 5);
    await publish(NEW, 'plan_3');
    await publish(NEW, 'plan_1', 'remove');
    await on(MONTH + 2 * HOUR);
    await spend(NEW, 7);
    await tell('put_back');
    expect(rows('SELECT owner, month, used FROM spend_counters ORDER BY month')).toEqual([
      { owner: OLD, month: '2027-01', used: 45 },
      { owner: OLD, month: '2027-02', used: 7 },
    ]);
    expect(rows('SELECT owner, key FROM gauge_entries ORDER BY key')).toEqual([
      { owner: OLD, key: 'plan_2' },
      { owner: OLD, key: 'plan_3' },
    ]);
    expect(row(OLD)).toMatchObject({ state: 'active', period_start: MONTH });
    expect((await entitlement(NEW)).tier).toBe('pro');
  });

  it('names its owner as who pays, so no other admin can open their billing page', async () => {
    // From before payers were kept, and the sweep has not come to it.
    db.sql.exec('DELETE FROM subscription_payers');
    await tell('convert');
    expect(await readPayer(db.env.SUBSCRIPTION_DB, 'sub_a')).toMatchObject({
      owner: NEW,
      account: 'user_ada',
      customer: 'cus_sub_a',
      paying_since: START,
    });
    for (const owner of [OLD, NEW])
      expect((await as('user_ada', '/portal', { owner, returnTo: BACK })).status).toBe(200);
    const bea = await as('user_bea', '/portal', { owner: NEW, returnTo: BACK });
    expect(bea).toMatchObject({ status: 403, body: { error: 'not_payer' } });
    expect((await as('user_cy', '/portal', { owner: NEW, returnTo: BACK })).status).toBe(403);
    // Still so if it is put back with somebody else's card on it by then.
    await tell('put_back');
    db.sql.exec("UPDATE subscription_payers SET account = 'user_bea'");
    const ada = await as('user_ada', '/portal', { owner: OLD, returnTo: BACK });
    expect(ada.body.error).toBe('not_payer');
  });

  it('stops the card of its payer who leaves, and another admin takes it on', async () => {
    await tell('convert');
    vi.setSystemTime(START + 5 * DAY);
    accounts.state.teams.my_user_ada!.shift();
    accounts.state.left.my_user_ada = [{ userId: 'user_ada', at: Date.now() }];
    accounts.state.teams.team_z = [{ userId: 'user_ada', role: 'admin' }];
    await tell('point', 'team_z');
    const people = JSON.stringify({ people: ['user_ada'] });
    await call(db.env, '/owners-gone', { method: 'POST', body: people });
    expect(row(NEW)).toMatchObject({ state: 'cancelling', period_end: MONTH });
    // Ada's own is the new one, on Free: her card and her Pro did not go with her, nor stay hers to manage.
    expect((await entitlement(OLD)).tier).toBe('free');
    expect((await entitlement(NEW)).tier).toBe('pro');
    expect((await as('user_ada', '/portal', { owner: NEW, returnTo: BACK })).status).toBe(403);
    stripe.complete(await opens('user_bea', NEW), { id: 'sub_b' });
    await hears('sub_b', 'checkout.session.completed');
    await on(MONTH + 2 * HOUR);
    const taken = stripe.state.charges.map(({ customer, amount }) => ({ customer, amount }));
    expect(taken).toEqual([
      { customer: 'cus_sub_a', amount: 1800 },
      { customer: 'cus_sub_b', amount: 1200 },
    ]);
    // Out of the space made for her, putting it back would let her in to its billing: nothing is.
    expect((await tell('put_back', 'team_z')).counts.subscriptions).toBe(0);
    expect(row(NEW)?.provider_ref).toBe('sub_b');
  });

  it('charges for its members as any space', async () => {
    await tell('convert');
    accounts.state.teams.my_user_ada!.push({ userId: 'user_dan' });
    expect(await on(START + HOUR)).toMatchObject({ seats: 1 });
    expect(row(NEW)?.seats).toBe(4);
    expect(stripe.state.subscriptions.get('sub_a')!.items.data[0]!.quantity).toBe(4);
    expect((await as<MeResponse>('user_ada', '/me')).body.personal).toMatchObject({
      members: 4,
      seats: 4,
      amount: 24,
    });
  });
});

describe('Stripe’s word, read while the space is being converted', () => {
  /** Converts it as Stripe is asked about the subscription for the `nth` time from now. */
  const convertsAt = (nth: number) => {
    let asked = 0;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const answer = await stripe.fetcher(input, init);
      if (input.includes('/subscriptions/') && ++asked === nth) await tell('convert');
      return answer;
    });
  };

  it('lands on the space it is now, a first one or a change of one', async () => {
    const session = await opens('user_ada', OLD);
    stripe.complete(session, { id: 'sub_a' });
    convertsAt(1);
    await hears('sub_a', 'checkout.session.completed');
    expect(rows('SELECT owner, state FROM subscriptions')).toEqual([
      { owner: NEW, state: 'active' },
    ]);
    await tell('put_back');
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = true;
    // After the row was read, before it is written.
    convertsAt(2);
    await hears('sub_a');
    expect(rows('SELECT owner, state FROM subscriptions')).toEqual([
      { owner: NEW, state: 'cancelling' },
    ]);
    expect(new Set(ownersIn())).toEqual(new Set([NEW]));
  });
});

describe('a checkout opened before and paid after', () => {
  it('is the converted space’s, by whichever name Stripe tells it, and Stripe learns the new one', async () => {
    const session = await opens('user_ada', OLD);
    expect((await tell('convert')).stripe).toBe('none');
    stripe.complete(session, { id: 'sub_a' });
    expect(stripe.state.subscriptions.get('sub_a')!.metadata.owner).toBe(OLD);
    await hears('sub_a', 'checkout.session.completed');
    expect(rows('SELECT owner, provider_ref FROM subscriptions')).toEqual([
      { owner: NEW, provider_ref: 'sub_a' },
    ]);
    expect((await entitlement(NEW)).tier).toBe('pro');
    await on(START + HOUR);
    expect(stripe.state.subscriptions.get('sub_a')!.metadata.owner).toBe(NEW);
    expect(rows('SELECT owner FROM stripe_customers')).toEqual([{ owner: NEW }]);
  });

  it('is expired by the next one, so it can’t be paid twice', async () => {
    const session = await opens('user_ada', OLD);
    await tell('convert');
    await opens('user_bea', NEW);
    expect(stripe.state.sessions.get(session)!.status).toBe('expired');
  });

  it('works at the mock’s too, and back the other way', async () => {
    Object.assign(db.env, { BILLING_PROVIDER: 'mock', ENVIRONMENT: 'development' });
    const { body } = await as<RedirectResponse>('user_ada', '/checkout', {
      owner: OLD,
      returnTo: 'http://localhost:3000/settings',
    });
    const session = `/mock/checkout/${new URL(body.url).searchParams.get('session')}`;
    await tell('convert');
    expect((await as('user_ada', session, { action: 'pay' })).status).toBe(200);
    expect(row(NEW)).toMatchObject({ state: 'active', provider: 'mock' });
    await tell('put_back');
    expect(row(OLD)).toMatchObject({ state: 'active', provider: 'mock' });
  });
});

describe('rows under both names', () => {
  it('adds what each used, and takes it apart again exactly, with what was used since', async () => {
    uses('spend_counters', OLD, '2027-01', 10);
    uses('spend_counters', NEW, '2027-01', 4);
    uses('spend_counters', NEW, '2026-12', 9);
    uses('item_usage', OLD, 'plan_1', 2);
    uses('item_usage', NEW, 'plan_1', 3);
    const gauge = db.sql.prepare('INSERT INTO gauge_entries VALUES (?, ?, ?, ?)');
    for (const [owner, key, at] of [
      [OLD, 'both', 1],
      [NEW, 'both', 2],
      [NEW, 'theirs', 3],
      [OLD, 'mine', 4],
    ] as const)
      gauge.run(owner, 'publicRoadmaps', key, at);
    for (const [owner, customer] of [
      [OLD, 'cus_old'],
      [NEW, 'cus_new'],
    ] as const)
      db.sql
        .prepare('INSERT INTO stripe_customers (owner, customer, updated_at) VALUES (?, ?, 1)')
        .run(owner, customer);
    const before = everything();
    const counted = (await tell('count')).counts;
    expect(counted).toMatchObject({ spend_counters: 23, item_usage: 5, gauge_entries: 3 });
    await tell('convert');
    expect((await tell('count')).counts).toEqual(counted);
    expect(rows('SELECT owner, month, used FROM spend_counters ORDER BY month DESC')).toEqual([
      { owner: NEW, month: '2027-01', used: 14 },
      { owner: NEW, month: '2026-12', used: 9 },
    ]);
    expect(rows('SELECT owner, customer FROM stripe_customers')).toEqual([
      { owner: NEW, customer: 'cus_old' },
    ]);
    await tell('put_back');
    expect(everything()).toEqual(before);

    await tell('convert');
    await spend(NEW, 6);
    await tell('put_back');
    expect(
      rows("SELECT owner, used FROM spend_counters WHERE month = '2027-01' ORDER BY owner"),
    ).toEqual([
      { owner: OLD, used: 16 },
      { owner: NEW, used: 4 },
    ]);
  });

  const live = { provider: 'stripe', state: 'active' } as const;
  const over = { state: 'ended', ended_at: START - DAY, period_end: START - DAY } as const;
  for (const [what, old, made, kept] of [
    ['the old one, when only it is live', live, { ...live, ...over }, 'sub_old'],
    ['the new one, when only it is live', { ...live, ...over }, live, 'sub_new'],
    ['the one a card pays for', { ...live, provider: 'complimentary' }, live, 'sub_new'],
    ['the longest, of two paid for', live, { ...live, period_end: START + 40 * DAY }, 'sub_new'],
  ] as const)
    it(`keeps ${what}`, async () => {
      insertRow(OLD, { ...old, provider_ref: 'sub_old', created_at: START - 90 * DAY });
      insertRow(NEW, { ...made, provider_ref: 'sub_new' });
      for (const id of ['sub_old', 'sub_new']) stripe.put(stripeSub(OLD, START, { id }));
      await tell('convert');
      expect(rows('SELECT owner, provider_ref, created_at FROM subscriptions')).toEqual([
        { owner: NEW, provider_ref: kept, created_at: START - 90 * DAY },
      ]);
      expect((await entitlement(NEW)).tier).toBe('pro');
      // Never lost by being put back either.
      await tell('put_back');
      expect(row(OLD)?.provider_ref).toBe(kept);
      expect((await entitlement(NEW)).tier).toBe('pro');
    });

  it('stops the other of two paid for from renewing, and says so', async () => {
    insertRow(OLD, { ...live, provider_ref: 'sub_old', period_end: START + 40 * DAY });
    insertRow(NEW, { ...live, provider_ref: 'sub_new' });
    for (const id of ['sub_old', 'sub_new']) stripe.put(stripeSub(OLD, START, { id }));
    expect((await tell('convert')).counts.stopped).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('two paid subscriptions'),
      expect.anything(),
    );
    await on(START + HOUR);
    const ends = (id: string) => stripe.state.subscriptions.get(id)!.cancel_at_period_end;
    expect([ends('sub_old'), ends('sub_new')]).toEqual([false, true]);
    expect(stripe.callsTo('DELETE', '/subscriptions/')).toEqual([]);
    expect(row(NEW)).toMatchObject({ state: 'active', provider_ref: 'sub_old' });
  });
});

describe('a pointer with no conversion', () => {
  it('leaves what they had where it is, and never takes it along', async () => {
    await subscribes();
    await spend(OLD, 40);
    const before = everything();
    await tell('point', 'team_z');
    expect(everything()).toEqual(before);
    expect((await entitlement(OLD)).tier).toBe('free');
    expect(await entitlement(NEW)).toMatchObject({ tier: 'pro' });
    expect(await spend(NEW)).toMatchObject({ used: 41, tier: 'pro' });
    expect(await spend(OLD)).toMatchObject({ used: 1, tier: 'free' });
    // Converted later, it is the space made for her that has it, and hers is still the other.
    await tell('convert', 'team_z');
    expect(row(NEW)?.provider_ref).toBe('sub_a');
    expect(await spend(OLD)).toMatchObject({ used: 2, tier: 'free' });
  });

  it('makes a new account’s space an ordinary one at once, with nothing to move', async () => {
    await tell('point');
    await spend(OLD, 2);
    expect(rows('SELECT owner, used FROM spend_counters')).toEqual([{ owner: NEW, used: 2 }]);
  });
});

describe('who runs a converted space’s billing', () => {
  it('is any admin, as accounts has them now, while a My Work not converted is its owner’s alone', async () => {
    const bea = () => as('user_bea', '/checkout', { owner: NEW, returnTo: BACK });
    expect((await bea()).body.error).toBe('not_team_admin');
    await tell('convert');
    expect((await bea()).status).toBe(200);
    expect((await as('user_cy', '/checkout', { owner: NEW, returnTo: BACK })).status).toBe(403);
    // Its creator too, once another admin has made her a member.
    accounts.state.teams.my_user_ada![0]!.role = 'member';
    for (const owner of [OLD, NEW])
      expect((await as('user_ada', '/checkout', { owner, returnTo: BACK })).body.error).toBe(
        'not_team_admin',
      );
    const form = stripe.callsTo('POST', '/checkout/sessions')[0]!.form;
    expect(form.get('metadata[owner]')).toBe(NEW);
    expect(form.get('subscription_data[description]')).toBe('Pro: Ada’s Space');
  });

  it('shows it as her own to her, once, and as any space to the rest', async () => {
    const me = async (user: string, role?: string) =>
      (await as<MeResponse>(user, '/me', undefined, role)).body;
    const view = async (user: string, scope: string, role?: string) =>
      (await as<OwnerView>(user, `/owner?scope=${scope}`, undefined, role)).body;
    await subscribes();
    for (const converted of [false, true]) {
      if (converted) await tell('convert');
      const ada = await me('user_ada');
      expect(ada.teams).toEqual([]);
      expect(ada.personal).toMatchObject({ owner: NEW, tier: 'pro', amount: 18, members: 3 });
      expect((await me('user_bea')).teams).toMatchObject([
        {
          owner: NEW,
          tier: 'pro',
          role: converted ? 'admin' : 'member',
          amount: converted ? 18 : null,
        },
      ]);
      for (const scope of [OLD, NEW])
        expect(await view('user_ada', scope)).toMatchObject({
          owner: scope,
          own: true,
          action: 'manage',
        });
      expect(await view('user_bea', NEW)).not.toHaveProperty('own');
      const alone = await as<{ team: object }>('user_ada', '/team?id=my_user_ada');
      expect(alone.body.team).toMatchObject({ teamId: 'my_user_ada', tier: 'pro' });
    }
    expect((await me('user_ada')).personal).toMatchObject({
      name: 'Ada’s Space',
      role: 'admin',
      payer: { who: 'you', manage: true },
    });
    // As a member of it she still pays, so she still sees what.
    expect((await me('user_ada', 'member')).personal).toMatchObject({ role: 'member', amount: 18 });
    expect((await view('user_ada', NEW, 'member')).action).toBe('ask_admin');
  });
});

describe('an account that closes', () => {
  const closes = (...owners: string[]) =>
    call(db.env, '/owners-gone', { method: 'POST', body: JSON.stringify({ owners }) });
  const status = () => stripe.state.subscriptions.get('sub_a')!.status;

  it('ends what a My Work paid for', async () => {
    await subscribes();
    standings = { [OLD]: 'gone', [NEW]: 'unknown' };
    await closes(OLD, NEW);
    expect(status()).toBe('canceled');
    expect(row(OLD)?.state).toBe('ended');
  });

  it('ends it where the space it made was not converted here yet', async () => {
    await subscribes();
    standings = { [OLD]: 'gone', [NEW]: 'gone' };
    await closes(NEW);
    expect(status()).toBe('canceled');
  });

  it('ends a converted space’s that closed with it, whatever name Stripe had for it', async () => {
    await subscribes();
    stripe.state.down = true;
    await tell('convert');
    stripe.state.down = false;
    standings = { [OLD]: 'gone', [NEW]: 'gone' };
    await closes(OLD);
    expect(status()).toBe('canceled');
    expect(row(NEW)?.state).toBe('ended');
  });

  it('leaves one that outlives it, converted or not, and stops the card that went', async () => {
    for (const converted of [true, false]) {
      await subscribes(`sub_${converted}`);
      if (converted) await tell('convert');
      standings = { [OLD]: 'gone' };
      const people = accounts.state.teams.my_user_ada!;
      accounts.state.teams.my_user_ada = people.filter(({ userId }) => userId !== 'user_ada');
      await closes(OLD, NEW);
      const sub = stripe.state.subscriptions.get(`sub_${converted}`)!;
      expect(sub.status).toBe('active');
      expect(row(NEW)?.state).not.toBe('ended');
      await on(Date.now() + HOUR);
      expect(sub).toMatchObject({ status: 'active', cancel_at_period_end: true });
      expect((await entitlement(NEW)).tier).toBe('pro');
      accounts.state.teams.my_user_ada = people;
      for (const table of [...TABLES, 'own_spaces', 'own_space_undo', 'own_space_stripe'])
        db.sql.exec(`DELETE FROM ${table}`);
    }
  });

  it('changes nothing while accounts can’t say whether the space is still here', async () => {
    await subscribes();
    standings = { [OLD]: 'gone', [NEW]: 'what' };
    await closes(OLD);
    expect(status()).toBe('active');
    expect(row(OLD)?.state).toBe('active');
  });
});

describe('someone taken out of the space made for them, before this service hears of it', () => {
  it('is shown the space their token says is theirs, and nothing of the one they are out of', async () => {
    await subscribes();
    await tell('convert');
    const bearer = await keys.token('user_ada', {
      email: 'user_ada@example.com',
      teams: [{ id: 'team_z', name: 'Ada’s New Space', role: 'admin', own: true }],
    });
    const read = async <T>(path: string) =>
      (await (await call(db.env, path, fromPage(bearer))).json()) as T;
    const { personal, teams } = await read<MeResponse>('/me');
    expect(personal).toMatchObject({ owner: 't:team_z', name: 'Ada’s New Space', tier: 'free' });
    expect(personal).not.toHaveProperty('payer');
    expect(teams).toEqual([]);
    // Her own is that one by either name, and the other is a space she isn't in.
    for (const scope of [OLD, 't:team_z'])
      expect(await read<OwnerView>(`/owner?scope=${scope}`)).toMatchObject({
        owner: scope,
        tier: 'free',
        action: 'upgrade',
        own: true,
      });
    const other = await read<OwnerView>(`/owner?scope=${NEW}`);
    expect(other).toMatchObject({ tier: null, action: 'none' });
    // What she buys is for hers.
    accounts.state.teams.team_z = [{ userId: 'user_ada', role: 'admin' }];
    const bought = fromPage(bearer, { owner: OLD, returnTo: BACK });
    expect((await call(db.env, '/checkout', bought)).status).toBe(200);
    const { form } = stripe.callsTo('POST', '/checkout/sessions').at(-1)!;
    expect(form.get('metadata[owner]')).toBe('t:team_z');
  });
});

describe('a space put back with another admin’s card on it', () => {
  const nudge = (user: string) =>
    call(db.env, '/owners-gone', { method: 'POST', body: JSON.stringify({ people: [user] }) });
  const leaves = (user: string) => {
    const people = accounts.state.teams.my_user_ada!;
    accounts.state.teams.my_user_ada = people.filter(({ userId }) => userId !== user);
    accounts.state.left.my_user_ada = [{ userId: user, at: Date.now() }];
    return nudge(user);
  };

  it('stops that card when they leave, and its person pays as nobody else’s customer', async () => {
    accounts.state.names = { user_bea: 'Bea Lee' };
    await tell('convert');
    stripe.complete(await opens('user_bea', NEW), { id: 'sub_b' });
    await hears('sub_b', 'checkout.session.completed');
    await tell('put_back');
    expect(row(OLD)?.provider_ref).toBe('sub_b');
    const payer = async () => (await as<MeResponse>('user_ada', '/me')).body.personal.payer;
    expect(await payer()).toMatchObject({ who: 'other', name: 'Bea Lee', manage: false });
    vi.setSystemTime(START + DAY);
    await leaves('user_bea');
    expect(row(OLD)).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(accounts.state.notices.map(({ kind, owner }) => [kind, owner])).toEqual([
      ['stopped', NEW],
      ['card_needed', NEW],
    ]);
    expect(await payer()).toMatchObject({ left: true, addCard: true });
    await opens('user_ada', OLD);
    const { form } = stripe.callsTo('POST', '/checkout/sessions').at(-1)!;
    expect(form.get('customer')).toBeNull();
    expect(form.get('customer_email')).toBe('user_ada@example.com');
    await on(MONTH + 40 * DAY);
    expect(stripe.state.charges.filter(({ customer }) => customer === 'cus_sub_b')).toHaveLength(1);
  });

  it('closes the checkout they had open when they leave', async () => {
    await tell('convert');
    const session = await opens('user_bea', NEW);
    await tell('put_back');
    await leaves('user_bea');
    expect(stripe.state.sessions.get(session)!.status).toBe('expired');
  });
});

describe('the call itself', () => {
  const asked = (body: unknown, app = 'liveworkspace.app', key = 'lw-key') =>
    asApp(db.env, '/own-space', body, app, key);
  const good = { personId: 'user_ada', ownSpaceId: 'my_user_ada', op: 'count' };

  it('is accounts’ alone, and well formed', async () => {
    expect((await asked(good)).status).toBe(200);
    expect((await asked(good, 'livediagram.app', 'ld-key')).status).toBe(404);
    expect((await asked(good, 'liveworkspace.app', 'ld-key')).status).toBe(401);
    for (const bad of [
      null,
      {},
      { ...good, op: 'delete' },
      { ...good, personId: 'a b' },
      { ...good, ownSpaceId: '' },
      { ...good, ownSpaceId: 'my_user_bea' },
      { ...good, personId: 'guest_1', ownSpaceId: 'my_guest_1' },
    ])
      expect((await asked(bad)).status, JSON.stringify(bad)).toBe(400);
  });

  it('refuses a guest everywhere: no plan, no meter, no checkout, and nothing from Stripe', async () => {
    for (const owner of ['p:guest_1', 't:my_guest_1']) {
      expect((await asApp(db.env, '/entitlement', { owner })).status).toBe(400);
      const spent = await asApp(db.env, '/spend', { owner, meter: 'aiCredits', amount: 1 });
      expect(spent.status).toBe(400);
      expect((await publish(owner, 'plan_1')).status).toBe(400);
      for (const path of ['/checkout', '/portal', '/team-request'])
        expect((await as('user_ada', path, { owner, returnTo: BACK })).status, path).toBe(400);
      expect((await as('user_ada', `/owner?scope=${owner}`)).status).toBe(400);
      stripe.put(stripeSub(owner as typeof OLD, START));
      await hears('sub_1');
    }
    expect((await as('user_ada', '/team?id=my_guest_1')).status).toBe(400);
    expect(ownersIn()).toEqual([]);
  });
});
