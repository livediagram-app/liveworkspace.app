// A subscription whose owner is gone is cancelled straight away (subscription.md "When the owner is deleted"), by the
// hourly sweep and by accounts' poke, and only ever on accounts' own word that the owner is gone.
import type { PayerScope } from '@liveworkspace/subscription';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStripe, STRIPE_ENV, stripeSub, webhookInit } from './billing/stripe/test-stripe';
import { handleStripeWebhook } from './billing/stripe/webhook';
import { GONE_CANCELS_PER_RUN, GONE_CHECK_EVERY_MS, GONE_CHECKS_PER_SWEEP } from './config';
import { handleOwnersGone, sweepGoneOwners } from './gone-owners';
import type { SubscriptionRow } from './subscriptions/state';
import { readSubscription, writeSubscriptionStatement } from './subscriptions/store';
import { sweepSubscriptions } from './sweep';
import { BASE, call, DAY, rowOf } from './test-kit';
import { testDb, type TestDb } from './test-sqlite-d1';

const NOW = Date.UTC(2026, 11, 25, 12);

let db: TestDb;
let stripe: ReturnType<typeof fakeStripe>;
/** What accounts knows: anyone not named still stands. */
let standings: Record<string, unknown>;
let asked: string[][];
/** Accounts' whole answer in place of the standings. */
let instead: (() => Response | Promise<Response>) | null;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  stripe = fakeStripe();
  standings = {};
  asked = [];
  instead = null;
  db = testDb({
    ...STRIPE_ENV,
    ACCOUNTS_CLIENT_ID: 'client-1',
    ACCOUNTS_CLIENT_SECRET: 'secret-1',
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.url;
        // An organisation or a team accounts has no more.
        if (!url.endsWith('/owners/gone')) return new Response(null, { status: 404 });
        const { owners } = JSON.parse(String(init?.body)) as { owners: string[] };
        asked.push(owners);
        if (instead) return instead();
        return Response.json({
          owners: Object.fromEntries(owners.map((owner) => [owner, standings[owner] ?? 'here'])),
        });
      },
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const row = (owner: PayerScope) => readSubscription(db.env.SUBSCRIPTION_DB, owner);
const cancels = () => stripe.callsTo('DELETE', '/subscriptions/').map((c) => c.path.slice(15));
const sweep = (now = NOW) => sweepGoneOwners(db.env, now, stripe.fetcher);

/** A row as it stands, and what Stripe holds for it. */
async function pays(
  owner: PayerScope,
  id: string,
  patch: Partial<SubscriptionRow> = {},
  at: Parameters<typeof stripeSub>[2] = {},
) {
  const team = !owner.startsWith('p:');
  await writeSubscriptionStatement(db.env.SUBSCRIPTION_DB, {
    ...rowOf(owner as never, NOW),
    tier: team ? 'team' : 'pro',
    provider: 'stripe',
    provider_ref: id,
    ...patch,
  }).run();
  stripe.put(
    stripeSub(owner as never, NOW, {
      id,
      price: team ? 'price_team' : 'price_pro',
      quantity: team ? 3 : 1,
      ...at,
    }),
  );
}

describe('the sweep', () => {
  it('cancels at Stripe what a gone account, team and organisation pay for, and no one else’s', async () => {
    await pays('p:user_gone', 'sub_p');
    await pays('t:team_gone', 'sub_t');
    await pays('o:org_gone', 'sub_o');
    await pays('p:user_here', 'sub_here');
    standings = { 'p:user_gone': 'gone', 't:team_gone': 'gone', 'o:org_gone': 'gone' };
    const result = await sweepSubscriptions(db.env, NOW, stripe.fetcher);
    expect(result.gone).toBe(3);
    expect(cancels().sort()).toEqual(['sub_o', 'sub_p', 'sub_t']);
    for (const owner of ['p:user_gone', 't:team_gone', 'o:org_gone'] as const)
      expect(await row(owner)).toMatchObject({ state: 'ended', ended_at: NOW });
    expect(await row('p:user_here')).toMatchObject({ state: 'active' });
    // No invoice, proration or refund is asked for, and nothing else is called.
    expect(stripe.callsTo('POST', '/')).toEqual([]);
    // Done once: the next run has nothing to ask of them.
    asked = [];
    await sweep(NOW + GONE_CHECK_EVERY_MS);
    expect(asked).toEqual([['p:user_here']]);
    expect(cancels()).toHaveLength(3);
  });

  it('cancels one past due and one already cancelling too', async () => {
    await pays(
      'p:user_late',
      'sub_late',
      { state: 'past_due', grace_end: NOW + DAY },
      { status: 'past_due' },
    );
    await pays(
      'p:user_leaving',
      'sub_leaving',
      { state: 'cancelling', cancel_at_period_end: 1 },
      { cancel_at_period_end: true },
    );
    standings = { 'p:user_late': 'gone', 'p:user_leaving': 'gone' };
    expect(await sweep()).toBe(2);
    expect(cancels().sort()).toEqual(['sub_late', 'sub_leaving']);
    expect((await row('p:user_late'))?.state).toBe('ended');
    expect((await row('p:user_leaving'))?.state).toBe('ended');
  });

  it('cancels nothing without accounts saying `gone`', async () => {
    await pays('p:user_a', 'sub_a');
    const answers: (() => Response | Promise<Response>)[] = [
      () => Response.json({ owners: { 'p:user_a': 'unknown' } }),
      () => Response.json({ owners: { 'p:user_a': true } }),
      () => Response.json({ owners: {} }),
      () => Response.json({ owners: ['p:user_a'] }),
      () => Response.json({ owners: { 'p:user_b': 'gone' } }),
      () => Response.json(null),
      () => new Response('<html>', { status: 200 }),
      () => new Response(null, { status: 404 }),
      () => Response.json({ owners: { 'p:user_a': 'gone' } }, { status: 503 }),
      () => Promise.reject(new DOMException('timed out', 'TimeoutError')),
    ];
    for (const answer of answers) {
      instead = answer;
      expect(await sweep()).toBe(0);
    }
    expect(asked).toHaveLength(answers.length);
    // Nor with no credentials to ask with.
    instead = null;
    standings = { 'p:user_a': 'gone' };
    db.env.ACCOUNTS_CLIENT_SECRET = undefined;
    expect(await sweep()).toBe(0);
    expect(stripe.state.calls).toEqual([]);
    expect((await row('p:user_a'))?.state).toBe('active');
  });

  it('holds back when accounts reads as having lost its accounts, but not a deleted team', async () => {
    for (let n = 0; n < 8; n++) await pays(`p:user_${n}`, `sub_${n}`);
    await pays('t:team_gone', 'sub_t');
    standings = { 't:team_gone': 'gone' };
    for (let n = 0; n < 6; n++) standings[`p:user_${n}`] = 'gone';
    expect(await sweep()).toBe(1);
    expect(cancels()).toEqual(['sub_t']);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('too many accounts read as gone'),
      { gone: 6, asked: 8 },
    );
    // As many among far more that still stand is an ordinary run.
    for (let n = 8; n < 13; n++) await pays(`p:user_${n}`, `sub_${n}`);
    expect(await sweep()).toBe(6);
  });

  it('tries again next run when Stripe fails, and lets the row be meanwhile', async () => {
    await pays('p:user_gone', 'sub_1');
    standings = { 'p:user_gone': 'gone' };
    stripe.state.down = true;
    expect(await sweep()).toBe(0);
    expect((await row('p:user_gone'))?.state).toBe('active');
    stripe.state.down = false;
    expect(await sweep(NOW + GONE_CHECK_EVERY_MS)).toBe(1);
    expect(cancels()).toEqual(['sub_1']);
    // No key: Stripe would answer a retry with the failure it kept.
    expect(
      stripe.callsTo('DELETE', '/subscriptions/')[0]!.headers.get('Idempotency-Key'),
    ).toBeNull();
  });

  it('leaves a Stripe row alone while Stripe is not configured', async () => {
    await pays('p:user_gone', 'sub_1');
    standings = { 'p:user_gone': 'gone' };
    db.env.STRIPE_SECRET_KEY = '';
    expect(await sweep()).toBe(0);
    expect((await row('p:user_gone'))?.state).toBe('active');
  });

  it('counts one already cancelled, or that Stripe no longer has, as done', async () => {
    await pays('p:user_a', 'sub_a', {}, { status: 'canceled', ended_at: NOW / 1000 - 60 });
    await pays('p:user_b', 'sub_b');
    stripe.state.subscriptions.delete('sub_b');
    standings = { 'p:user_a': 'gone', 'p:user_b': 'gone' };
    expect(await sweep()).toBe(2);
    expect(cancels()).toEqual([]);
    expect(await row('p:user_a')).toMatchObject({ state: 'ended', ended_at: NOW - 60_000 });
    expect(await row('p:user_b')).toMatchObject({ state: 'ended', ended_at: NOW });
  });

  it('ends the row of one the sync no longer writes, once cancelled', async () => {
    await pays('p:user_gone', 'sub_1', {}, { price: 'price_old' });
    standings = { 'p:user_gone': 'gone' };
    expect(await sweep()).toBe(1);
    expect(cancels()).toEqual(['sub_1']);
    expect((await row('p:user_gone'))?.state).toBe('ended');
  });

  it('never cancels a subscription Stripe says is another owner’s now', async () => {
    // Half a merge: Stripe names the receiving organisation, the absorbed one's row is still here.
    await pays('o:org_from', 'sub_1');
    stripe.state.subscriptions.get('sub_1')!.metadata.owner = 'o:org_into';
    // And one that names nobody is left for a person to look at.
    await pays('p:user_gone', 'sub_2');
    stripe.state.subscriptions.get('sub_2')!.metadata = {};
    standings = { 'o:org_from': 'gone', 'p:user_gone': 'gone' };
    expect(await sweep()).toBe(1);
    expect(cancels()).toEqual([]);
    expect((await row('o:org_from'))?.state).toBe('ended');
    expect((await row('p:user_gone'))?.state).toBe('active');
  });

  it('ends a covered team’s row, and a gone organisation’s teams’, without touching Stripe for them', async () => {
    const mirror = { provider: 'organisation', provider_ref: 'o:org_1' };
    await pays('o:org_1', 'sub_o');
    for (const team of ['t:team_1', 't:team_2'] as const)
      await writeSubscriptionStatement(
        db.env.SUBSCRIPTION_DB,
        rowOf(team, NOW, { ...mirror, tier: 'team' }),
      ).run();
    standings = { 't:team_1': 'gone' };
    expect(await sweep()).toBe(1);
    expect(stripe.state.calls).toEqual([]);
    expect((await row('t:team_1'))?.state).toBe('ended');
    expect((await row('t:team_2'))?.state).toBe('active');
    standings = { 'o:org_1': 'gone' };
    expect(await sweep()).toBe(1);
    expect(cancels()).toEqual(['sub_o']);
    expect((await row('t:team_2'))?.state).toBe('ended');
  });

  it('ends the mock provider’s, and leaves a provider it does not know', async () => {
    await writeSubscriptionStatement(db.env.SUBSCRIPTION_DB, rowOf('p:user_mock', NOW)).run();
    await writeSubscriptionStatement(
      db.env.SUBSCRIPTION_DB,
      rowOf('p:user_other', NOW, { provider: 'other' }),
    ).run();
    standings = { 'p:user_mock': 'gone', 'p:user_other': 'gone' };
    expect(await sweep()).toBe(1);
    expect((await row('p:user_mock'))?.state).toBe('ended');
    expect((await row('p:user_other'))?.state).toBe('active');
  });

  it('asks in batches, and reaches every owner over its runs', async () => {
    const all = GONE_CHECKS_PER_SWEEP + 20;
    const statements = Array.from({ length: all }, (_, n) =>
      writeSubscriptionStatement(
        db.env.SUBSCRIPTION_DB,
        rowOf(`p:user_${String(n).padStart(4, '0')}`, NOW),
      ),
    );
    await db.env.SUBSCRIPTION_DB.batch(statements);
    await sweep();
    expect(asked.every((owners) => owners.length <= 100)).toBe(true);
    expect(asked.flat().length).toBeLessThanOrEqual(GONE_CHECKS_PER_SWEEP);
    await sweep(NOW + GONE_CHECK_EVERY_MS);
    expect(new Set(asked.flat()).size).toBe(all);
  });

  it('cancels no more than its cap a run, and is not held up by ones that keep failing', async () => {
    const teams = Array.from({ length: GONE_CANCELS_PER_RUN + 5 }, (_, n) => `t:team_${n + 10}`);
    for (const [n, team] of teams.entries()) {
      await pays(team as PayerScope, `sub_${n + 10}`);
      standings[team] = 'gone';
    }
    // As many as one run takes can never be cancelled.
    for (let n = 0; n < GONE_CANCELS_PER_RUN; n++)
      stripe.state.subscriptions.get(`sub_${n + 10}`)!.metadata = {};
    let ended = 0;
    for (let run = 0; run < 5; run++) ended += await sweep(NOW + run * GONE_CHECK_EVERY_MS);
    expect(ended).toBe(5);
  });

  it('goes on with the rest of the sweep when the database fails it', async () => {
    db.env.SUBSCRIPTION_DB = {
      prepare: () => {
        throw new Error('down');
      },
    } as unknown as D1Database;
    expect(await sweep()).toBe(0);
  });
});

