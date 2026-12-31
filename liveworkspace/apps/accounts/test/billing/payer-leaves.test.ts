// Someone whose card pays for a space leaves it (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card
// pays"), with both Workers' own routes and databases wired to each other as their service bindings do, and a Stripe that
// bills as time passes. What is checked is the money: whose card was charged, how much and when. Every space here is in
// an organisation, as every space is that was made before there were any.
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeStripe,
  STRIPE_ENV,
  webhookInit,
} from '../../../subscription/src/billing/stripe/test-stripe';
import { payerStandingNow } from '../../../subscription/src/payers/leaving';
import { readPayer } from '../../../subscription/src/payers/store';
import { forgetMembers } from '../../../subscription/src/seats';
import { readSubscription } from '../../../subscription/src/subscriptions/store';
import { sweepSubscriptions } from '../../../subscription/src/sweep';
import { call, DAY, fromPage, signer, type Signer } from '../../../subscription/src/test-kit';
import { testDb, type TestDb } from '../../../subscription/src/test-sqlite-d1';
import { handleAccountApi } from '../../src/account-api.ts';
import type { Auth } from '../../src/auth.ts';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import type { Env } from '../../src/env.ts';
import { addClient, addUser, testD1 } from '../../src/test-d1.ts';

const BASE = 'https://liveworkspace.app';
const BACK = 'https://www.liveworkspace.app/explorer?settings=subscription';
const START = Date.UTC(2027, 0, 10, 12);
/** A month on from START: the first renewal. */
const MONTH = Date.UTC(2027, 1, 10, 12);
const HOUR = DAY / 24;
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada Byron', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea Lee', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
} as const;
type Who = keyof typeof PEOPLE;

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let accounts: Env;
let sql: DatabaseSync;
let billing: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
let signedIn: Who;
let after: Promise<unknown>[];
let mails: { to: string; subject: string; text: string }[];
/** Whether accounts' nudge reaches the subscription service. */
let nudges: boolean;
let space: { id: string; organisationId: string };

const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
  handler: async () => Response.json({ active: false }),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;
const waitUntil = (promise: Promise<unknown>) => void after.push(promise);

beforeEach(async () => {
  vi.useFakeTimers({ now: START - 5 * DAY, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  forgetMembers();
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  const d1 = testD1();
  sql = d1.sql;
  for (const person of Object.values(PEOPLE)) {
    addUser(sql, person);
    sql.prepare('UPDATE "user" SET name = ? WHERE id = ?').run(person.name, person.id);
  }
  addClient(sql, 'billing', null);
  after = [];
  mails = [];
  nudges = true;
  billing = testDb({
    ...keys.env,
    ...STRIPE_ENV,
    ENVIRONMENT: 'production',
    ACCOUNTS_CLIENT_ID: 'billing',
    ACCOUNTS_CLIENT_SECRET: 'secret',
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const request = new Request(input as Request, init);
        const { pathname } = new URL(request.url);
        // The key set access tokens are signed with; everything else is accounts' own API.
        if (!pathname.startsWith('/api/account')) return keys.env.ACCOUNTS!.fetch(input, init);
        return handleAccountApi(request, accounts, auth, waitUntil);
      },
    },
  });
  accounts = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    SUBSCRIPTION_KEY: 'lw-key',
    EMAIL: {
      send: async (mail: (typeof mails)[number]) => {
        mails.push(mail);
        return { messageId: 'm' };
      },
    },
    SUBSCRIPTION: {
      fetch: async (url: string, init: RequestInit) =>
        url.endsWith('/owners-gone') && !nudges
          ? new Response(null, { status: 503 })
          : call(billing.env, new URL(url).pathname.replace('/api/subscription', ''), init),
    },
  } as unknown as Env;
  // Ada makes Garden, in an organisation she runs. Bea is its other admin, there and in the organisation. Cy is in it.
  space = await as<{ id: string; organisationId: string }>('ada', 'POST', '/teams', {
    name: 'Garden',
  });
  await joins('bea', 'admin');
  await joins('cy');
  runs('bea');
  mails = [];
  vi.setSystemTime(START);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function as<T>(who: Who, method: string, path: string, body?: unknown): Promise<T> {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    accounts,
    auth,
    waitUntil,
  );
  await Promise.all(after);
  const answer = (await res.json()) as T;
  expect(res.ok, `${method} ${path} ${JSON.stringify(answer)}`).toBe(true);
  return answer;
}
const invites = (who: Who, role: string) =>
  as<{ id: string }>('bea', 'POST', `/teams/${space.id}/members`, {
    email: PEOPLE[who].email,
    role,
  });
