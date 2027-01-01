// Whose card pays (subscription.md "Whose card pays"), through the Worker's own doors: the checkout, Stripe's webhook,
// accounts' nudge and the hourly sweep, against a Stripe that bills as time passes. What is checked is the money: whose
// card was charged, how much and when, long after the person left.
import {
  GRACE_MS,
  organisationScope,
  type MeResponse,
  type RedirectResponse,
  type SpacePayer,
} from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, webhookInit } from '../billing/stripe/test-stripe';
import { forgetMembers } from '../seats';
import { readSubscription } from '../subscriptions/store';
import { liveUntil } from '../subscriptions/state';
import { sweepSubscriptions } from '../sweep';
import { accountsStub, call, DAY, fromPage, signer, type Signer } from '../test-kit';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { tellAboutLeavers } from './notices';
import { readPayer } from './store';

const START = Date.UTC(2027, 0, 10, 12);
/** A month on from START: the first renewal. */
const MONTH = Date.UTC(2027, 1, 10, 12);
const HOUR = DAY / 24;
const TEAM = 't:team_1' as const;
const BACK = 'https://www.liveworkspace.app/explorer?settings=subscription';

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let db: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
let accounts: ReturnType<typeof accountsStub>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
  forgetMembers();
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  accounts = accountsStub(keys, {
    team_1: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
      { userId: 'user_cy' },
    ],
  });
  accounts.state.names = { user_ada: 'Ada Byron', user_bea: 'Bea Lee' };
  db = testDb({ ...keys.env, ...accounts.env, ...STRIPE_ENV, ENVIRONMENT: 'production' });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const people = () => accounts.state.teams.team_1!;
const leave = (userId: string) => {
  accounts.state.teams.team_1 = people().filter((person) => person.userId !== userId);
  (accounts.state.left.team_1 ??= []).push({ userId, at: Date.now() });
};
const join = (userId: string, role: 'admin' | 'member' = 'member') =>
  people().push({ userId, role });
const token = (user: string, role: string | null = 'admin') =>
  keys.token(user, {
    email: `${user}@example.com`,
    teams: role ? [{ id: 'team_1', name: 'Garden', role }] : [],
  });
const post = async (user: string, path: string, role?: string, owner: string = TEAM) =>
  call(db.env, path, fromPage(await token(user, role), { owner, returnTo: BACK }));

/** Presses the button that opens a checkout, and answers its session's id. */
async function opens(user: string, owner: string = TEAM): Promise<string> {
  const res = await post(user, '/checkout', 'admin', owner);
  expect(res.status, await res.clone().text()).toBe(200);
  return ((await res.json()) as RedirectResponse).url.split('/').at(-1)!;
}
/** Stripe's word that something changed about a subscription. */
const hears = async (id: string, type = 'customer.subscription.updated') =>
  call(
    db.env,
    '/stripe/webhook',
    await webhookInit(
      type === 'checkout.session.completed'
        ? { type, object: { subscription: id } }
        : { type, object: { id } },
      Date.now(),
    ),
  );
/** Opens a checkout and pays it. */
async function pays(user: string, id: string, owner: string = TEAM) {
  stripe.complete(await opens(user, owner), { id });
  expect((await hears(id, 'checkout.session.completed')).status).toBe(200);
}
/** Accounts' nudge about these people. */
const nudge = (...named: string[]) =>
  call(db.env, '/owners-gone', {
    method: 'POST',
    body: JSON.stringify({ people: named }),
  });
/** Time moves on, Stripe bills whatever it would, and the sweep runs each hour asked for. */
async function on(to: number) {
  vi.setSystemTime(to);
  forgetMembers();
  stripe.advance(to);
  await sweepSubscriptions(db.env, to);
}
const row = (owner: typeof TEAM | `o:${string}` = TEAM) =>
  readSubscription(db.env.SUBSCRIPTION_DB, owner);
const payer = (id: string) => readPayer(db.env.SUBSCRIPTION_DB, id);
const charged = (customer: string) =>
  stripe.state.charges.filter((charge) => charge.customer === customer);
const sent = () => accounts.state.notices.map((notice) => `${notice.kind} ${notice.payer}`);
/** What someone's Settings reads of the space. */
async function sees(user: string, role = 'admin') {
  const res = await call(db.env, '/me', fromPage(await token(user, role)));
  return ((await res.json()) as MeResponse).teams[0]!;
}
const shown = async (user: string, role?: string): Promise<SpacePayer | undefined> =>
  (await sees(user, role)).payer;

