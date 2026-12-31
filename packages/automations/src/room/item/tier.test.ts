// An item's Automations on its owner's tier, in every app (liveworkspace/docs/specs/018-automations/automations.md
// "Runs, limits and loops"; 019-subscription "Tiers and limits"): the owner's runs a month spent, AI credits
// spent, the fixed per-item bounds on every tier with no rule counted, and nothing asked with Pro off.
// The subscription service is a stand-in.
import { answerEvents, fakeFetch, streamResponse } from '@liveworkspace/ai/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUILT_IN_CEILING_PER_ITEM_PER_DAY,
  ItemTier,
  subscriptionClientOf,
  type EntitlementCache,
  type SubscriptionFetcher,
  type TierHead,
} from '@liveworkspace/subscription';
import { fakeSubscription, type FakeSubscription } from '@liveworkspace/subscription/testing';
import { AI_CREDITS_UNCHECKED, AI_CREDITS_USED, aiCappedWords, aiCeilingWords } from '../../ai';
import { aiDraftCeilingWords } from '../../ai-draft';
import { AUTOMATION_AI_PER_DAY, AUTOMATION_RULES_MAX } from '../../limits';
import type { ItemEvent, ItemRun } from '../../item';
import type { AutomationsAi } from '../automation-ai';
import { makeHookSecret, type HookCall } from '../automation-incoming';
import { listRuns } from '../automation-log';
import { MESSAGE_RUNS_USED } from '../automation-sends';
import { listTier, RUNS_USED } from '../tier';
import { answerItemHook } from './hook';
import { queueItemEvent } from './intake';
import type { ItemCaller } from './route-kit';
import { handleItemAutomationRoutes } from './routes';
import { ANA, world, type World } from './test-kit';
import { runItemAutomations } from './wake';

const OWNER = 'user_ana';
const ME = `t:my_${OWNER}`;
const EDITOR: ItemCaller = { editor: true, signedIn: true, person: ANA, reader: true };

let fake: FakeSubscription;
let cache: EntitlementCache;
let head: TierHead | null;
let fetcher: SubscriptionFetcher;
let tier: ItemTier;
let deferred: Promise<unknown>[];

function proWorld(
  tiers: Parameters<typeof fakeSubscription>[0] = {},
  over: Parameters<typeof world>[0] = {},
  pro = true,
): World {
  cache = new Map();
  fake = fakeSubscription(tiers, () => cache.clear());
  fetcher = fake.fetcher;
  head = { ownerId: OWNER, teamId: null, name: 'Launch Plan' };
  deferred = [];
  const env = {
    PRO_ENABLED: pro ? 'true' : 'false',
    SUBSCRIPTION_KEY: 'key',
    SUBSCRIPTION: { fetch: (input: string, init?: RequestInit) => fetcher.fetch(input, init) },
  };
  tier = new ItemTier({
    client: () => subscriptionClientOf(env, 'livedocuments.app', { cache }),
    head: () => head,
    defer: (work) => void deferred.push(work),
  });
  return world(over, { tier: () => tier });
}