describe('a checkout paid after the owner went', () => {
  const paid = async (owner: PayerScope) => {
    stripe.put(stripeSub(owner as never, NOW, { id: 'sub_9', price: 'price_team', quantity: 3 }));
    if (owner.startsWith('p:'))
      stripe.state.subscriptions.get('sub_9')!.items.data[0]!.price.id = 'price_pro';
    const event = { type: 'checkout.session.completed', object: { subscription: 'sub_9' } };
    return handleStripeWebhook(
      new Request(`${BASE}/stripe/webhook`, await webhookInit(event, NOW)),
      db.env,
      stripe.fetcher,
    );
  };

  it('is cancelled by the next sweep', async () => {
    standings = { 'p:user_gone': 'gone' };
    expect((await paid('p:user_gone')).status).toBe(200);
    expect((await row('p:user_gone'))?.state).toBe('active');
    expect(await sweep()).toBe(1);
    expect(cancels()).toEqual(['sub_9']);
  });

  it('is cancelled at once for an organisation, on accounts’ word and not on its 404', async () => {
    expect((await paid('o:org_gone')).status).toBe(200);
    expect(cancels()).toEqual([]);
    standings = { 'o:org_gone': 'gone' };
    expect((await paid('o:org_gone')).status).toBe(200);
    expect(cancels()).toEqual(['sub_9']);
    expect((await row('o:org_gone'))?.state).toBe('ended');
  });
});