/** Invited (by Ada while Bea isn't in yet) and accepted. */
async function joins(who: Who, role = 'member') {
  const by = who === 'bea' ? 'ada' : 'bea';
  const { id } = await as<{ id: string }>(by, 'POST', `/teams/${space.id}/members`, {
    email: PEOPLE[who].email,
    role,
  });
  await as(who, 'POST', `/invitations/${id}/accept`);
}
const runs = (who: Who, organisation = space.organisationId) =>
  sql
    .prepare('INSERT OR IGNORE INTO organisation_admin VALUES (?, ?, 1)')
    .run(organisation, PEOPLE[who].id);
const stopsRunning = (who: Who) =>
  as('bea', 'DELETE', `/organisations/${space.organisationId}/admins/${PEOPLE[who].id}`);
const placeOf = (who: Who) =>
  sql
    .prepare(`SELECT id FROM team_member WHERE teamId = ? AND userId = ? AND status = 'joined'`)
    .get(space.id, PEOPLE[who].id)!.id as string;
/** Each way someone goes. */
const GOES = {
  leaves: (who: Who) => as(who, 'DELETE', `/teams/${space.id}/members/${placeOf(who)}`),
  'is removed': (who: Who) => as('bea', 'DELETE', `/teams/${space.id}/members/${placeOf(who)}`),
  'closes their account': async (who: Who) => {
    await storeDeletionCode(accounts.AUTH_DB, PEOPLE[who].id, '123456');
    await as(who, 'POST', '/close', { code: '123456' });
  },
} as const;

const owner = () => `t:${space.id}` as const;
const token = (who: Who, teams: unknown[]) =>
  keys.token(PEOPLE[who].id, { email: PEOPLE[who].email, teams });
/** Their token, with the space in it only while they are in it, as accounts mints one. */
async function page(who: Who, body?: unknown) {
  const held = sql
    .prepare(
      `SELECT role, EXISTS (SELECT 1 FROM organisation_admin WHERE organisationId = ? AND userId = ?2) AS runs
       FROM team_member WHERE teamId = ?3 AND userId = ?2 AND status = 'joined'`,
    )
    .get(space.organisationId, PEOPLE[who].id, space.id) as { role: string; runs: number } | null;
  return fromPage(
    await token(
      who,
      held ? [{ id: space.id, name: 'Garden', role: held.runs ? 'admin' : held.role }] : [],
    ),
    body,
  );
}
const asks = async (who: Who, path: '/checkout' | '/portal') =>
  call(billing.env, path, await page(who, { owner: owner(), returnTo: BACK }));
async function opens(who: Who): Promise<string> {
  const res = await asks(who, '/checkout');
  expect(res.status, await res.clone().text()).toBe(200);
  return ((await res.json()) as { url: string }).url.split('/').at(-1)!;
}
async function pays(who: Who, id: string) {
  stripe.complete(await opens(who), { id });
  await paid(id);
}
const paid = async (id: string) =>
  call(
    billing.env,
    '/stripe/webhook',
    await webhookInit(
      { type: 'checkout.session.completed', object: { subscription: id } },
      Date.now(),
    ),
  );
/** Time moves on, Stripe bills whatever it would, and the hourly sweep runs. */
async function on(to: number) {
  vi.setSystemTime(to);
  forgetMembers();
  stripe.advance(to);
  await sweepSubscriptions(billing.env, to);
}
const row = () => readSubscription(billing.env.SUBSCRIPTION_DB, owner());
const payer = (id: string) => readPayer(billing.env.SUBSCRIPTION_DB, id);
const charged = (id: string) =>
  stripe.state.charges.filter(({ customer }) => customer === `cus_${id}`);