async function call(
  w: World,
  method: string,
  path: string,
  body?: unknown,
  caller: ItemCaller = EDITOR,
) {
  const url = new URL(`https://app.example/api/documents/item-1/automations${path}`);
  const response = await handleItemAutomationRoutes({
    engine: w.engine,
    method,
    segments: url.pathname.split('/').slice(5),
    url,
    caller,
    request: new Request(url, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  });
  const text = await response!.text();
  return {
    status: response!.status,
    body: (text ? JSON.parse(text) : {}) as Record<string, unknown>,
  };
}
const rules = (w: World, n: number) => {
  for (let i = 0; i < n; i += 1) w.rule({ name: `Rule ${i}` });
};
const body = (name: string) => ({
  name,
  trigger: { kind: 'manual' },
  conditions: [],
  steps: [{ kind: 'take_snapshot', name: 'Kept' }],
  chain: false,
  timeZone: 'UTC',
});
let n = 0;
const joined = (): ItemEvent => ({
  id: `e${(n += 1)}`,
  kind: 'joined',
  at: Date.now(),
  by: ANA,
  role: 'editor',
});
const fire = async (w: World) => {
  vi.setSystemTime(Date.now() + 1000);
  queueItemEvent(w.sql, w.engine, joined());
  await runItemAutomations(w.engine, Date.now());
  return listRuns<ItemRun>(w.sql, { limit: 50 });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.UTC(2027, 0, 4, 12));
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the Rules list', () => {
  it('says the fixed bounds and the owner, and the same bounds with Pro off', async () => {
    const w = proWorld();
    expect((await call(w, 'GET', '')).body).toMatchObject({
      runsPerDay: 1000,
      rulesMax: 50,
      owner: ME,
    });
    const off = proWorld({}, {}, false);
    const listed = (await call(off, 'GET', '')).body;
    expect(listed).toMatchObject({ runsPerDay: 1000, rulesMax: 50 });
    expect(listed['owner']).toBeUndefined();
    expect(fake.calls).toEqual([]);
  });

  it('keeps the fixed bounds while the room has no tier yet', async () => {
    const w = world({}, { tier: () => null });
    expect((await call(w, 'GET', '')).body).toMatchObject({ runsPerDay: 1000, rulesMax: 50 });
  });

  it('names no owner for a guest’s item, which holds the same 50, and none for an item that is nobody’s', async () => {
    const w = proWorld();
    head = { ownerId: 'guest_1', teamId: null, name: 'Guest Plan' };
    expect((await call(w, 'GET', '')).body).toMatchObject({ rulesMax: 50, guest: true });
    head = null;
    const nobody = (await call(w, 'GET', '')).body;
    expect(nobody).toMatchObject({ rulesMax: 50 });
    expect(nobody['owner']).toBeUndefined();
    expect(listTier({ runsPerDay: 1, rulesMax: 1 }, null)).toEqual({ runsPerDay: 1, rulesMax: 1 });
  });
});

describe('rules on any tier', () => {
  const full = { status: 409, body: { error: 'automation_rules_full' } };

  it('adds, copies and turns on a 26th rule in a Free owner’s item, and tells the service nothing of it', async () => {
    const w = proWorld();
    rules(w, 25);
    const added = await call(w, 'POST', '', body('Twenty-sixth'));
    expect(added.status).toBe(201);
    expect(added.body['rule']).toMatchObject({ enabled: true });
    expect((await call(w, 'POST', '/r1/duplicate')).status).toBe(201);
    const { id } = added.body['rule'] as { id: string };
    expect((await call(w, 'POST', `/${id}/toggle`, { enabled: false })).status).toBe(200);
    expect(await call(w, 'POST', `/${id}/toggle`, { enabled: true })).toMatchObject({
      status: 200,
      body: { rule: { enabled: true } },
    });
    expect((await call(w, 'DELETE', '/r1')).status).toBe(204);
    await Promise.all(deferred);
    expect(fake.calls.filter((c) => c.path !== 'entitlement')).toEqual([]);
  });

  it.each(['free', 'pro'] as const)(
    'refuses an add and a copy at the item’s own 50 on %s, with no tier named',
    async (on) => {
      const w = proWorld({ [ME]: on });
      rules(w, AUTOMATION_RULES_MAX);
      expect(await call(w, 'POST', '', body('Fifty-first'))).toEqual(full);
      expect(await call(w, 'POST', '/r1/duplicate')).toEqual(full);
      expect(w.engine.store.count()).toBe(AUTOMATION_RULES_MAX);
    },
  );

  it('refuses a guest’s item at the same 50, in the same words', async () => {
    const w = proWorld();
    head = { ownerId: 'guest_1', teamId: null, name: 'Guest Plan' };
    rules(w, AUTOMATION_RULES_MAX - 1);
    expect((await call(w, 'POST', '', body('Fiftieth'))).status).toBe(201);
    expect(await call(w, 'POST', '', body('Fifty-first'))).toEqual(full);
  });

  it('switches nothing on while the item holds more than its 50, and does again at it', async () => {
    const w = proWorld();
    rules(w, AUTOMATION_RULES_MAX + 1);
    expect((await call(w, 'POST', '/r1/toggle', { enabled: false })).status).toBe(200);
    expect(await call(w, 'POST', '/r1/toggle', { enabled: true })).toEqual(full);
    expect((await call(w, 'DELETE', '/r2')).status).toBe(204);
    expect((await call(w, 'POST', '/r1/toggle', { enabled: true })).status).toBe(200);
  });
});

