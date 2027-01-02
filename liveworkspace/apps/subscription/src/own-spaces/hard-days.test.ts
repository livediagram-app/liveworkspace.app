// A person's own space (003-accounts/own-space.md) when a service it needs is away, or somebody is on their way out: nobody
// loses Pro or goes on paying for what nobody could check.
import type { MeResponse, RedirectResponse } from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, stripeSub } from '../billing/stripe/test-stripe';
import { forgetMembers } from '../seats';
import { readSubscription } from '../subscriptions/store';
import { sweepSubscriptions } from '../sweep';
import {
  accountsStub,
  asApp,
  call,
  DAY,
  fromPage,
  signer,
  subscribe,
  type Signer,
} from '../test-kit';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { oldForm } from './testing';

const START = Date.UTC(2027, 0, 10, 12);
const MONTH = Date.UTC(2027, 1, 10, 12);
const OLD = 'p:user_ada' as const;
const NEW = 't:my_user_ada' as const;
const BACK = 'http://localhost:3000/settings';

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let db: TestDb;
let accounts: ReturnType<typeof accountsStub>;
let stripe: ReturnType<typeof fakeStripe>;
/** What accounts answers of owners that may be gone, a call at a time. */
let gone: (owners: string[]) => Response;
beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ['Date'] });
  forgetMembers();
  gone = (owners) =>
    Response.json({ owners: Object.fromEntries(owners.map((owner) => [owner, 'here'])) });
  accounts = accountsStub(keys, {
    my_user_ada: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
    ],
  });
  const inner = accounts.env.ACCOUNTS!;
  const ACCOUNTS: typeof inner = {
    fetch: async (input: string | Request, init?: RequestInit) =>
      String(input).endsWith('/owners/gone')
        ? gone((JSON.parse(String(init?.body)) as { owners: string[] }).owners)
        : inner.fetch(input as string, init),
  };
  db = testDb({ ...keys.env, ...accounts.env, ACCOUNTS });
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const tell = async (op: string) => {
  const body = { personId: 'user_ada', ownSpaceId: 'my_user_ada', op };
  const res = await asApp(db.env, '/own-space', body, 'liveworkspace.app', 'lw-key');
  expect(res.status).toBe(200);
  return (await res.json()) as { stripe: string };
};
const as = async (user: string, path: string, body?: unknown) => {
  const teams = [
    {
      id: 'my_user_ada',
      name: 'Ada’s Space',
      role: 'admin',
      ...(user === 'user_ada' ? { own: true } : {}),
    },
  ];
  return call(db.env, path, fromPage(await keys.token(user, { teams }), body));
};
const opens = async (user: string, owner: string) => {
  const res = await as(user, '/checkout', { owner, returnTo: BACK });
  expect(res.status, await res.clone().text()).toBe(200);
  const { url } = (await res.json()) as RedirectResponse;
  return `/mock/checkout/${new URL(url).searchParams.get('session')}`;
};
const leaves = (user: string) => {
  const people = accounts.state.teams.my_user_ada!;
  accounts.state.teams.my_user_ada = people.filter(({ userId }) => userId !== user);
  accounts.state.left.my_user_ada = [{ userId: user, at: Date.now() }];
  return call(db.env, '/owners-gone', { method: 'POST', body: JSON.stringify({ people: [user] }) });
};
const row = () => readSubscription(db.env.SUBSCRIPTION_DB, NEW);
const pays = async (account: string) =>
  (await asApp(db.env, '/pays', { account }, 'liveworkspace.app', 'lw-key')).json();
const onStripe = () => Object.assign(db.env, { ...STRIPE_ENV, ENVIRONMENT: 'production' });

it('ends nothing for a closed account while nobody can say what became of its space', async () => {
  await subscribe(db.env, OLD, START, { provider_ref: 'mock_1' });
  let away = true;
  gone = (owners) =>
    owners.includes(NEW) && away
      ? new Response(null, { status: 503 })
      : Response.json({ owners: Object.fromEntries(owners.map((owner) => [owner, 'gone'])) });
  await sweepSubscriptions(db.env, START + DAY);
  expect((await row())?.state).toBe('active');
  away = false;
  await sweepSubscriptions(db.env, START + DAY);
  expect((await row())?.state).toBe('ended');
});