const told = () =>
  mails
    .filter(({ subject }) => /Pro|card/.test(subject))
    .map(({ to, subject }) => `${to}: ${subject}`);
/** The space's plan as someone reads it on its page, in it or only running its organisation. */
const plan = async (who: Who) =>
  (
    (await (await call(billing.env, `/team?id=${space.id}`, await page(who))).json()) as {
      team?: { state: string; payer?: Record<string, unknown> };
    }
  ).team;

/** Ada is never charged a second time, however long it goes on. */
async function neverAgain(amount = 1800) {
  for (const at of [MONTH - HOUR, MONTH + HOUR, MONTH + 2 * HOUR, MONTH + 90 * DAY]) await on(at);
  expect(charged('sub_a')).toEqual([{ customer: 'cus_sub_a', amount, at: START }]);
  expect((await row())?.state).toBe('ended');
}

describe('a payer who was in the space', () => {
  describe.each(['leaves', 'is removed', 'closes their account'] as const)('%s', (way) => {
    it.each([
      ['still an admin of its organisation', true],
      ['not an admin of its organisation', false],
    ])('%s: at once, and is never charged again', async (_, admin) => {
      await pays('ada', 'sub_a');
      if (!admin) await stopsRunning('ada');
      expect((await row())?.state).toBe('active');
      vi.setSystemTime(START + 5 * DAY);
      await GOES[way]('ada');
      expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
      expect((await payer('sub_a'))?.stopped_at).toBe(Date.now());
      expect(told().sort()).toEqual([
        'ada@example.com: Your card won’t be charged again for Garden',
        'bea@example.com: Pro ends in Garden on February 10, 2027',
      ]);
      await neverAgain();
    });

    it('the nudge lost: the hourly sweep stops it', async () => {
      await pays('ada', 'sub_a');
      nudges = false;
      vi.setSystemTime(START + 5 * DAY);
      await GOES[way]('ada');
      expect((await row())?.state).toBe('active');
      await on(START + 5 * DAY + HOUR);
      expect((await row())?.state).toBe('cancelling');
      await neverAgain();
    });
  });

  it('whose payment was renewed, resumed and moved to another card has still left', async () => {
    await pays('ada', 'sub_a');
    const began = (await payer('sub_a'))?.paying_since;
    expect(began).toBe(START);
    const sub = stripe.state.subscriptions.get('sub_a')!;
    for (const change of [
      () => (sub.cancel_at_period_end = true),
      () => (sub.cancel_at_period_end = false),
      () => (sub.default_payment_method = 'pm_2'),
    ]) {
      change();
      await paid('sub_a');
    }
    await on(MONTH + 2 * HOUR);
    await paid('sub_a');
    expect((await payer('sub_a'))?.paying_since).toBe(began);
    expect(charged('sub_a')).toHaveLength(2);
    await GOES.leaves('ada');
    await on(MONTH + 90 * DAY);
    expect(charged('sub_a')).toHaveLength(2);
  });

  it('invited again and not yet in it is still out; in it again, pays only by adding a card', async () => {
    await pays('ada', 'sub_a');
    nudges = false;
    await GOES['is removed']('ada');
    const { id } = await invites('ada', 'admin');
    await on(START + HOUR);
    expect((await row())?.state).toBe('cancelling');
    await as('ada', 'POST', `/invitations/${id}/accept`);
    await on(START + 2 * HOUR);
    expect(await plan('ada')).toMatchObject({
      state: 'cancelling',
      payer: { who: 'you', left: true, manage: false, addCard: true },
    });
    await neverAgain();
  });

  it('who left and is back before anyone asked goes on paying', async () => {
    await pays('ada', 'sub_a');
    nudges = false;
    await GOES['is removed']('ada');
    await joins('ada');
    await on(START + HOUR);
    expect((await row())?.state).toBe('active');
  });
});