describe('someone pays, leaves, and nobody takes over', () => {
  it('never charges them again: Pro runs out with the month they paid for, and each is told once', async () => {
    await pays('user_ada', 'sub_a');
    expect(charged('cus_sub_a')).toEqual([{ customer: 'cus_sub_a', amount: 1800, at: START }]);
    expect(await payer('sub_a')).toMatchObject({ account: 'user_ada', customer: 'cus_sub_a' });

    vi.setSystemTime(START + 5 * DAY);
    leave('user_ada');
    expect((await nudge('user_ada')).status).toBe(202);
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(stripe.state.subscriptions.get('sub_a')).toMatchObject({ cancel_at_period_end: true });
    expect(await payer('sub_a')).toMatchObject({ left_at: Date.now(), stopped_at: Date.now() });
    expect(accounts.state.notices).toEqual([
      { kind: 'stopped', owner: TEAM, payer: 'user_ada', endsAt: MONTH, paidUntilThen: true },
      { kind: 'card_needed', owner: TEAM, payer: 'user_ada', endsAt: MONTH, paidUntilThen: true },
    ]);

    // Nudged again, swept again, told of it again: the same, and nobody is written to twice.
    await nudge('user_ada');
    await hears('sub_a');
    await on(START + 6 * DAY);
    expect(sent()).toHaveLength(2);
    // A week before it ends, the admins are reminded, once.
    await on(MONTH - 7 * DAY);
    await on(MONTH - 6 * DAY);
    expect(sent()).toEqual(['stopped user_ada', 'card_needed user_ada', 'reminder user_ada']);

    await on(MONTH - HOUR);
    expect((await row())?.state).toBe('cancelling');
    await on(MONTH + HOUR);
    expect(await row()).toMatchObject({ state: 'ended', ended_at: MONTH });
    await on(MONTH + 90 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect((await payer('sub_a'))?.over_at).not.toBeNull();
    expect(sent()).toHaveLength(3);
  });

  it('is found by the hourly sweep when the nudge is lost', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    await on(START + HOUR);
    expect((await row())?.state).toBe('cancelling');
    await on(MONTH + DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('asks for a card and reminds in one email when less than a week is left', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    await on(MONTH - 3 * DAY);
    await on(MONTH - 2 * DAY);
    expect(sent()).toEqual(['stopped user_ada', 'card_needed user_ada']);
  });

  it('bills them for no seat added before or after they left', async () => {
    await pays('user_ada', 'sub_a');
    for (const id of ['user_dee', 'user_eve']) join(id);
    await on(START + DAY);
    expect(stripe.state.items).toHaveLength(1);
    leave('user_ada');
    await nudge('user_ada');
    expect(stripe.state.items).toEqual([]);
    for (const id of ['user_fox', 'user_gus']) join(id);
    await on(START + 3 * DAY);
    expect(stripe.state.items).toEqual([]);
    expect((await row())?.seats).toBe(5);
    await on(MONTH + 30 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('still bills nothing when its key may not delete what is waiting: the last invoice is voided', async () => {
    await pays('user_ada', 'sub_a');
    join('user_dee');
    await on(START + DAY);
    stripe.state.forbidden = ['DELETE /invoiceitems'];
    leave('user_ada');
    await nudge('user_ada');
    expect((await payer('sub_a'))?.stopped_at).not.toBeNull();
    await on(MONTH + 30 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect(stripe.state.invoices.map((bill) => bill.status)).toEqual(['void']);
  });

  it('stops the retries of a renewal that failed, and leaves the space its grace', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.declines.add('cus_sub_a');
    vi.setSystemTime(MONTH + 2 * HOUR);
    stripe.advance(MONTH + 2 * HOUR);
    await hears('sub_a', 'customer.subscription.updated');
    const failed = await row();
    expect(failed).toMatchObject({ state: 'past_due', grace_end: Date.now() + GRACE_MS });
    leave('user_ada');
    await nudge('user_ada');
    expect(stripe.state.subscriptions.get('sub_a')?.status).toBe('canceled');
    expect(stripe.state.invoices.map((bill) => bill.status)).toEqual(['void']);
    const stopped = await row();
    expect(stopped?.state).toBe('cancelling');
    expect(liveUntil(stopped!)).toBe(liveUntil(failed!));
    // Stripe's word on the cancel, late: the promise stands.
    await hears('sub_a', 'customer.subscription.deleted');
    expect((await row())?.state).toBe('cancelling');
    // The card would work again by now.
    stripe.state.declines.clear();
    await on(liveUntil(failed!) + HOUR);
    expect((await row())?.state).toBe('ended');
    await on(MONTH + 60 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('stops a renewal caught between its bill being drawn up and paid', async () => {
    await pays('user_ada', 'sub_a');
    const during = MONTH + HOUR / 2;
    vi.setSystemTime(during);
    stripe.advance(during);
    await hears('sub_a');
    expect(stripe.state.invoices.map((bill) => bill.status)).toEqual(['draft']);
    leave('user_ada');
    await nudge('user_ada');
    expect((await row())?.state).toBe('cancelling');
    expect(liveUntil((await row())!)).toBe(during + GRACE_MS);
    await on(during + GRACE_MS + HOUR);
    expect((await row())?.state).toBe('ended');
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('leaves the day alone for one they had cancelled already', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = true;
    await hears('sub_a');
    expect(accounts.state.notices).toEqual([]);
    leave('user_ada');
    await nudge('user_ada');
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(sent()).toEqual(['stopped user_ada', 'card_needed user_ada']);
  });

  it('does not start again because they come back, or because a billing page was left open', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    await nudge('user_ada');
    join('user_ada', 'admin');
    await on(START + 2 * DAY);
    expect((await row())?.state).toBe('cancelling');
    expect(await shown('user_ada')).toMatchObject({
      who: 'you',
      left: true,
      manage: false,
      addCard: true,
    });
    expect((await post('user_ada', '/portal')).status).toBe(403);
    // Resumed at Stripe all the same: stopped again as soon as Stripe says so, and by the sweep if it never does.
    for (const heard of [true, false]) {
      stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = false;
      if (heard) await hears('sub_a');
      else await on(START + 4 * DAY);
      expect(stripe.state.subscriptions.get('sub_a')?.cancel_at_period_end).toBe(true);
    }
    await on(MONTH + 30 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('goes on charging someone who is only no longer an admin, and lets them stop it', async () => {
    await pays('user_ada', 'sub_a');
    people()[0]!.role = 'member';
    await nudge('user_ada');
    await on(START + DAY);
    expect((await row())?.state).toBe('active');
    expect(accounts.state.notices).toEqual([]);
    expect(await sees('user_ada', 'member')).toMatchObject({
      role: 'member',
      amount: 18,
      periodEnd: MONTH,
      payer: { who: 'you', manage: true, addCard: false },
    });
    const opened = await post('user_ada', '/portal', 'member');
    expect(((await opened.json()) as RedirectResponse).url).toContain('cus_sub_a');
  });
});

describe('Stripe or accounts failing', () => {
  it('stops nothing on the nudge alone, whatever accounts answers but gone', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    for (const answer of [
      () => Response.json({ payers: ['unknown'] }),
      () => Response.json({ payers: [true] }),
      () => Response.json({ payers: [] }),
      () => Response.json({ payers: ['gone'] }, { status: 503 }),
      () => new Response('<html>'),
      () => Promise.reject(new Error('timed out')),
    ]) {
      accounts.state.standing = answer;
      await nudge('user_ada');
      expect((await row())?.state).toBe('active');
    }
    accounts.state.standing = null;
    // A forged one, from the internet or about someone still there, does nothing either.
    const forged = await call(db.env, '/owners-gone', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '203.0.113.9' },
      body: JSON.stringify({ people: ['user_ada'] }),
    });
    expect(forged.status).toBe(404);
    expect((await nudge('user_bea')).status).toBe(202);
    expect((await row())?.state).toBe('active');
  });

  it('tells nobody until Stripe has confirmed it, and tries again each hour', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    stripe.state.down = true;
    await nudge('user_ada');
    expect(await payer('sub_a')).toMatchObject({ left_at: START, stopped_at: null });
    expect(sent()).toEqual([]);
    await on(START + HOUR);
    expect(sent()).toEqual([]);
    stripe.state.down = false;
    await on(START + 2 * HOUR);
    expect((await row())?.state).toBe('cancelling');
    expect(sent()).toHaveLength(2);
  });

  it('is not satisfied while an invoice could still be collected', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.declines.add('cus_sub_a');
    stripe.advance(MONTH + 2 * HOUR);
    vi.setSystemTime(MONTH + 2 * HOUR);
    await hears('sub_a');
    leave('user_ada');
    stripe.state.forbidden = ['GET /invoices'];
    await nudge('user_ada');
    expect((await payer('sub_a'))?.stopped_at).toBeNull();
    expect(sent()).toEqual([]);
    stripe.state.forbidden = [];
    await on(MONTH + 3 * HOUR);
    expect((await payer('sub_a'))?.stopped_at).not.toBeNull();
  });

  it('sends an email again only when accounts says nobody was sent it', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    accounts.state.notice = () => new Response(null, { status: 502 });
    await nudge('user_ada');
    expect(sent()).toHaveLength(2);
    accounts.state.notice = () => Promise.reject(new Error('lost'));
    await on(START + HOUR);
    expect(sent()).toHaveLength(4);
    accounts.state.notice = () => Response.json({ sent: 1 });
    await on(START + 2 * HOUR);
    expect(sent()).toHaveLength(4);
  });

  it('says loudly why accounts refuses every email, and sends them once it no longer does', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    accounts.state.notice = () => Response.json({ error: 'not_allowed' }, { status: 403 });
    await nudge('user_ada');
    await on(START + HOUR);
    expect(sent()).toHaveLength(4);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringMatching(/ACCOUNTS_CLIENT_ID names a client that belongs to an app/),
      { kind: 'stopped' },
    );
    expect(await payer('sub_a')).toMatchObject({ told_payer_at: null, told_admins_at: null });
    accounts.state.notice = () => Response.json({ sent: 1 });
    await on(START + 2 * HOUR);
    await on(START + 3 * HOUR);
    expect(sent().slice(4)).toEqual(['stopped user_ada', 'card_needed user_ada']);
  });

  it('never sends one twice, when two runs find it due at once', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    accounts.state.notice = () => new Response(null, { status: 502 });
    await nudge('user_ada');
    accounts.state.notices.length = 0;
    accounts.state.notice = () => Response.json({ sent: 1 });
    await Promise.all([0, 1, 2].map(() => tellAboutLeavers(db.env, START)));
    expect(sent().sort()).toEqual(['card_needed user_ada', 'stopped user_ada']);
  });

  /** This many people each pay for a space of their own, each a day after the last. */
  async function manyPay(count: number) {
    for (let i = 0; i < count; i++) {
      vi.setSystemTime(START + i * HOUR);
      accounts.state.teams[`many_${i}`] = [{ userId: `user_${i}`, role: 'admin' }];
      const t = await keys.token(`user_${i}`, {
        teams: [{ id: `many_${i}`, name: 'M', role: 'admin' }],
      });
      const res = await call(
        db.env,
        '/checkout',
        fromPage(t, { owner: `t:many_${i}`, returnTo: BACK }),
      );
      const session = ((await res.json()) as RedirectResponse).url.split('/').at(-1)!;
      stripe.complete(session, { id: `sub_${i}` });
      await hears(`sub_${i}`, 'checkout.session.completed');
    }
  }
  const manyLeave = (ids: readonly number[], recorded: boolean) => {
    for (const i of ids) {
      accounts.state.teams[`many_${i}`] = [];
      if (recorded)
        accounts.state.left[`many_${i}`] = [{ userId: `user_${i}`, at: START + 12 * HOUR }];
    }
  };
  const stopped = () =>
    [...stripe.state.subscriptions.values()]
      .filter((s) => s.cancel_at_period_end)
      .map((s) => s.id)
      .sort();
  const upTo = (count: number) => [...Array(count).keys()];

  describe('the safety stop', () => {
    it('acts on none of many gone at once that accounts holds no record of, however long it goes on', async () => {
      await manyPay(6);
      manyLeave(upTo(6), false);
      for (const hour of [20, 21, 22]) await on(START + hour * HOUR);
      expect(stopped()).toEqual([]);
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('too many payers read as gone at once'),
        { gone: 6, asked: 6, stopping: 0 },
      );
      expect(await payer('sub_0')).toMatchObject({ held_at: START + 20 * HOUR, left_at: null });
      // The database put right: they are here after all, and nothing is held.
      for (const i of upTo(6))
        accounts.state.teams[`many_${i}`] = [{ userId: `user_${i}`, role: 'admin' }];
      await on(START + 23 * HOUR);
      expect((await payer('sub_0'))?.held_at).toBeNull();
      expect(stopped()).toEqual([]);
    });

    it('lets those on record through a few a run, the soonest to renew first, until all are stopped', async () => {
      await manyPay(14);
      manyLeave(upTo(12), true);
      await on(START + 20 * HOUR);
      expect(stopped()).toEqual(['sub_0', 'sub_1', 'sub_2', 'sub_3', 'sub_4']);
      expect((await payer('sub_5'))?.held_at).toBe(START + 20 * HOUR);
      await on(START + 21 * HOUR);
      expect(stopped()).toHaveLength(10);
      await on(START + 22 * HOUR);
      expect(stopped()).toHaveLength(12);
      await on(MONTH + 40 * DAY);
      // Nobody who left was charged twice; the two who stayed were.
      for (const i of upTo(14))
        expect(charged(`cus_sub_${i}`), `user_${i}`).toHaveLength(i < 12 ? 1 : 3);
      expect((await payer('sub_5'))?.held_at).toBeNull();
    });

    it('holds those with no record while those with one go through beside them', async () => {
      await manyPay(9);
      manyLeave([0, 1], true);
      manyLeave([2, 3, 4, 5, 6, 7], false);
      await on(START + 20 * HOUR);
      await on(START + 21 * HOUR);
      expect(stopped()).toEqual(['sub_0', 'sub_1']);
      // Somebody who leaves today is asked about alone.
      manyLeave([8], true);
      await nudge('user_8');
      expect(stopped()).toEqual(['sub_0', 'sub_1', 'sub_8']);
    });

    it('believes few, or a small part of many, on accounts’ word alone', async () => {
      await manyPay(13);
      manyLeave(upTo(6), false);
      await on(START + 20 * HOUR);
      expect(stopped()).toHaveLength(6);
    });

    it('counts people, not spaces: one who paid for many and went is one', async () => {
      await manyPay(6);
      db.sql.exec(`UPDATE subscription_payers SET account = 'user_0'`);
      manyLeave(upTo(6), false);
      await on(START + 20 * HOUR);
      expect(stopped()).toHaveLength(6);
    });

    it('does not count those accounts can’t answer for as people still here', async () => {
      await manyPay(14);
      manyLeave(upTo(6), false);
      for (const i of upTo(14).slice(6)) delete accounts.state.teams[`many_${i}`];
      await on(START + 20 * HOUR);
      expect(stopped()).toEqual([]);
    });
  });
});

describe('another admin adds a card', () => {
  async function adaLeft(at = START + 5 * DAY) {
    await pays('user_ada', 'sub_a');
    vi.setSystemTime(at);
    leave('user_ada');
    await nudge('user_ada');
  }

  it('keeps Pro with no gap, and charges it first on the day the paid month ends', async () => {
    await adaLeft();
    expect(await shown('user_bea')).toEqual({
      who: 'other',
      name: 'Ada Byron',
      left: true,
      manage: false,
      addCard: true,
      chargedFrom: MONTH,
      cancel: false,
      takenOn: false,
    });
    await pays('user_bea', 'sub_b');
    expect(await row()).toMatchObject({
      provider_ref: 'sub_b',
      state: 'active',
      period_end: MONTH,
      seats: 2,
    });
    expect(await payer('sub_a')).toMatchObject({ replaced_at: Date.now() });
    expect(await shown('user_bea')).toMatchObject({ who: 'you', left: false, manage: true });
    // The old one's late word, and its end, change nothing.
    await hears('sub_a');
    expect((await row())?.provider_ref).toBe('sub_b');
    // Someone joining before the first charge costs nothing for the month already paid for.
    join('user_dee');
    await on(START + 7 * DAY);
    expect((await row())?.seats).toBe(3);
    for (let at = MONTH - 9 * DAY; at < MONTH + 2 * HOUR; at += 12 * HOUR) {
      await on(at);
      expect((await row())?.state).toBe('active');
    }
    await on(MONTH + 2 * HOUR);
    await hears('sub_a', 'customer.subscription.deleted');
    await hears('sub_b');
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect(charged('cus_sub_b')).toEqual([
      { customer: 'cus_sub_b', amount: 1800, at: MONTH + HOUR },
    ]);
    expect(await row()).toMatchObject({ provider_ref: 'sub_b', state: 'active' });
    expect((await row())!.period_end).toBeGreaterThan(MONTH);
    // No reminder: a card was added.
    expect(sent()).toEqual(['stopped user_ada', 'card_needed user_ada']);
  });

  it('gives them a customer of their own, never the last payer’s card or invoices', async () => {
    await adaLeft();
    const session = await opens('user_bea');
    const form = stripe.state.sessions.get(session)!.form!;
    expect(form.get('customer')).toBeNull();
    expect(form.get('customer_email')).toBe('user_bea@example.com');
    stripe.complete(session, { id: 'sub_b' });
    await hears('sub_b', 'checkout.session.completed');
    const opened = await post('user_bea', '/portal');
    expect(((await opened.json()) as RedirectResponse).url).toMatch(/cus_sub_b$/);
    // On record, and reachable by nobody.
    expect((await payer('sub_a'))?.customer).toBe('cus_sub_a');
    expect(stripe.callsTo('POST', '/billing_portal').map((c) => c.form.get('customer'))).toEqual([
      'cus_sub_b',
    ]);
  });

  it('makes one subscription when two admins add a card at once', async () => {
    join('user_eve', 'admin');
    await adaLeft();
    const [first, second] = await Promise.all([opens('user_bea'), opens('user_eve')]);
    const open = [...stripe.state.sessions.values()].filter((s) => s.status === 'open');
    expect(open.map((s) => s.id)).toHaveLength(1);
    expect([first, second]).toContain(open[0]!.id);
    stripe.complete(open[0]!.id, { id: 'sub_b' });
    await hears('sub_b', 'checkout.session.completed');
    const paid = open[0]!.id === first ? 'user_bea' : 'user_eve';
    expect((await post(paid, '/checkout')).status).toBe(409);
  });

  it('leaves one checkout open when another is started as the first is being made', async () => {
    join('user_eve', 'admin');
    await adaLeft();
    let other: string | null = null;
    vi.stubGlobal('fetch', (async (input, init) => {
      const answer = await stripe.fetcher(input, init);
      if (String(input).endsWith('/checkout/sessions') && other === null) {
        other = '';
        other = await opens('user_eve');
      }
      return answer;
    }) as typeof fetch);
    const mine = await opens('user_bea');
    const open = [...stripe.state.sessions.values()].filter((s) => s.status === 'open');
    expect(open.map((s) => s.id)).toEqual([mine]);
    expect(other).not.toBe(mine);
  });

  it('cancels a second one paid all the same, before it is charged', async () => {
    join('user_eve', 'admin');
    await adaLeft();
    const bea = await opens('user_bea');
    // Both checkouts somehow open at once.
    const eve = await opens('user_eve');
    stripe.state.sessions.get(bea)!.status = 'open';
    stripe.complete(bea, { id: 'sub_b' });
    stripe.complete(eve, { id: 'sub_e' });
    await hears('sub_b', 'checkout.session.completed');
    await hears('sub_e', 'checkout.session.completed');
    await on(MONTH + 2 * HOUR);
    expect((await row())?.provider_ref).toBe('sub_b');
    expect(charged('cus_sub_e')).toEqual([]);
    expect(charged('cus_sub_b')).toHaveLength(1);
  });

  it('is charged at once in grace, when there is no paid month left', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.declines.add('cus_sub_a');
    vi.setSystemTime(MONTH + 2 * HOUR);
    stripe.advance(MONTH + 2 * HOUR);
    await hears('sub_a');
    leave('user_ada');
    await nudge('user_ada');
    await pays('user_bea', 'sub_b');
    expect(charged('cus_sub_b')).toEqual([{ customer: 'cus_sub_b', amount: 1200, at: Date.now() }]);
    expect(await row()).toMatchObject({ provider_ref: 'sub_b', state: 'active' });
  });

  it('is never charged before the paid month ends, even in its last minutes', async () => {
    await adaLeft();
    vi.setSystemTime(MONTH - 5 * 60_000);
    await pays('user_bea', 'sub_b');
    expect(charged('cus_sub_b')).toEqual([]);
    await on(MONTH + 6 * HOUR);
    expect(charged('cus_sub_b')).toHaveLength(1);
    expect(charged('cus_sub_b')[0]!.at).toBeGreaterThan(MONTH);
  });

  it('can be left in turn: the second payer is never charged at all, and Pro still runs its month', async () => {
    await adaLeft();
    await pays('user_bea', 'sub_b');
    join('user_eve', 'admin');
    leave('user_bea');
    await nudge('user_bea');
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    await on(MONTH + 40 * DAY);
    expect(charged('cus_sub_b')).toEqual([]);
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect((await row())?.state).toBe('ended');
  });

  it('may be the same person, back again, with their own customer', async () => {
    await adaLeft();
    join('user_ada', 'admin');
    await pays('user_ada', 'sub_a2');
    expect(stripe.state.subscriptions.get('sub_a2')?.customer).toBe('cus_sub_a');
    expect(charged('cus_sub_a')).toHaveLength(1);
    await on(MONTH + 2 * HOUR);
    expect(charged('cus_sub_a')).toHaveLength(2);
    expect((await row())?.state).toBe('active');
  });

  it('is for one set to end, whoever ended it, never for the one who ended it', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = true;
    await hears('sub_a');
    // The one who cancelled resumes in their billing page instead.
    expect((await post('user_ada', '/checkout')).status).toBe(409);
    await pays('user_bea', 'sub_b');
    // Resumed at Stripe after all: it is no longer the space's, and is stopped again.
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = false;
    await hears('sub_a');
    expect(stripe.state.subscriptions.get('sub_a')?.cancel_at_period_end).toBe(true);
    await on(MONTH + DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect(charged('cus_sub_b')).toHaveLength(1);
  });
});