describe('in the old form with another admin’s card on it', () => {
  beforeEach(async () => {
    await tell('convert');
    const session = await opens('user_bea', NEW);
    const paid = await call(db.env, session, {
      method: 'POST',
      body: JSON.stringify({ action: 'pay' }),
    });
    expect(paid.status).toBe(200);
    oldForm(db.sql);
  });

  it('is told of as she closes her account, by the name accounts has for it, until the day it ends', async () => {
    expect(await pays('user_bea')).toEqual({ spaces: [{ owner: NEW, endsAt: MONTH }] });
    // Never of Ada’s own, which goes with her.
    expect(await pays('user_ada')).toEqual({ spaces: [] });
    db.sql.exec(`UPDATE subscriptions SET state = 'cancelling', grace_end = ${MONTH + DAY}`);
    expect(await pays('user_bea')).toEqual({ spaces: [{ owner: NEW, endsAt: MONTH + DAY }] });
    vi.setSystemTime(MONTH + 2 * DAY);
    expect(await pays('user_bea')).toEqual({ spaces: [] });
  });

  it('is named to Ada while accounts can’t say whose it is, and never as hers to manage', async () => {
    accounts.state.down = true;
    const { personal } = (await (await as('user_ada', '/me')).json()) as MeResponse;
    expect(personal.payer).toMatchObject({ who: 'other', name: null, manage: false });
  });
});

it('closes the mock’s checkout an admin had open for a space in the old form, as they leave', async () => {
  await tell('convert');
  const session = await opens('user_bea', NEW);
  oldForm(db.sql);
  expect((await call(db.env, session)).status).toBe(200);
  await leaves('user_bea');
  expect((await call(db.env, session)).status).toBe(404);
});

it('stops the card of someone who left though the checkout they had open can’t be closed', async () => {
  onStripe();
  await tell('convert');
  await subscribe(db.env, NEW, START, { provider: 'stripe', provider_ref: 'sub_1' });
  stripe.put(
    stripeSub(NEW, START, { metadata: { owner: NEW, by: 'user_bea', payer: 'user_bea' } }),
  );
  await sweepSubscriptions(db.env, START);
  db.sql.exec(`INSERT OR REPLACE INTO stripe_customers
    (owner, open_checkout, open_checkout_by, open_checkout_expires, updated_at)
    VALUES ('${NEW}', 'cs_lost', 'user_bea', ${START + DAY}, 0)`);
  const inner = stripe.fetcher;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) =>
    String(input).includes('/expire') ? new Response('{}', { status: 500 }) : inner(input, init),
  );
  await leaves('user_bea');
  expect(console.warn).toHaveBeenCalledWith(
    expect.stringContaining('checkout was not closed'),
    expect.anything(),
  );
  expect(stripe.state.subscriptions.get('sub_1')!.cancel_at_period_end).toBe(true);
});

describe('Stripe’s name for it', () => {
  const converts = async (patch: Parameters<typeof stripeSub>[2] = {}) => {
    onStripe();
    await subscribe(db.env, OLD, START, { provider: 'stripe', provider_ref: 'sub_1' });
    stripe.put(stripeSub(OLD, START, { description: 'Pro: My Work', ...patch }));
    return (await tell('convert')).stripe;
  };
  const due = () => db.sql.prepare('SELECT person_id FROM own_space_stripe').all();

  it('is left alone for one that is over there, or that it no longer has', async () => {
    expect(await converts({ status: 'canceled' })).toBe('done');
    expect(stripe.state.subscriptions.get('sub_1')!.metadata.owner).toBe(OLD);
    oldForm(db.sql);
    stripe.state.subscriptions.clear();
    expect((await tell('convert')).stripe).toBe('done');
    expect(due()).toEqual([]);
  });

  it('is its new owner though accounts can’t be asked what the space is called', async () => {
    delete db.env.ACCOUNTS_CLIENT_ID;
    expect(await converts()).toBe('done');
    expect(stripe.state.subscriptions.get('sub_1')).toMatchObject({
      metadata: { owner: NEW },
      description: 'Pro: My Work',
    });
  });

  it('waits while this Worker has no Stripe to tell', async () => {
    await converts();
    oldForm(db.sql);
    delete db.env.STRIPE_SECRET_KEY;
    expect((await tell('convert')).stripe).toBe('pending');
    expect(due()).toEqual([{ person_id: 'user_ada' }]);
    expect((await row())?.owner).toBe(NEW);
  });
});