describe('a payer who runs the organisation without being in the space', () => {
  /** Ada is out of Garden long before she pays for it, or was never in it. */
  async function outside(never: boolean) {
    vi.setSystemTime(START - DAY);
    await GOES['is removed']('ada');
    if (never) sql.prepare(`DELETE FROM team_member WHERE userId = 'user_ada'`).run();
    vi.setSystemTime(START);
  }
  it.each([
    ['never joined it', true],
    ['had left before they paid', false],
  ])('and %s: goes on paying until they stop being that admin', async (_, never) => {
    await outside(never);
    await pays('ada', 'sub_a');
    await on(START + HOUR);
    expect((await row())?.state).toBe('active');
    expect((await asks('ada', '/portal')).status).toBe(200);
    await on(MONTH + 2 * HOUR);
    await paid('sub_a');
    expect(charged('sub_a')).toHaveLength(2);
    await stopsRunning('ada');
    expect((await row())?.state).toBe('cancelling');
    await on(MONTH + 90 * DAY);
    expect(charged('sub_a')).toHaveLength(2);
  });

  it('then joins it and leaves: they have left', async () => {
    await outside(true);
    await pays('ada', 'sub_a');
    vi.setSystemTime(START + DAY);
    await joins('ada');
    await on(START + 2 * DAY);
    expect((await row())?.state).toBe('active');
    await GOES.leaves('ada');
    expect((await row())?.state).toBe('cancelling');
  });

  it('is not taken to have left when another account later closes that holds their old address', async () => {
    await outside(false);
    await pays('ada', 'sub_a');
    // Ada changed hers; Cy has it now, and closes.
    sql.prepare(`UPDATE "user" SET email = 'new@example.com' WHERE id = 'user_ada'`).run();
    await GOES['is removed']('cy');
    sql.prepare(`UPDATE "user" SET email = 'ada@example.com' WHERE id = 'user_cy'`).run();
    vi.setSystemTime(START + DAY);
    await GOES['closes their account']('cy');
    expect(
      sql.prepare(`SELECT email FROM team_member WHERE userId = 'user_ada'`).get()!.email,
    ).toBe('Deleted account');
    await on(START + DAY + HOUR);
    expect((await row())?.state).toBe('active');
  });

  it('stops paying as the space moves to an organisation they don’t run, at once', async () => {
    await outside(true);
    await pays('ada', 'sub_a');
    await as('bea', 'POST', `/teams/${space.id}/organisation`, { name: 'Elsewhere' });
    expect((await row())?.state).toBe('cancelling');
    await neverAgain(1200);
  });

  it('stops paying as the space leaves its organisation, at once', async () => {
    await outside(true);
    await pays('ada', 'sub_a');
    await as('bea', 'DELETE', `/teams/${space.id}/organisation`);
    expect((await row())?.state).toBe('cancelling');
  });

  it('goes on paying as that organisation is merged into another, whose admin they become', async () => {
    await outside(true);
    await pays('ada', 'sub_a');
    const other = await as<{ organisationId: string }>('bea', 'POST', '/teams', { name: 'Other' });
    await as('bea', 'POST', `/organisations/${other.organisationId}/merge`, {
      from: space.organisationId,
    });
    space.organisationId = other.organisationId;
    await on(START + HOUR);
    expect((await row())?.state).toBe('active');
  });
});