describe('a checkout open as someone leaves', () => {
  it('is closed at once', async () => {
    const session = await opens('user_ada');
    leave('user_ada');
    await nudge('user_ada');
    expect(stripe.state.sessions.get(session)?.status).toBe('expired');
  });

  it('is left open for someone still an admin', async () => {
    const session = await opens('user_ada');
    await nudge('user_ada');
    expect(stripe.state.sessions.get(session)?.status).toBe('open');
  });

  it('paid in that moment, is charged for the month it paid for and no other', async () => {
    const session = await opens('user_ada');
    leave('user_ada');
    stripe.complete(session, { id: 'sub_a' });
    await hears('sub_a', 'checkout.session.completed');
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    await on(MONTH + 40 * DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });
});

describe('who may open the billing page', () => {
  it('is the payer alone: the other admins see who pays, and members nothing', async () => {
    await pays('user_ada', 'sub_a');
    const refused = await post('user_bea', '/portal');
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'not_payer' });
    expect(await shown('user_bea')).toEqual({
      who: 'other',
      name: 'Ada Byron',
      left: false,
      manage: false,
      addCard: true,
      chargedFrom: MONTH,
      cancel: true,
      takenOn: false,
    });
    expect((await post('user_cy', '/portal', 'member')).status).toBe(403);
    const cy = await sees('user_cy', 'member');
    expect(cy.payer).toBeUndefined();
    expect(cy.amount).toBeNull();
    // Whose token still says they are in it, though they left.
    leave('user_ada');
    expect((await post('user_ada', '/portal')).status).toBe(403);
    accounts.state.down = true;
    expect((await post('user_ada', '/portal')).status).toBe(503);
  });

  it('has no name for someone whose account is closed', async () => {
    await pays('user_ada', 'sub_a');
    leave('user_ada');
    delete accounts.state.names.user_ada;
    await nudge('user_ada');
    expect(await shown('user_bea')).toMatchObject({ who: 'other', name: null, left: true });
  });
});

