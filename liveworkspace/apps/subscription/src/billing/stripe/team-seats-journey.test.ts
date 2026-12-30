// @vitest-environment node
// Seats over a space's life (subscription.md "Tiers and limits", "Stripe"): a space subscribes with its 3 members,
// which grow to 4, 5 and 6 and later shrink to 2, then 1. Every request this Worker sends
// to Stripe is recorded, so the test shows exactly what Stripe is asked to bill, and when.
import { limitsFor } from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetMembers } from '../../seats';
import { sweepSubscriptions } from '../../sweep';
import { readSubscription } from '../../subscriptions/store';
import { testDb, type TestDb } from '../../test-sqlite-d1';
import { accountsStub, DAY, signer, subscribe, type Signer } from '../../test-kit';
import { fakeStripe, STRIPE_ENV, stripeSub } from './test-stripe';

const START = Date.UTC(2026, 10, 1, 12);
const HOUR = DAY / 24;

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
    team_1: [{ userId: 'user_ada', role: 'admin' }, { userId: 'user_bea' }, { userId: 'user_cy' }],
  });
  db = testDb({ ...keys.env, ...accounts.env, ...STRIPE_ENV });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** One hourly sweep at `at`, and what it asked Stripe to change: the quantities, in order. */
async function sweepAt(at: number): Promise<string[]> {
  vi.setSystemTime(at);
  forgetMembers();
  const before = stripe.callsTo('POST', '/subscriptions/sub_1').length;
  await sweepSubscriptions(db.env, at);
  return stripe
    .callsTo('POST', '/subscriptions/sub_1')
    .slice(before)
    .map((c) => {
      const form = Object.fromEntries(c.form);
      expect(form.proration_behavior).toBe('create_prorations');
      return form['items[0][quantity]']!;
    });
}

const seats = async () => (await readSubscription(db.env.SUBSCRIPTION_DB, 't:team_1'))?.seats;
const join = (userId: string, status: 'joined' | 'invited' = 'joined') =>
  accounts.state.teams.team_1!.push({ userId, status });
const leave = (userId: string) => {
  accounts.state.teams.team_1 = accounts.state.teams.team_1!.filter((p) => p.userId !== userId);
};

describe('the seats of a space, from 3 to 6 and down to 1', () => {
  it('bills the joined members, with no minimum, each change prorated on the next invoice', async () => {
    // Subscribed on 1 November with its 3 members: 3 seats at Stripe.
    await subscribe(db.env, 't:team_1', START, {
      provider: 'stripe',
      provider_ref: 'sub_1',
      seats: 3,
      seats_checked_at: START,
    });
    stripe.put(stripeSub('t:team_1', START, { quantity: 3 }));
    expect(await seats()).toBe(3);

    // A 4th joins. A run minutes after the last check asks nothing: a wrong invite can still be undone.
    join('user_dee');
    expect(await sweepAt(START + HOUR / 6)).toEqual([]);
    expect(await seats()).toBe(3);

    // Within the hour, at the next hourly run: Stripe is asked for 4, prorated; the row follows Stripe.
    expect(await sweepAt(START + HOUR)).toEqual(['4']);
    expect(await seats()).toBe(4);
    // The pooled limits follow the seats: 4 x the per-member figure.
    expect(limitsFor('pro', 4).aiCreditsPerMonth).toBe(4 * 300);
    expect(limitsFor('pro', 4).callMinutesPerMonth).toBe(4 * 2000);

    // A 5th joins, and someone is invited but has not joined: only the joined count.
    join('user_eve');
    join('user_fox', 'invited');
    expect(await sweepAt(START + 2 * DAY + 2 * HOUR)).toEqual(['5']);
    expect(await seats()).toBe(5);

    // Later the invite is accepted: a 6th.
    accounts.state.teams.team_1 = accounts.state.teams.team_1!.map((p) =>
      p.userId === 'user_fox' ? { ...p, status: 'joined' } : p,
    );
    expect(await sweepAt(START + 3 * DAY + 3 * HOUR)).toEqual(['6']);
    expect(await seats()).toBe(6);

    // No change since: Stripe is not asked anything.
    expect(await sweepAt(START + 4 * DAY + 4 * HOUR)).toEqual([]);

    // Four leave, leaving 2: seats go down to 2, prorated as a credit.
    for (const id of ['user_cy', 'user_dee', 'user_eve', 'user_fox']) leave(id);
    expect(await sweepAt(START + 5 * DAY + 5 * HOUR)).toEqual(['2']);
    expect(await seats()).toBe(2);

    // Another leaves: the one member left is charged for one.
    leave('user_bea');
    expect(await sweepAt(START + 6 * DAY + 6 * HOUR)).toEqual(['1']);
    expect(await seats()).toBe(1);
  });
});