describe('a space that moves while someone in it pays', () => {
  it('is paid for as before, and they have left it once they leave', async () => {
    await pays('ada', 'sub_a');
    const moved = await as<{ organisationId: string }>(
      'bea',
      'POST',
      `/teams/${space.id}/organisation`,
      { name: 'Elsewhere' },
    );
    expect((await row())?.state).toBe('active');
    // An admin of the one it is in now, too.
    runs('ada', moved.organisationId);
    await GOES.leaves('ada');
    expect((await row())?.state).toBe('cancelling');
    await neverAgain();
  });

  it.each(['its own request approved', 'added by an admin of both'])(
    'is asked about when it is taken in (%s)',
    async (how) => {
      const other = await as<{ organisationId: string }>('cy', 'POST', '/teams', { name: 'Other' });
      vi.setSystemTime(START - DAY);
      await GOES['is removed']('ada');
      vi.setSystemTime(START);
      await pays('ada', 'sub_a');
      const into = `/organisations/${other.organisationId}`;
      if (how.startsWith('its own')) {
        const asked = await as<{ id: string }>('bea', 'POST', `${into}/requests`, {
          kind: 'add_team',
          teamId: space.id,
        });
        await as('cy', 'POST', `${into}/requests/${asked.id}/accept`);
      } else {
        runs('bea', other.organisationId);
        await as('bea', 'POST', `${into}/teams`, { teamId: space.id });
      }
      expect((await row())?.state).toBe('cancelling');
    },
  );
});

describe('after an organisation’s admin leaves the space they pay for', () => {
  beforeEach(async () => {
    await pays('ada', 'sub_a');
    vi.setSystemTime(START + 5 * DAY);
  });

  it('they can’t open its billing page, stopped yet or not', async () => {
    nudges = false;
    await GOES.leaves('ada');
    const now = await payer('sub_a');
    expect(await payerStandingNow(billing.env, now!)).toBe('gone');
    expect((await asks('ada', '/portal')).status).toBe(403);
    await on(START + 5 * DAY + HOUR);
    expect((await asks('ada', '/portal')).status).toBe(403);
  });

  it('another admin adds a card: no gap, and one charge each', async () => {
    await GOES.leaves('ada');
    expect(await plan('bea')).toMatchObject({
      state: 'cancelling',
      payer: { who: 'other', name: 'Ada Byron', left: true, addCard: true, chargedFrom: MONTH },
    });
    await pays('bea', 'sub_b');
    expect(charged('sub_b')).toEqual([]);
    for (let at = START + 6 * DAY; at <= MONTH + 2 * HOUR; at += 6 * HOUR) {
      await on(at);
      expect((await row())?.state).toBe('active');
    }
    await on(MONTH + 2 * HOUR);
    await paid('sub_b');
    expect(charged('sub_a')).toHaveLength(1);
    expect(charged('sub_b')).toEqual([{ customer: 'cus_sub_b', amount: 1200, at: MONTH + HOUR }]);
  });

  it('they read it as theirs on the space’s page, and pay again only by adding a card', async () => {
    await GOES.leaves('ada');
    expect(await plan('ada')).toMatchObject({
      payer: { who: 'you', left: true, manage: false, addCard: true, chargedFrom: MONTH },
    });
    vi.setSystemTime(START + 6 * DAY);
    await pays('ada', 'sub_a2');
    // Paid for from outside it this time, by choice: their leaving came before.
    await on(START + 7 * DAY);
    expect(await row()).toMatchObject({ provider_ref: 'sub_a2', state: 'active' });
    expect(charged('sub_a')).toHaveLength(1);
  });

  it('another admin’s open checkout stays open as somebody else goes', async () => {
    await GOES.leaves('ada');
    const bea = await opens('bea');
    await GOES['is removed']('cy');
    expect(stripe.state.sessions.get(bea)?.status).toBe('open');
  });
});

describe('a checkout open as an organisation’s admin leaves', () => {
  it('is closed at once', async () => {
    const session = await opens('ada');
    vi.setSystemTime(START + HOUR / 4);
    await GOES.leaves('ada');
    expect(stripe.state.sessions.get(session)?.status).toBe('expired');
  });

  it('paid all the same, is charged for that month and no other', async () => {
    const session = await opens('ada');
    vi.setSystemTime(START + HOUR / 4);
    nudges = false;
    await GOES.leaves('ada');
    vi.setSystemTime(START + HOUR / 2);
    stripe.complete(session, { id: 'sub_a' });
    await paid('sub_a');
    expect((await row())?.state).toBe('cancelling');
    await on(MONTH + 40 * DAY);
    expect(charged('sub_a')).toHaveLength(1);
  });
});
