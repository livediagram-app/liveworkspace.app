// The internal routes over HTTP (subscription.md "Entitlement", "Meters"): an app's key, an owner's entitlement
// with its pooled limits, spends that can never pass the limit, gauges, and the item counts older apis still send.
import {
  isPerMemberLimit,
  SPEND_AMOUNT_MAX,
  SPEND_METER_LIMIT,
  SPEND_METERS,
  TIER_LIMITS,
  type Entitlement,
  type GaugeResult,
  type SpendResult,
} from '@liveworkspace/subscription';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readOwners } from './meters/usage';
import { testDb, type TestDb } from './test-sqlite-d1';
import { asApp, call, DAY, subscribe } from './test-kit';

const NOW = Date.UTC(2026, 10, 20, 12);

let db: TestDb;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  db = testDb();
});
afterEach(() => {
  vi.useRealTimers();
});

const post = async <T>(path: string, body: unknown): Promise<T> => {
  const res = await asApp(db.env, path, body);
  expect(res.status, `${path} ${JSON.stringify(body)}`).toBe(200);
  return (await res.json()) as T;
};
const status = async (path: string, body: unknown) => (await asApp(db.env, path, body)).status;

describe("an app's key", () => {
  it("is needed, and must be the named app's own", async () => {
    const body = { owner: 'p:user_ada' };
    expect((await call(db.env, '/internal/entitlement', { method: 'POST' })).status).toBe(401);
    expect((await asApp(db.env, '/entitlement', body, 'livediagram.app', 'lp-key')).status).toBe(
      401,
    );
    expect((await asApp(db.env, '/entitlement', body, 'example.app')).status).toBe(401);
    expect((await asApp(db.env, '/entitlement', body, 'livedesign.app', '')).status).toBe(401);
    expect((await asApp(db.env, '/entitlement', body, 'liveplanner.app', 'lp-key')).status).toBe(
      200,
    );
    expect((await asApp(db.env, '/entitlement', body, 'liveworkspace.app', 'lw-key')).status).toBe(
      200,
    );
  });

  it('opens nothing for an app whose key is unset, or blank', async () => {
    const body = { owner: 'p:user_ada' };
    const unset = testDb({ SUBSCRIPTION_KEY_LIVEDIAGRAM: undefined });
    expect((await asApp(unset.env, '/entitlement', body)).status).toBe(401);
    const blank = testDb({ SUBSCRIPTION_KEY_LIVEDIAGRAM: ' ' });
    expect((await asApp(blank.env, '/entitlement', body, 'livediagram.app', ' ')).status).toBe(401);
  });

  it('never answers a browser: no CORS, even to a preflight', async () => {
    const res = await call(db.env, '/internal/spend', {
      method: 'OPTIONS',
      headers: { Origin: 'https://www.liveplanner.app' },
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('answers 404 for a route there is not, 405 for a GET and 400 for a body it cannot read', async () => {
    expect(await status('/nothing', { owner: 'p:user_ada' })).toBe(404);
    expect(await status('/toString', { owner: 'p:user_ada' })).toBe(404);
    const get = await call(db.env, '/internal/entitlement', {
      headers: { Authorization: 'Bearer ld-key', 'X-Subscription-App': 'livediagram.app' },
    });
    expect(get.status).toBe(405);
    for (const body of [{}, { owner: 'x:1' }, { owner: 'p:' }, [], 'p:user_ada', null]) {
      expect(await status('/entitlement', body)).toBe(400);
    }
    expect(await status('/entitlement', { owner: 'p:user_ada', pad: 'x'.repeat(5000) })).toBe(400);
  });
});

describe('entitlement', () => {
  it('is Free for an owner that never subscribed', async () => {
    const got = await post<Entitlement>('/entitlement', { owner: 'p:user_ada' });
    expect(got).toMatchObject({ owner: 'p:user_ada', tier: 'free', seats: 1 });
    expect(got.limits).toMatchObject({
      spaceMembers: 5,
      automationRunsPerMonth: 250,
      historyDays: 7,
      trashDays: 7,
    });
  });

  it("is Pro for a subscribed person, and a member's Pro never reaches a team", async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    expect(await post<Entitlement>('/entitlement', { owner: 'p:user_ada' })).toMatchObject({
      tier: 'pro',
      limits: { spaceMembers: null, historyDays: null, trashDays: 30 },
    });
    expect((await post<Entitlement>('/entitlement', { owner: 't:team_1' })).tier).toBe('free');
  });

  it("pools a team's per-member limits by its seats", async () => {
    await subscribe(db.env, 't:team_1', NOW, { seats: 6 });
    expect(await post<Entitlement>('/entitlement', { owner: 't:team_1' })).toMatchObject({
      tier: 'pro',
      seats: 6,
      limits: {
        aiCreditsPerMonth: 1800,
        callMinutesPerMonth: 12_000,
        automationRunsPerMonth: 12_000,
        formResponsesPerMonth: 3000,
        imageStorageBytes: 30_000_000_000,
        spaceMembers: null,
        publicRoadmaps: null,
      },
    });
  });

  it('is the same for a My Work whichever of its two names it is asked by', async () => {
    await subscribe(db.env, 'p:user_ada', NOW, { seats: 2 });
    for (const owner of ['p:user_ada', 't:my_user_ada'])
      expect(await post<Entitlement>('/entitlement', { owner })).toMatchObject({
        // By the name it was asked by: the caller matches on it.
        owner,
        tier: 'pro',
        seats: 2,
        limits: { aiCreditsPerMonth: 600 },
      });
  });

  it('follows the clock on every read, with no sweep', async () => {
    await subscribe(db.env, 'p:user_ada', NOW, {
      state: 'cancelling',
      period_end: NOW + DAY,
    });
    await subscribe(db.env, 'p:user_bea', NOW, {
      state: 'past_due',
      grace_end: NOW + 7 * DAY,
      period_end: NOW + DAY,
    });
    await subscribe(db.env, 'p:user_cy', NOW, { period_end: NOW + DAY });
    const tier = async (owner: string) => (await post<Entitlement>('/entitlement', { owner })).tier;
    vi.setSystemTime(NOW + DAY);
    expect(await tier('p:user_ada')).toBe('free');
    expect(await tier('p:user_bea')).toBe('pro');
    // An active one is still Pro while its renewal is on its way, for three days and no longer.
    expect(await tier('p:user_cy')).toBe('pro');
    vi.setSystemTime(NOW + 4 * DAY - 1);
    expect(await tier('p:user_cy')).toBe('pro');
    vi.setSystemTime(NOW + 4 * DAY);
    expect(await tier('p:user_cy')).toBe('free');
    vi.setSystemTime(NOW + 7 * DAY);
    expect(await tier('p:user_bea')).toBe('free');
  });
});

describe('spend', () => {
  const spend = (owner: string, meter: string, amount: unknown = 1) =>
    post<SpendResult>('/spend', { owner, meter, amount });

  it('counts up to the limit and refuses past it, spending nothing', async () => {
    expect(await spend('p:user_ada', 'aiCredits', 49)).toEqual({
      ok: true,
      used: 49,
      limit: 50,
      tier: 'free',
    });
    expect(await spend('p:user_ada', 'aiCredits', 2)).toEqual({
      ok: false,
      used: 49,
      limit: 50,
      tier: 'free',
    });
    expect(await spend('p:user_ada', 'aiCredits', 1)).toEqual({
      ok: true,
      used: 50,
      limit: 50,
      tier: 'free',
    });
    expect(await spend('p:user_ada', 'aiCredits', 1)).toEqual({
      ok: false,
      used: 50,
      limit: 50,
      tier: 'free',
    });
  });

  it('refuses a first spend larger than the limit', async () => {
    expect(await spend('p:user_ada', 'aiCredits', 51)).toEqual({
      ok: false,
      used: 0,
      limit: 50,
      tier: 'free',
    });
  });

  it("spends Free's 250 automation runs, then refuses the next", async () => {
    expect(await spend('p:user_ada', 'automationRuns', 250)).toEqual({
      ok: true,
      used: 250,
      limit: 250,
      tier: 'free',
    });
    expect(await spend('p:user_ada', 'automationRuns')).toEqual({
      ok: false,
      used: 250,
      limit: 250,
      tier: 'free',
    });
  });

  it('ignores a retired meter’s counter: Webhook Deliveries spends nothing now', async () => {
    db.sql
      .prepare(
        "INSERT INTO spend_counters VALUES ('p:user_ada', 'webhookDeliveries', '2026-11', 5, 0)",
      )
      .run();
    expect(
      await status('/spend', { owner: 'p:user_ada', meter: 'webhookDeliveries', amount: 1 }),
    ).toBe(400);
    expect(
      (await readOwners(db.env.SUBSCRIPTION_DB, ['p:user_ada'], NOW)).usage.get('p:user_ada'),
    ).toBeUndefined();
  });

  it("spends at the owner's tier: Pro's limit, pooled by the space's seats", async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    await subscribe(db.env, 't:team_1', NOW, { seats: 4 });
    expect(await spend('p:user_ada', 'aiCredits', 300)).toMatchObject({
      ok: true,
      limit: 300,
      tier: 'pro',
    });
    expect(await spend('p:user_ada', 'aiCredits')).toMatchObject({
      ok: false,
      used: 300,
      tier: 'pro',
    });
    expect(await spend('t:team_1', 'callMinutes', 1000)).toMatchObject({
      ok: true,
      limit: 8000,
      tier: 'pro',
    });
    // Automation runs and form responses pool by member too; emails to boards have no limit on Pro.
    expect(await spend('t:team_1', 'automationRuns', 5)).toMatchObject({ ok: true, limit: 8000 });
    expect(await spend('t:team_1', 'emailToBoard')).toMatchObject({ ok: true, limit: null });
    expect(await spend('t:team_1', 'formResponses')).toMatchObject({ ok: true, limit: 2000 });
  });

  const POOLED = SPEND_METERS.filter((meter) => isPerMemberLimit(SPEND_METER_LIMIT[meter]));
  for (const meter of POOLED) {
    it(`takes ${meter} up to the space's seats times a member's, and refuses the very next`, async () => {
      const each = TIER_LIMITS.pro[SPEND_METER_LIMIT[meter]] as number;
      for (const [owner, seats] of [
        ['p:user_ada', 1],
        ['p:user_bea', 2],
        ['t:team_1', 1],
        ['t:team_2', 3],
        // More than the most people a space once held: all of them count.
        ['t:team_big', 250],
      ] as const) {
        const limit = each * seats;
        await subscribe(db.env, owner, NOW, { seats });
        db.sql
          .prepare("INSERT INTO spend_counters VALUES (?, ?, '2026-11', ?, 0)")
          .run(owner, meter, limit - 1);
        expect(await spend(owner, meter, 2), owner).toMatchObject({ ok: false, used: limit - 1 });
        const paid = { limit, tier: 'pro' };
        expect(await spend(owner, meter), owner).toEqual({ ok: true, used: limit, ...paid });
        expect(await spend(owner, meter), owner).toEqual({ ok: false, used: limit, ...paid });
      }
    });
  }

  it('pools the four monthly limits a member adds to', () => {
    expect(POOLED).toEqual(['automationRuns', 'formResponses', 'aiCredits', 'callMinutes']);
  });

  it('spends one pool for a My Work, whichever of its two names is sent', async () => {
    expect(await spend('p:user_ada', 'aiCredits', 30)).toMatchObject({ ok: true, used: 30 });
    expect(await spend('t:my_user_ada', 'aiCredits', 20)).toMatchObject({ ok: true, used: 50 });
    expect(await spend('p:user_ada', 'aiCredits')).toMatchObject({ ok: false, used: 50 });
  });

  it('spends at Pro for a row of the tier a team’s Pro had before', async () => {
    await subscribe(db.env, 't:team_1', NOW, { tier: 'team' as never, seats: 2 });
    expect(await spend('t:team_1', 'aiCredits', 600)).toEqual({
      ok: true,
      used: 600,
      limit: 600,
      tier: 'pro',
    });
    expect((await spend('t:team_1', 'aiCredits')).ok).toBe(false);
  });

  it('falls back to the Free limit the moment the clock ends the subscription', async () => {
    await subscribe(db.env, 'p:user_ada', NOW, { state: 'cancelling', period_end: NOW + DAY });
    expect(await spend('p:user_ada', 'aiCredits', 60)).toMatchObject({ ok: true, tier: 'pro' });
    vi.setSystemTime(NOW + DAY);
    expect(await spend('p:user_ada', 'aiCredits')).toEqual({
      ok: false,
      used: 60,
      limit: 50,
      tier: 'free',
    });
  });

  it('keeps past_due spending at the paid tier through the grace', async () => {
    await subscribe(db.env, 'p:user_ada', NOW, {
      state: 'past_due',
      grace_end: NOW + 7 * DAY,
      period_end: NOW,
    });
    // Past Free's 250 is still within Pro's 2,000 through the grace, and refused once it ends.
    expect(await spend('p:user_ada', 'automationRuns', 501)).toMatchObject({
      ok: true,
      tier: 'pro',
    });
    vi.setSystemTime(NOW + 7 * DAY);
    expect(await spend('p:user_ada', 'automationRuns')).toMatchObject({
      ok: false,
      tier: 'free',
    });
  });

  it('starts again each UTC month and keeps owners and meters apart', async () => {
    await spend('p:user_ada', 'aiCredits', 50);
    expect((await spend('p:user_bea', 'aiCredits', 50)).ok).toBe(true);
    expect((await spend('p:user_ada', 'callMinutes', 50)).used).toBe(50);
    vi.setSystemTime(Date.UTC(2026, 11, 1));
    expect(await spend('p:user_ada', 'aiCredits')).toMatchObject({ ok: true, used: 1 });
  });

  it('never passes the limit under concurrent spends', async () => {
    const results = await Promise.all(
      Array.from({ length: 80 }, () => spend('p:user_ada', 'aiCredits')),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(50);
    expect(db.sql.prepare('SELECT used FROM spend_counters').get()).toEqual({ used: 50 });
    const uneven = await Promise.all(
      Array.from({ length: 30 }, () => spend('p:user_bea', 'aiCredits', 7)),
    );
    expect(uneven.filter((result) => result.ok)).toHaveLength(7);
    expect(
      db.sql.prepare("SELECT used FROM spend_counters WHERE owner = 'p:user_bea'").get(),
    ).toEqual({ used: 49 });
  });

  it('takes a positive whole amount up to the largest single spend, and a known meter', async () => {
    for (const amount of [0, -1, 1.5, '1', null, SPEND_AMOUNT_MAX + 1, Number.MAX_SAFE_INTEGER]) {
      expect(await status('/spend', { owner: 'p:user_ada', meter: 'aiCredits', amount })).toBe(400);
    }
    expect(await status('/spend', { owner: 'p:user_ada', meter: 'aiCredits' })).toBe(400);
    expect(await status('/spend', { owner: 'p:user_ada', meter: 'rules', amount: 1 })).toBe(400);
    await subscribe(db.env, 'p:user_ada', NOW);
    expect((await spend('p:user_ada', 'callMinutes', SPEND_AMOUNT_MAX)).ok).toBe(true);
  });

  it('is one statement on the way through, well inside a CPU budget', async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    const prepare = vi.spyOn(db.env.SUBSCRIPTION_DB, 'prepare');
    await spend('p:user_ada', 'automationRuns');
    expect(prepare).toHaveBeenCalledTimes(1);
    prepare.mockClear();
    await post<Entitlement>('/entitlement', { owner: 'p:user_ada' });
    expect(prepare).toHaveBeenCalledTimes(1);
    const ms = await cpuMsOfAsync(async () => {
      for (let i = 0; i < 200; i++) await spend('p:user_ada', 'automationRuns');
    });
    expect(ms).toBeLessThan(cpuBudgetMs(1500));
  });
});

describe('gauges', () => {
  const gauge = (body: Record<string, unknown>) =>
    post<GaugeResult>('/gauge', { owner: 'p:user_ada', ...body });
  const add = (key: string, owner = 'p:user_ada') =>
    gauge({ owner, gauge: 'publicRoadmaps', op: 'add', key });

  // Public roadmaps are Pro's alone (owner, 2026-12-06): Free holds none, Pro any number.
  it('refuses every add on a tier that holds none, recording nothing', async () => {
    expect(await add('board-1')).toEqual({ ok: false, used: 0, limit: 0, tier: 'free' });
    expect(db.sql.prepare('SELECT key FROM gauge_entries').all()).toEqual([]);
  });

  it('answers an entry already there as a success that changes nothing', async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    await add('board-1');
    expect(await add('board-1')).toEqual({ ok: true, used: 1, limit: null, tier: 'pro' });
    expect(db.sql.prepare('SELECT key FROM gauge_entries').all()).toEqual([{ key: 'board-1' }]);
  });

  it('frees room when an entry is removed, and removing one never there is fine', async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    await add('board-1');
    expect(await gauge({ gauge: 'publicRoadmaps', op: 'remove', key: 'board-1' })).toMatchObject({
      ok: true,
      used: 0,
    });
    expect(await gauge({ gauge: 'publicRoadmaps', op: 'remove', key: 'never' })).toMatchObject({
      ok: true,
      used: 0,
    });
    expect((await add('board-2')).ok).toBe(true);
  });

  it("counts against the owner's tier, with no limit where the tier has none", async () => {
    await subscribe(db.env, 'p:user_ada', NOW);
    await subscribe(db.env, 't:team_1', NOW);
    for (let i = 0; i < 10; i++) expect((await add(`board-${i}`)).ok).toBe(true);
    expect(await add('board-10')).toEqual({ ok: true, used: 11, limit: null, tier: 'pro' });
    for (let i = 0; i < 12; i++) await add(`board-${i}`, 't:team_1');
    expect(await add('board-12', 't:team_1')).toEqual({
      ok: true,
      used: 13,
      limit: null,
      tier: 'pro',
    });
  });

  it('keeps what an owner holds over a new limit, and adds no more', async () => {
    await subscribe(db.env, 'p:user_ada', NOW, { state: 'cancelling', period_end: NOW + DAY });
    for (let i = 0; i < 4; i++) await add(`board-${i}`);
    vi.setSystemTime(NOW + DAY);
    expect(await add('board-9')).toEqual({ ok: false, used: 4, limit: 0, tier: 'free' });
    expect(await add('board-0')).toMatchObject({ ok: true, used: 4 });
  });

  it('never passes the limit under concurrent adds', async () => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => add(`board-${i}`)));
    expect(results.filter((result) => result.ok)).toHaveLength(0);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM gauge_entries').get()).toEqual({ n: 0 });
  });

  it('holds nothing of what media counts: Image Storage and Walkthroughs Stored are not gauges here', async () => {
    for (const body of [
      { gauge: 'imageStorageBytes', op: 'set', value: 77 },
      { gauge: 'publicRoadmaps', op: 'set', value: 77 },
      { gauge: 'walkthroughsStored', op: 'add', key: 'w1' },
      { gauge: 'imageStorageBytes', op: 'add', key: 'i1' },
    ]) {
      expect(await status('/gauge', { owner: 'p:user_ada', ...body })).toBe(400);
    }
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM gauge_entries').get()).toEqual({ n: 0 });
  });

  it('refuses a request it cannot read', async () => {
    const bad = [
      { gauge: 'rules', op: 'add', key: 'k' },
      { gauge: 'publicRoadmaps', op: 'add' },
      { gauge: 'publicRoadmaps', op: 'add', key: '' },
      { gauge: 'publicRoadmaps', op: 'add', key: 'k'.repeat(201) },
      { gauge: 'publicRoadmaps', op: 'drop', key: 'k' },
    ];
    for (const body of bad)
      expect(await status('/gauge', { owner: 'p:user_ada', ...body })).toBe(400);
  });
});