describe('accounts’ poke', () => {
  const poke = (body: unknown, headers: Record<string, string> = {}, method = 'POST') =>
    handleOwnersGone(
      new Request(`${BASE}/owners-gone`, {
        method,
        headers,
        body: method === 'GET' ? undefined : JSON.stringify(body),
      }),
      db.env,
      undefined,
      stripe.fetcher,
    );

  it('has a gone owner’s subscription cancelled at once', async () => {
    await pays('p:user_gone', 'sub_p');
    await pays('t:team_gone', 'sub_t');
    standings = { 'p:user_gone': 'gone', 't:team_gone': 'gone' };
    const res = await poke({ owners: ['p:user_gone', 't:team_gone', 't:team_free', 7, 'x'] });
    expect(res.status).toBe(202);
    expect(cancels().sort()).toEqual(['sub_p', 'sub_t']);
    // Only an owner holding something is asked about.
    expect(asked.flat().sort()).toEqual(['p:user_gone', 't:team_gone']);
    // Again changes nothing.
    await poke({ owners: ['p:user_gone'] });
    expect(cancels()).toHaveLength(2);
  });

  it('does nothing when forged, and says the same either way', async () => {
    await pays('p:user_here', 'sub_1');
    const forged = await poke({ owners: ['p:user_here'] });
    const nobody = await poke({ owners: ['p:user_nobody'] });
    expect(await forged.text()).toBe(await nobody.text());
    expect(forged.status).toBe(nobody.status);
    expect(stripe.state.calls).toEqual([]);
    expect((await row('p:user_here'))?.state).toBe('active');
  });

  it('is no route for the internet, nor for anything malformed', async () => {
    expect((await poke({ owners: [] }, { 'CF-Connecting-IP': '203.0.113.7' })).status).toBe(404);
    expect((await poke(null, {}, 'GET')).status).toBe(405);
    expect((await poke({ owners: 'p:user_1' })).status).toBe(400);
    expect((await poke('nope')).status).toBe(400);
    expect(asked).toEqual([]);
  });

  it('answers before the work, which a failure never reaches', async () => {
    const work: Promise<unknown>[] = [];
    db.env.SUBSCRIPTION_DB = {
      prepare: () => {
        throw new Error('down');
      },
    } as unknown as D1Database;
    const res = await handleOwnersGone(
      new Request(`${BASE}/owners-gone`, { method: 'POST', body: '{"owners":["p:user_1"]}' }),
      db.env,
      (promise) => void work.push(promise),
    );
    expect(res.status).toBe(202);
    await expect(Promise.all(work)).resolves.toBeDefined();
  });

  it('is served by the Worker, with no CORS, and not at all with Pro off', async () => {
    const init = {
      method: 'POST',
      body: '{"owners":[]}',
      headers: { Origin: 'https://www.liveworkspace.app' },
    };
    const res = await call(db.env, '/owners-gone', init);
    expect(res.status).toBe(202);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    db.env.PRO_ENABLED = 'false';
    expect((await call(db.env, '/owners-gone', init)).status).toBe(404);
  });
});