describe('someone who cancels', () => {
  it('is billed for no seat change left waiting, as they are told', async () => {
    await pays('user_ada', 'sub_a');
    join('user_dee');
    await on(START + DAY);
    expect(stripe.state.items).toHaveLength(1);
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = true;
    await hears('sub_a');
    expect(stripe.state.items).toEqual([]);
    join('user_eve');
    await on(START + 2 * DAY);
    expect(stripe.state.items).toEqual([]);
    await on(MONTH + DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('is not tried again for a renewal that failed, until they resume', async () => {
    await pays('user_ada', 'sub_a');
    stripe.state.declines.add('cus_sub_a');
    vi.setSystemTime(MONTH + 2 * HOUR);
    stripe.advance(MONTH + 2 * HOUR);
    const sub = stripe.state.subscriptions.get('sub_a')!;
    sub.cancel_at_period_end = true;
    await hears('sub_a');
    expect(stripe.state.invoices[0]).toMatchObject({ status: 'open', auto_advance: false });
    sub.cancel_at_period_end = false;
    await hears('sub_a');
    expect(stripe.state.invoices[0]).toMatchObject({ status: 'open', auto_advance: true });
  });

  it('logs, and still answers Stripe, when its key may not', async () => {
    await pays('user_ada', 'sub_a');
    join('user_dee');
    await on(START + DAY);
    stripe.state.forbidden = ['DELETE /invoiceitems'];
    stripe.state.subscriptions.get('sub_a')!.cancel_at_period_end = true;
    expect((await hears('sub_a')).status).toBe(200);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('may still be billed'),
      expect.anything(),
    );
  });
});

/** Organisation North, which pays for the team. */
function northAtAccounts() {
  const inner = accounts.env.ACCOUNTS!.fetch;
  accounts.env.ACCOUNTS!.fetch = db.env.ACCOUNTS!.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input as Request).url;
    if (url.endsWith('/organisations/event')) return Response.json({ ok: true });
    if (!url.endsWith('/organisations/read')) return inner(input, init);
    return Response.json({
      organisation: { id: 'org_1', name: 'North' },
      admins: accounts.state.organisationAdmins.org_1,
      teams: [{ id: 'team_1', name: 'Garden', members: people().length, seats: people().length }],
      seats: people().length,
    });
  };
}