// An api from before still tells each item's count of rules and pages.
describe('item counts', () => {
  it('of rules and pages are answered with a yes, whatever they say, and kept nowhere', async () => {
    for (const meter of ['rules', 'pages']) {
      for (const owner of ['p:user_ada', 't:team_1', 't:my_user_ada']) {
        for (const rest of [
          { item: 'plan-1', used: 20_000, adding: true },
          { item: 'x', used: 0 },
        ])
          expect(await post('/item-count', { owner, meter, ...rest })).toEqual({
            ok: true,
            used: 0,
            limit: null,
            tier: 'free',
          });
      }
    }
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM item_usage').get()).toEqual({ n: 0 });
    expect(
      (await readOwners(db.env.SUBSCRIPTION_DB, ['p:user_ada'], NOW)).usage.get('p:user_ada'),
    ).toBeUndefined();
  });

  it('of anything else, or for no owner, are refused', async () => {
    for (const meter of ['aiCredits', 'publicRoadmaps', 'toString', '', null, 7, undefined])
      expect(
        await status('/item-count', { owner: 'p:user_ada', meter, item: 'i', used: 1 }),
        String(meter),
      ).toBe(400);
    for (const owner of ['nobody', 'o:org_1', undefined])
      expect(await status('/item-count', { owner, meter: 'rules' }), String(owner)).toBe(400);
  });
});