// The day's fixed runs, for the bound's tests.
const fillDay = (w: World, n: number, at: number) =>
  w.sql.exec(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO automation_runs (id, rule_id, at, result, body) SELECT 'x' || i, 'r', ?, 'done', '{}' FROM n`,
    n,
    at,
  );

describe('runs over the owner’s month', () => {
  it('spends one of the owner’s runs for a run that acts, and none for a No Match', async () => {
    const w = proWorld();
    w.rule({ trigger: { kind: 'joined' } });
    w.rule({
      trigger: { kind: 'joined' },
      conditions: [{ kind: 'made_up' }],
    });
    const runs = await fire(w);
    expect(runs.map((r) => r.result).sort()).toEqual(['done', 'no_match']);
    expect(fake.spent.get(`${ME}:automationRuns`)).toBe(1);
    expect(w.engine.store.runsPerDay).toBe(1000);
  });

  it('with the month used, runs nothing, says so once a rule a day, and keeps the rule on', async () => {
    const w = proWorld();
    const rule = w.rule({ trigger: { kind: 'joined' } });
    fake.spent.set(`${ME}:automationRuns`, 250);
    expect(await fire(w)).toMatchObject([{ result: 'skipped', reason: RUNS_USED }]);
    vi.setSystemTime(Date.now() + 61_000);
    expect(await fire(w)).toHaveLength(1);
    expect(w.engine.store.get(rule.id)?.enabled).toBe(true);
    expect(w.engine.store.get(rule.id)?.paused).toBeUndefined();
    // The month turns: it runs again.
    vi.setSystemTime(Date.UTC(2027, 1, 1, 0, 5));
    fake.spent.clear();
    const runs = await fire(w);
    expect(runs.filter((r) => r.result === 'done')).toHaveLength(1);
  });

  it('measures the calls: one spend a run that acts, and none at all once a refusal says the month is used', async () => {
    const w = proWorld();
    const n = 10;
    for (let i = 0; i < n; i += 1) w.rule({ name: `Rule ${i}`, trigger: { kind: 'joined' } });
    const wake = async (events: number) => {
      vi.setSystemTime(Date.now() + 1000);
      for (let e = 0; e < events; e += 1) queueItemEvent(w.sql, w.engine, joined());
      const before = fake.to('spend').length;
      await runItemAutomations(w.engine, Date.now());
      return fake.to('spend').length - before;
    };
    // Every rule acts on each of the 3 events: 30 runs, 30 spends.
    expect(await wake(3)).toBe(3 * n);
    // The month runs out partway: the first refusal stops every later ask in the wake, whatever is queued.
    fake.spent.set(`${ME}:automationRuns`, 250 - 5);
    expect(await wake(3)).toBe(6);
    const lines = listRuns<ItemRun>(w.sql, { limit: 200 }).filter((r) => r.reason === RUNS_USED);
    // One line a rule a day (every rule met the used month on a later event), never one a trigger.
    expect(lines).toHaveLength(n);
    // Within the minute, a new wake asks nothing either.
    expect(await wake(2)).toBe(0);
  });

  it('pools a space’s runs over its members: two share 4,000, and the refusal says the pool', async () => {
    const TEAM = 't:team_1';
    const w = proWorld({ [TEAM]: 'pro' });
    head = { ownerId: OWNER, teamId: 'team_1', name: 'Launch Plan' };
    fake.seats.set(TEAM, 2);
    w.rule({ id: 'by-hand', trigger: { kind: 'manual' } });
    w.rule({ trigger: { kind: 'joined' } });
    fake.spent.set(`${TEAM}:automationRuns`, 3999);
    expect(await fire(w)).toMatchObject([{ result: 'done' }]);
    expect(fake.spent.get(`${TEAM}:automationRuns`)).toBe(4000);
    expect(await call(w, 'POST', '/by-hand/run', {})).toEqual({
      status: 429,
      body: {
        error: 'automation_runs_used',
        limit: 'automationRunsPerMonth',
        used: 4000,
        max: 4000,
      },
    });
  });

  it('runs on, uncounted, when the service refused the request itself', async () => {
    const w = proWorld();
    w.rule({ trigger: { kind: 'joined' } });
    await tier.refresh();
    fetcher = { fetch: () => Promise.resolve(new Response('no', { status: 403 })) };
    const [run] = await fire(w);
    expect(run!.result).toBe('done');
  });

  it('refuses Run Rule with the month used in the tier’s numbers, until the first of next month', async () => {
    const w = proWorld();
    w.rule({ id: 'by-hand', trigger: { kind: 'manual' } });
    fake.spent.set(`${ME}:automationRuns`, 250);
    const url = new URL('https://app.example/api/documents/item-1/automations/by-hand/run');
    const response = await handleItemAutomationRoutes({
      engine: w.engine,
      method: 'POST',
      segments: url.pathname.split('/').slice(5),
      url,
      caller: EDITOR,
      request: new Request(url, { method: 'POST', body: '{}' }),
    });
    expect(response!.status).toBe(429);
    expect(await response!.json()).toEqual({
      error: 'automation_runs_used',
      limit: 'automationRunsPerMonth',
      used: 250,
      max: 250,
    });
    expect(Number(response!.headers.get('Retry-After'))).toBe(
      (Date.UTC(2027, 1, 1) - Date.now()) / 1000,
    );
  });

  it('refuses Run Rule past the item’s 1,000 a day with no tier named', async () => {
    const w = proWorld();
    w.rule({ id: 'by-hand', trigger: { kind: 'manual' } });
    fillDay(w, 1000, Date.now());
    expect(await call(w, 'POST', '/by-hand/run', {})).toEqual({
      status: 429,
      body: { error: 'automation_budget_spent' },
    });
  });

  it('refuses an Incoming Webhook call past the day’s runs, and while the month is known used', async () => {
    const w = proWorld();
    const rule = w.rule({ trigger: { kind: 'incoming_webhook' } });
    const now = Date.now();
    const { secret } = await makeHookSecret(w.kit.hookUrl, w.sql, rule.id, now);
    const hookCall: HookCall = {
      body: new TextEncoder().encode('{}'),
      authorization: `Bearer ${secret}`,
      signature: null,
    };
    w.engine.store.runsUsed = { at: now, until: now + 1000, used: 500, max: 500 };
    expect(await answerItemHook(w.engine, rule.id, hookCall, now)).toMatchObject({
      status: 429,
      body: { error: 'automation_runs_used', limit: 'automationRunsPerMonth', used: 500, max: 500 },
    });
    // Past the minute the room asks again rather than refuse.
    expect(w.engine.store.monthUsed(now + 61_000)).toBeNull();
    fillDay(w, 1000, now);
    expect(await answerItemHook(w.engine, rule.id, hookCall, now)).toMatchObject({
      status: 429,
      body: { error: 'automation_budget_spent' },
    });
  });
});

describe('spends', () => {
  const summarise = (w: World) => {
    w.addTab('t1');
    w.rule({
      trigger: { kind: 'joined' },
      steps: [
        { kind: 'ai', task: 'summarise', tab: 't1' },
        { kind: 'take_snapshot', name: 'S: {{summary}}' },
      ],
    });
  };
  const ai: AutomationsAi = { run: () => Promise.resolve({ response: { summary: 'All good' } }) };

  it('spends an AI credit for an AI step, and skips the step with its place back when the month is used', async () => {
    const w = proWorld({}, { ai: { client: ai } });
    summarise(w);
    const [ran] = await fire(w);
    expect(ran!.result).toBe('done');
    expect(fake.spent.get(`${ME}:aiCredits`)).toBe(1);
    fake.spent.set(`${ME}:aiCredits`, 50);
    const [skipped] = await fire(w);
    expect(skipped!.result).toBe('skipped');
    expect(skipped!.reason).toBe(AI_CREDITS_USED);
    // The ask was not made: the day counts only the first.
    expect(w.sql.exec('SELECT asks FROM automation_ai_days').toArray()[0]).toEqual({ asks: 1 });
  });

  // Work Tracker 1588 (019 "Credits first, ceilings behind"): with Pro on the credits are the limit, the day's
  // 50 asks only an abuse ceiling said with no figure; with Pro off the day's 50 as it was.
  const fillAi = (w: World, asks: number) =>
    w.sql.exec(
      'INSERT OR REPLACE INTO automation_ai_days (day, asks) VALUES (?, ?)',
      Math.floor((Date.now() + 1000) / 86_400_000) * 86_400_000,
      asks,
    );

  it('with Pro on runs an AI step past the day’s asks on credits, and stops only at the ceiling', async () => {
    const w = proWorld({}, { ai: { client: ai } });
    summarise(w);
    fillAi(w, AUTOMATION_AI_PER_DAY);
    const [ran] = await fire(w);
    expect(ran!.result).toBe('done');
    expect(fake.spent.get(`${ME}:aiCredits`)).toBe(1);
    fillAi(w, BUILT_IN_CEILING_PER_ITEM_PER_DAY);
    const [capped] = await fire(w);
    expect(capped!.result).toBe('skipped');
    expect(capped!.reason).toBe(aiCeilingWords('document'));
    expect(capped!.reason).not.toMatch(/\d/);
    expect(fake.spent.get(`${ME}:aiCredits`)).toBe(1);
  });

  it('with Pro off skips an AI step at the day’s asks, in its words', async () => {
    const w = proWorld({}, { ai: { client: ai } }, false);
    summarise(w);
    fillAi(w, AUTOMATION_AI_PER_DAY);
    const [capped] = await fire(w);
    expect(capped!.result).toBe('skipped');
    expect(capped!.reason).toBe(aiCappedWords('document'));
  });

  it('skips the AI step, offering no upgrade, when the service refused the request', async () => {
    const w = proWorld({}, { ai: { client: ai } });
    summarise(w);
    await tier.refresh();
    fetcher = { fetch: () => Promise.resolve(new Response('no', { status: 403 })) };
    const [run] = await fire(w);
    expect(run!.reason).toBe(AI_CREDITS_UNCHECKED);
  });

  it('spends a run for each message, and holds back one past the month: the run is Skipped', async () => {
    const w = proWorld();
    // The run's own takes the last of Free's 250; its message has none left.
    fake.spent.set(`${ME}:automationRuns`, 249);
    w.rule({
      trigger: { kind: 'joined' },
      steps: [{ kind: 'notify', via: 'slack', webhook: 'c1', text: 'Hi' }],
    });
    const [run] = await fire(w);
    expect(run!.result).toBe('skipped');
    expect(run!.reason).toBe(MESSAGE_RUNS_USED);
    expect(w.posted).toHaveLength(0);
  });

  it.each(['free', 'pro'] as const)(
    'drafts on the space’s own key with a %s month used up, spending no credit',
    async (paid) => {
      const w = proWorld({ [ME]: paid });
      fake.spent.set(`${ME}:aiCredits`, 100_000);
      const answer = JSON.stringify({
        outcome: 'rule',
        rule: {
          name: 'Keep a Copy',
          trigger: { kind: 'manual' },
          conditions: [],
          steps: [{ kind: 'take_snapshot', name: 'Kept' }],
        },
      });
      const { fetch, sent } = fakeFetch(() => streamResponse(answerEvents([answer])));
      vi.stubGlobal('fetch', fetch);
      const ask = { prompt: 'Snapshot on demand', timeZone: 'Europe/Lisbon' };
      const drafted = await call(w, 'POST', '/draft', ask, {
        ...EDITOR,
        aiKey: async () => ({
          status: 'key',
          source: 'team',
          provider: 'anthropic',
          model: 'claude-opus-5-5',
          key: 'sk-ant-test',
        }),
      });
      vi.unstubAllGlobals();
      expect(drafted.status).toBe(200);
      expect(sent).toHaveLength(1);
      expect(fake.to('spend')).toEqual([]);
    },
  );

  it('with Pro on drafts a rule past the day’s asks on credits, refused only at the ceiling with no figure', async () => {
    const reply = {
      outcome: 'rule',
      rule: { name: 'Snap', trigger: { kind: 'manual' }, conditions: [], steps: [] },
    };
    const client = { run: () => Promise.resolve({ response: reply }) };
    const ask = { prompt: 'Snapshot on demand', timeZone: 'Europe/Lisbon' };
    const w = proWorld({}, { ai: { client } });
    fillAi(w, AUTOMATION_AI_PER_DAY);
    expect((await call(w, 'POST', '/draft', ask)).status).toBe(200);
    fillAi(w, BUILT_IN_CEILING_PER_ITEM_PER_DAY);
    expect(await call(w, 'POST', '/draft', ask)).toMatchObject({
      status: 429,
      body: { error: 'automation_ai_capped', message: aiDraftCeilingWords('document') },
    });
    const off = proWorld({}, { ai: { client } }, false);
    fillAi(off, AUTOMATION_AI_PER_DAY);
    expect(await call(off, 'POST', '/draft', ask)).toMatchObject({
      status: 429,
      body: { error: 'automation_ai_capped', message: aiCappedWords('document') },
    });
  });

  it('spends a credit for Describe a Rule, refusing in the tier’s numbers when the month is used', async () => {
    const reply = {
      outcome: 'rule',
      rule: { name: 'Snap', trigger: { kind: 'manual' }, conditions: [], steps: [] },
    };
    const w = proWorld({}, { ai: { client: { run: () => Promise.resolve({ response: reply }) } } });
    const ask = { prompt: 'Snapshot on demand', timeZone: 'Europe/Lisbon' };
    fake.spent.set(`${ME}:aiCredits`, 50);
    expect(await call(w, 'POST', '/draft', ask)).toMatchObject({
      status: 429,
      body: { error: 'automation_ai_credits_used', limit: 'aiCreditsPerMonth', used: 50, max: 50 },
    });
    // A refusal that knows no limit (the client could not count it) names none.
    vi.spyOn(tier, 'spend').mockResolvedValueOnce({
      ok: false,
      used: 0,
      limit: null,
      tier: 'free',
      unmetered: 'unreachable',
    });
    expect((await call(w, 'POST', '/draft', ask)).body).toMatchObject({ max: 0 });
    fetcher = { fetch: () => Promise.resolve(new Response('no', { status: 403 })) };
    expect(await call(w, 'POST', '/draft', ask)).toMatchObject({
      status: 503,
      body: { error: 'automation_ai_unavailable', message: AI_CREDITS_UNCHECKED },
    });
  });
});