describe('an organisation’s subscription', () => {
  it('is stopped the same way when the admin whose card it is stops being one', async () => {
    const owner = organisationScope('org_1');
    accounts.state.organisationAdmins.org_1 = ['user_ada', 'user_bea'];
    northAtAccounts();
    await pays('user_ada', 'sub_o', owner);
    expect(await row(TEAM)).toMatchObject({ provider: 'organisation', state: 'active' });
    // A member of one of its spaces going, its payer included, touches nothing.
    leave('user_ada');
    await nudge('user_ada', 'user_cy');
    expect((await row(owner))?.state).toBe('active');
    accounts.state.organisationAdmins.org_1 = ['user_bea'];
    await nudge('user_ada');
    expect(await row(owner)).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(await row(TEAM)).toMatchObject({ provider: 'organisation', state: 'cancelling' });
    expect(accounts.state.notices.map((n) => n.owner)).toEqual([owner, owner]);
    const view = await call(db.env, '/organisation?id=org_1', fromPage(await token('user_bea')));
    expect(await view.json()).toMatchObject({
      periodEnd: MONTH,
      payer: { who: 'other', name: 'Ada Byron', left: true, addCard: true },
    });
    await pays('user_bea', 'sub_p', owner);
    await on(MONTH + 2 * HOUR);
    await hears('sub_p');
    expect(charged('cus_sub_o')).toHaveLength(1);
    expect(charged('cus_sub_p')).toHaveLength(1);
    expect((await row(TEAM))?.state).toBe('active');
  });
});