describe('usage for several owners at once', () => {
  it('reads every owner in one batch, spend and gauges together', async () => {
    await subscribe(db.env, 't:team_1', NOW);
    await post('/spend', { owner: 'p:user_ada', meter: 'aiCredits', amount: 4 });
    await post('/spend', { owner: 't:team_1', meter: 'callMinutes', amount: 9 });
    await post('/gauge', { owner: 't:team_1', gauge: 'publicRoadmaps', op: 'add', key: 'w1' });
    await post('/gauge', { owner: 't:team_1', gauge: 'publicRoadmaps', op: 'add', key: 'w2' });
    const batch = vi.spyOn(db.env.SUBSCRIPTION_DB, 'batch');
    const read = await readOwners(
      db.env.SUBSCRIPTION_DB,
      ['p:user_ada', 't:team_1', 't:team_1', 'p:nobody'],
      NOW,
    );
    expect(batch).toHaveBeenCalledTimes(1);
    expect([...read.subscriptions.keys()]).toEqual(['t:team_1']);
    expect(read.usage.get('p:user_ada')).toEqual({ aiCredits: { used: 4 } });
    expect(read.usage.get('t:team_1')).toEqual({
      callMinutes: { used: 9 },
      publicRoadmaps: { used: 2 },
    });
    expect(read.usage.has('p:nobody')).toBe(false);
  });

  it('reads more owners than one statement binds in one batch, and ignores a meter it does not know', async () => {
    db.sql
      .prepare("INSERT INTO spend_counters VALUES ('p:user_ada', 'retired', '2026-11', 5, 0)")
      .run();
    db.sql.prepare("INSERT INTO gauge_entries VALUES ('p:user_ada', 'retired', 'k', 0)").run();
    // A rule count kept from when each item told one: nothing reads it.
    db.sql.prepare("INSERT INTO item_usage VALUES ('p:user_ada', 'rules', 'i', 5, 0)").run();
    await post('/spend', { owner: 'p:user_199', meter: 'aiCredits', amount: 2 });
    const owners = Array.from({ length: 200 }, (_, i) => `p:user_${i}` as const);
    const batch = vi.spyOn(db.env.SUBSCRIPTION_DB, 'batch');
    const read = await readOwners(db.env.SUBSCRIPTION_DB, ['p:user_ada', ...owners], NOW);
    expect(batch).toHaveBeenCalledTimes(1);
    expect(read.usage.get('p:user_199')).toEqual({ aiCredits: { used: 2 } });
    expect(read.usage.get('p:user_ada')).toBeUndefined();
  });
});
