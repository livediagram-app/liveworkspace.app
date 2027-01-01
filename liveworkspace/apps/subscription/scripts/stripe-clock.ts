// Runs this Worker's own code for whose card pays (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card
// pays") against Stripe's real test mode, with a test clock standing in for the months:
//
//   STRIPE_SECRET_KEY=sk_test_... corepack pnpm --filter @liveworkspace/subscription-service stripe:clock
//
// Only a test key (sk_test_) is taken: it stops before the first request with any other. Everything it makes hangs off
// test clocks and one Product of its own; the clocks are deleted at the end, which takes their customers and subscriptions
// with them, and the Product and its Price are archived, since Stripe doesn't delete those. The database is in memory and
// accounts is the tests' stand-in, so nothing of ours is touched.
//
// What it can't do is press Pay on Stripe's own checkout page. A subscription is made here through the API with the very
// fields the Worker's checkout sends, so it isn't a Managed Payments one: the PR's checklist has that by hand.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stripeApi, type Fields, type StripeSubscription } from '../src/billing/stripe/api';
import { STRIPE_API_VERSION } from '../src/config';
import { sendsAtCheckout, setStripeSeats } from '../src/billing/stripe/provider';
import { stripeConfig } from '../src/billing/stripe/config';
import { stripeOf } from '../src/billing/stripe/connect';
import { syncSubscription } from '../src/billing/stripe/sync';
import { peopleMayHaveLeft, sweepPayers } from '../src/payers/leaving';
import { firstChargeAt } from '../src/payers/rules';
import { readSubscription } from '../src/subscriptions/store';
import { accountsStub, DAY, signer } from '../src/test-kit';
import { testDb, type TestDb } from '../src/test-sqlite-d1';

const key = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
if (!key.startsWith('sk_test_'))
  throw new Error(
    'Set STRIPE_SECRET_KEY to a Stripe test key (sk_test_...). Nothing else is taken.',
  );

const call = stripeApi(key);
const TEAM = 't:team_1' as const;
const SEAT = 600;
/** Past the hour Stripe leaves a renewal's invoice a draft. */
const SETTLED = DAY / 12;

type Clock = { id: string; status: string; frozen_time: number };
type Charge = { amount: number; paid: boolean };

let price: string;
let product: string;
const clocks: string[] = [];

beforeAll(async () => {
  ({ id: product } = await call<{ id: string }>('POST', '/products', {
    name: 'stripe:clock (test)',
  }));
  ({ id: price } = await call<{ id: string }>('POST', '/prices', {
    product,
    currency: 'gbp',
    unit_amount: SEAT,
    recurring: { interval: 'month' },
  }));
});
afterAll(async () => {
  for (const id of clocks) await call('DELETE', `/test_helpers/test_clocks/${id}`);
  if (price) await call('POST', `/prices/${price}`, { active: false });
  if (product) await call('POST', `/products/${product}`, { active: false });
});

let db: TestDb;
let accounts: ReturnType<typeof accountsStub>;
let clock: Clock;
beforeEach(async () => {
  const keys = await signer();
  accounts = accountsStub(keys, {
    team_1: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
    ],
  });
  db = testDb({
    ...keys.env,
    ...accounts.env,
    BILLING_PROVIDER: 'stripe',
    STRIPE_SECRET_KEY: key,
    STRIPE_WEBHOOK_SECRET: 'whsec_unused',
    STRIPE_PRICE_PRO: price,
  });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  clock = await call<Clock>('POST', '/test_helpers/test_clocks', {
    frozen_time: Math.floor(Date.now() / 1000),
    name: 'stripe:clock',
  });
  clocks.push(clock.id);
});

const now = () => clock.frozen_time * 1000;