describe('what the other admins may do', () => {
  const ends = (id: string) => stripe.state.subscriptions.get(id)?.cancel_at_period_end;
  /** One from before the checkout said it. */
  async function paidBefore(user: string, id: string, owner: string = TEAM) {
    stripe.complete(await opens(user, owner), { id });
    delete (stripe.state.subscriptions.get(id)!.metadata as Record<string, string>).told_admins;
    await hears(id, 'checkout.session.completed');
  }

  it('cancels it with the month paid for, and only where somebody else pays', async () => {
    await pays('user_ada', 'sub_a');
    for (const [user, role] of [
      ['user_ada', 'admin'],
      ['user_cy', 'member'],
      // Whose token still says admin.
      ['user_cy', 'admin'],
    ] as const)
      expect((await post(user, '/cancel', role)).status).toBe(403);
    expect(ends('sub_a')).toBe(false);
    expect((await post('user_bea', '/cancel')).status).toBe(200);
    expect(ends('sub_a')).toBe(true);
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(await shown('user_bea')).toMatchObject({ cancel: false, addCard: true });
    // Twice does nothing more, and whoever pays may still resume in their billing page.
    expect((await post('user_bea', '/cancel')).status).toBe(403);
    expect((await post('user_ada', '/portal')).status).toBe(200);
    await on(MONTH + DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
  });

  it('cancels nothing while accounts or Stripe can’t be asked', async () => {
    await pays('user_ada', 'sub_a');
    accounts.state.down = true;
    expect((await post('user_bea', '/cancel')).status).toBe(503);
    accounts.state.down = false;
    vi.stubGlobal('fetch', async () => new Response(null, { status: 500 }));
    expect((await post('user_bea', '/cancel')).status).toBe(503);
    vi.stubGlobal('fetch', stripe.fetcher);
    expect(ends('sub_a')).toBe(false);
    expect(await row()).toMatchObject({ state: 'active' });
  });

  it('is pay with their own card while it renews: the old one is never charged again, nor the new one early', async () => {
    await pays('user_ada', 'sub_a');
    vi.setSystemTime(START + 5 * DAY);
    expect((await sees('user_bea')).payer).toMatchObject({ addCard: true, chargedFrom: MONTH });
    await pays('user_bea', 'sub_b');
    // At once, not by the next sweep.
    expect(ends('sub_a')).toBe(true);
    expect(await row()).toMatchObject({ provider_ref: 'sub_b', state: 'active' });
    expect(charged('cus_sub_b')).toEqual([]);
    await on(MONTH + DAY);
    expect(charged('cus_sub_a')).toHaveLength(1);
    expect(charged('cus_sub_b')).toHaveLength(1);
    expect(sent()).toEqual([]);
  });

  it('leaves the old card renewing when the checkout is never paid', async () => {
    await pays('user_ada', 'sub_a');
    await opens('user_bea');
    await on(MONTH + DAY);
    expect(await row()).toMatchObject({ provider_ref: 'sub_a', state: 'active' });
    expect(charged('cus_sub_a')).toHaveLength(2);
  });

  it('stops the old card by the next sweep when Stripe fails as the new one is paid', async () => {
    await pays('user_ada', 'sub_a');
    vi.setSystemTime(START + 5 * DAY);
    stripe.complete(await opens('user_bea'), { id: 'sub_b' });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes('/subscriptions/sub_a')
        ? new Response('{}', { status: 500 })
        : stripe.fetcher(input, init),
    );
    await hears('sub_b', 'checkout.session.completed');
    expect(ends('sub_a')).toBe(false);
    vi.stubGlobal('fetch', stripe.fetcher);
    await on(START + 5 * DAY + HOUR);
    expect(ends('sub_a')).toBe(true);
  });

  it('may not take over in the hours before it renews, when both could be charged', async () => {
    await pays('user_ada', 'sub_a');
    vi.setSystemTime(MONTH - 2 * HOUR);
    expect((await post('user_bea', '/checkout')).status).toBe(409);
    expect(await shown('user_bea')).toMatchObject({ addCard: false, cancel: true });
  });

  it('waits a week after whoever paid before is told, once', async () => {
    await paidBefore('user_ada', 'sub_a');
    expect(await shown('user_bea')).toMatchObject({ cancel: false, addCard: false });
    expect((await post('user_bea', '/cancel')).status).toBe(403);
    await on(START + HOUR);
    await on(START + 2 * HOUR);
    const from = START + HOUR + 7 * DAY;
    expect(accounts.state.notices).toEqual([
      {
        kind: 'admins_may_manage',
        owner: TEAM,
        payer: 'user_ada',
        endsAt: from,
        paidUntilThen: false,
      },
    ]);
    vi.setSystemTime(from - 1);
    expect((await post('user_bea', '/cancel')).status).toBe(403);
    vi.setSystemTime(from);
    expect((await post('user_bea', '/cancel')).status).toBe(200);
  });

  it('never begins while nobody was told, and asks again a day later', async () => {
    await paidBefore('user_ada', 'sub_a');
    accounts.state.notice = () => Response.json({ error: 'nobody_to_tell' }, { status: 409 });
    await on(START + HOUR);
    await on(START + 2 * HOUR);
    expect(accounts.state.notices).toHaveLength(1);
    expect(await payer('sub_a')).toMatchObject({ admins_from: null });
    accounts.state.notice = () => Response.json({ sent: 1 });
    await on(START + 2 * DAY);
    expect(await payer('sub_a')).toMatchObject({ admins_from: START + 9 * DAY });
  });

  it('is an organisation’s other admins’ too', async () => {
    accounts.state.organisationAdmins.org_1 = ['user_ada', 'user_bea'];
    northAtAccounts();
    const org = organisationScope('org_1');
    await pays('user_ada', 'sub_o', org);
    expect((await post('user_cy', '/cancel', 'admin', org)).status).toBe(403);
    expect((await post('user_bea', '/cancel', 'admin', org)).status).toBe(200);
    expect(await row(org)).toMatchObject({ state: 'cancelling' });
    // The spaces it pays for follow at once.
    expect(await row(TEAM)).toMatchObject({ provider: 'organisation', state: 'cancelling' });
  });
});

describe('the payer, when another admin cancels', () => {
  const told = () => accounts.state.notices.filter((n) => n.kind === 'cancelled');
  const sub = (id: string) => stripe.state.subscriptions.get(id)!;
  const notice = {
    kind: 'cancelled',
    owner: TEAM,
    payer: 'user_ada',
    endsAt: MONTH,
    paidUntilThen: true,
    by: 'user_bea',
    mayResume: true,
  };
  const resumes = async (id: string) => {
    sub(id).cancel_at_period_end = false;
    await hears(id);
  };

  it('is told once: not again for a repeat, a webhook or the sweep', async () => {
    await pays('user_ada', 'sub_a');
    expect((await post('user_bea', '/cancel')).status).toBe(200);
    expect(told()).toEqual([notice]);
    await post('user_bea', '/cancel');
    await hears('sub_a');
    await on(START + HOUR);
    await on(START + 2 * HOUR);
    expect(told()).toHaveLength(1);
    expect(await payer('sub_a')).toMatchObject({ cancelled_by: null });
  });

  it('is told once when two admins cancel at the same moment', async () => {
    await pays('user_ada', 'sub_a');
    join('user_dee', 'admin');
    await Promise.all([post('user_bea', '/cancel'), post('user_dee', '/cancel')]);
    await on(START + HOUR);
    expect(told()).toHaveLength(1);
  });

  it('is told again when they resume it and it is cancelled again', async () => {
    await pays('user_ada', 'sub_a');
    await post('user_bea', '/cancel');
    vi.setSystemTime(START + HOUR);
    await resumes('sub_a');
    vi.setSystemTime(START + 2 * HOUR);
    expect((await post('user_bea', '/cancel')).status).toBe(200);
    expect(told()).toHaveLength(2);
  });

  it('is never told of their own cancel, nor of another admin paying instead', async () => {
    await pays('user_ada', 'sub_a');
    sub('sub_a').cancel_at_period_end = true;
    await hears('sub_a');
    await resumes('sub_a');
    await pays('user_bea', 'sub_b');
    await on(START + HOUR);
    expect(told()).toEqual([]);
  });

  it('is told by the next sweep when accounts sent nobody one, and the cancel stands', async () => {
    await pays('user_ada', 'sub_a');
    const sends = accounts.state.notice;
    accounts.state.notice = () => new Response(null, { status: 502 });
    expect((await post('user_bea', '/cancel')).status).toBe(200);
    expect(await row()).toMatchObject({ state: 'cancelling' });
    expect(await payer('sub_a')).toMatchObject({ cancelled_by: 'user_bea' });
    accounts.state.notice = sends;
    await on(START + HOUR);
    await on(START + 2 * HOUR);
    expect(told()).toHaveLength(2);
  });

  it('is not asked about again when no answer came, as it may have gone', async () => {
    await pays('user_ada', 'sub_a');
    const sends = accounts.state.notice;
    accounts.state.notice = () => Promise.reject(new Error('timed out'));
    expect((await post('user_bea', '/cancel')).status).toBe(200);
    expect(await row()).toMatchObject({ state: 'cancelling' });
    accounts.state.notice = sends;
    await on(START + HOUR);
    expect(told()).toHaveLength(1);
  });

  it('is told once Stripe’s word comes, when its answer to the cancel was lost', async () => {
    await pays('user_ada', 'sub_a');
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const answer = await stripe.fetcher(input, init);
      return init?.method === 'POST' ? new Response(null, { status: 500 }) : answer;
    });
    expect((await post('user_bea', '/cancel')).status).toBe(503);
    expect(told()).toEqual([]);
    vi.stubGlobal('fetch', stripe.fetcher);
    await hears('sub_a');
    await on(START + HOUR / 2);
    expect(told()).toEqual([notice]);
  });

  it('is told nothing when it never took, was resumed first, or they have left', async () => {
    await pays('user_ada', 'sub_a');
    const sends = accounts.state.notice;
    vi.stubGlobal('fetch', async () => new Response(null, { status: 500 }));
    expect((await post('user_bea', '/cancel')).status).toBe(503);
    vi.stubGlobal('fetch', stripe.fetcher);
    await on(START + HOUR / 2);
    expect(await payer('sub_a')).toMatchObject({ cancelled_by: 'user_bea' });
    await on(START + 2 * HOUR);
    expect(await payer('sub_a')).toMatchObject({ cancelled_by: null });

    accounts.state.notice = () => new Response(null, { status: 502 });
    await post('user_bea', '/cancel');
    accounts.state.notices.length = 0;
    await resumes('sub_a');
    accounts.state.notice = sends;
    await on(START + 4 * HOUR);
    expect(told()).toEqual([]);

    accounts.state.notice = () => new Response(null, { status: 502 });
    await post('user_bea', '/cancel');
    accounts.state.notices.length = 0;
    accounts.state.notice = sends;
    leave('user_ada');
    await nudge('user_ada');
    await on(START + 6 * HOUR);
    expect(told()).toEqual([]);
    expect(accounts.state.notices.map((n) => n.kind)).toContain('stopped');
  });

  it('is told of an organisation’s too', async () => {
    accounts.state.organisationAdmins.org_1 = ['user_ada', 'user_bea'];
    northAtAccounts();
    const org = organisationScope('org_1');
    await pays('user_ada', 'sub_o', org);
    await post('user_bea', '/cancel', 'admin', org);
    expect(told()).toEqual([{ ...notice, owner: org }]);
  });
});