/** Moves Stripe's clock on, and waits for everything it does on the way. */
async function on(to: number) {
  await call('POST', `/test_helpers/test_clocks/${clock.id}/advance`, {
    frozen_time: Math.floor(to / 1000),
  });
  for (let tries = 0; tries < 120; tries++) {
    clock = await call<Clock>('GET', `/test_helpers/test_clocks/${clock.id}`);
    if (clock.status === 'ready') return;
    if (clock.status === 'internal_failure') throw new Error('Stripe’s test clock failed');
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error('Stripe’s test clock never got there');
}

const stripe = () => stripeOf(db.env, fetch)!;
const sync = (id: string) =>
  syncSubscription(db.env.SUBSCRIPTION_DB, stripe().config, call, id, now());
const row = () => readSubscription(db.env.SUBSCRIPTION_DB, TEAM);

/** A customer on the clock whose card works, or is refused when it is charged. */
async function customer(name: string, card = 'pm_card_visa') {
  const made = await call<{ id: string }>('POST', '/customers', { name, test_clock: clock.id });
  const method = await call<{ id: string }>('POST', `/payment_methods/${card}/attach`, {
    customer: made.id,
  });
  await call('POST', `/customers/${made.id}`, {
    invoice_settings: { default_payment_method: method.id },
  });
  return made.id;
}

/** Someone pays for the space, with the fields the Worker's checkout would send for them now. */
async function pays(account: string, customerId: string): Promise<string> {
  const held = await row();
  const sent = sendsAtCheckout(
    {
      owner: TEAM,
      by: account,
      spaceName: 'Garden',
      unitAmount: 6,
      takesOver: held
        ? { subscription: held.provider_ref!, firstChargeAt: firstChargeAt(held, now()) }
        : null,
    },
    now(),
  );
  const sub = await call<StripeSubscription>('POST', '/subscriptions', {
    customer: customerId,
    items: [{ price, quantity: 2 }],
    ...(sent as Fields),
  });
  await sync(sub.id);
  return sub.id;
}

async function leaves(account: string) {
  accounts.state.teams.team_1 = accounts.state.teams.team_1!.filter((p) => p.userId !== account);
  // Still an admin of the space's organisation, as whoever made it is: they have left it all the same.
  accounts.state.entered[account] = ['team_1'];
  (accounts.state.left.team_1 ??= []).push({ userId: account, at: now() });
  await peopleMayHaveLeft(db.env, [account], now());
}

/** What a customer's card was really charged, oldest first. */
async function charged(customerId: string): Promise<Charge[]> {
  const list = await call<{ data: Charge[] }>('GET', '/charges', {
    customer: customerId,
    limit: 100,
  });
  return list.data.filter((charge) => charge.paid).reverse();
}
const nothingLeft = async (id: string, customerId: string) => {
  for (const status of ['open', 'draft']) {
    const { data } = await call<{ data: { auto_advance: boolean }[] }>('GET', '/invoices', {
      subscription: id,
      status,
    });
    expect(data.filter((invoice) => invoice.auto_advance)).toEqual([]);
  }
  const { data } = await call<{ data: unknown[] }>('GET', '/invoiceitems', {
    customer: customerId,
    pending: true,
  });
  expect(data).toEqual([]);
};

describe(`Stripe's test mode, ${STRIPE_API_VERSION}`, () => {
  it('pays, leaves, a month passes: no second charge', async () => {
    const ada = await customer('Ada');
    const sub = await pays('user_ada', ada);
    expect(await charged(ada)).toHaveLength(1);
    // Someone joined meanwhile, so a part of a month is waiting to be billed.
    await on(now() + 3 * DAY);
    await setStripeSeats(db.env.SUBSCRIPTION_DB, stripeConfig(db.env)!, call, sub, 5, now());
    await on(now() + 2 * DAY);
    await leaves('user_ada');
    expect((await row())?.state).toBe('cancelling');
    expect(accounts.state.notices.map((n) => n.kind)).toEqual(['stopped', 'card_needed']);
    await nothingLeft(sub, ada);
    const ends = (await row())!.period_end;
    await on(ends + SETTLED);
    await sync(sub);
    expect((await row())?.state).toBe('ended');
    await on(ends + 20 * DAY);
    expect(await charged(ada)).toHaveLength(1);
  });

  it('pays, leaves, another admin adds a card: one charge, on the day the paid month ends', async () => {
    const [ada, bea] = [await customer('Ada'), await customer('Bea')];
    const first = await pays('user_ada', ada);
    await on(now() + 5 * DAY);
    await leaves('user_ada');
    const ends = (await row())!.period_end;
    const second = await pays('user_bea', bea);
    expect(await charged(bea)).toEqual([]);
    expect(await row()).toMatchObject({ provider_ref: second, state: 'active' });
    // To the second, at Stripe's own resolution.
    expect(Math.abs((await row())!.period_end - ends)).toBeLessThan(2000);
    await sync(first);
    expect((await row())?.provider_ref).toBe(second);
    // A charge is dated by the real clock, not the test clock, so the day is read from either side of it.
    await on(ends - SETTLED);
    expect(await charged(bea)).toEqual([]);
    await on(ends + SETTLED);
    await sync(second);
    await sweepPayers(db.env, now());
    const [charge, ...more] = await charged(bea);
    expect(more).toEqual([]);
    expect(charge).toMatchObject({ amount: 2 * SEAT });
    expect(await charged(ada)).toHaveLength(1);
    expect(await row()).toMatchObject({ provider_ref: second, state: 'active' });
  });

  it('a renewal fails, then they leave: it is never tried again', async () => {
    const ada = await customer('Ada');
    const sub = await pays('user_ada', ada);
    const bad = await call<{ id: string }>(
      'POST',
      '/payment_methods/pm_card_chargeCustomerFail/attach',
      {
        customer: ada,
      },
    );
    await call('POST', `/customers/${ada}`, {
      invoice_settings: { default_payment_method: bad.id },
    });
    await on((await row())!.period_end + SETTLED);
    await sync(sub);
    expect((await row())?.state).toBe('past_due');
    await leaves('user_ada');
    expect((await row())?.state).toBe('cancelling');
    await nothingLeft(sub, ada);
    // The card works again, and still nobody asks it for anything.
    const good = await call<{ id: string }>('POST', '/payment_methods/pm_card_visa/attach', {
      customer: ada,
    });
    await call('POST', `/customers/${ada}`, {
      invoice_settings: { default_payment_method: good.id },
    });
    await on(now() + 14 * DAY);
    expect(await charged(ada)).toHaveLength(1);
  });
});
