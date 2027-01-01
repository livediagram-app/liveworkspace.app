import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTOMATION_RULES_MAX, type AutomationRule, type AutomationRun } from '@liveplanner/items';
import type { AutomationErrorBody, AutomationsListResponse } from '@liveplanner/api-schema';
import { endRepeatWorld, OWNER } from '../test-repeat-world';
import {
  automationWorld,
  identityOf,
  ruleBody,
  type AutomationWorld,
} from './test-automation-world';
import { fakeSubscription, setPlanOwner, type FakeSubscription } from '../tier/test-tier';
import { copiedRuleStatements, rulesFromFile } from './automation-copy';
import { rulesCopyMax } from '../tier/room-tier';
import { RUNS_USED } from '@liveworkspace/automations/room';

// The plan's tier's limits on its Automations (docs/specs/026-plan/automations.md "Tiers"): with Pro on the runs a
// month are its OWNER's, over everything they own, whoever acts; the plan's own 1,000 runs a day and 50 rules hold on
// every tier, and alone with Pro off, and no rule is counted for anyone. End to end through the real worker and room, the subscription
// service a stand-in (tier/test-tier.ts).
vi.mock('../../auth/accounts', async () => (await import('../test-accounts-mock')).accountsMock);

const ME = `t:my_${OWNER}`;

let w: AutomationWorld;
let fake: FakeSubscription;
beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  endRepeatWorld();
});

const on = async (tiers: Parameters<typeof fakeSubscription>[0] = {}) => {
  fake = fakeSubscription(tiers);
  w = await automationWorld('A', { pro: fake });
};
const plan = () => w.plans.get('A')!;
const room = () => plan().room;
const list = async () => (await w.call('GET', '')).json<AutomationsListResponse>();
const rules = async (n: number) => {
  for (let i = 0; i < n; i += 1) await w.rule({ name: `Rule ${i}` });
};
const add = (name: string, who: Parameters<AutomationWorld['call']>[3] = 'owner') =>
  w.call('POST', '', ruleBody({ name }), who);
// `n` runs made today, as the Audit Trail counts them.
const ranToday = (n: number) => {
  const insert = plan().db.prepare(
    "INSERT INTO automation_runs (id, rule_id, at, result, body) VALUES (?, 'x', ?, 'done', '{}')",
  );
  for (let i = 0; i < n; i += 1) insert.run(`old${i}`, Date.now());
};
const manual = () => w.rule({ name: 'By hand', trigger: { kind: 'manual' } });
const runNow = async (rule: AutomationRule) => {
  const c = await w.make('A', { title: 'Card' });
  return w.call('POST', `/${rule.id}/run`, { item: c.id });
};

const hook = async (rule: AutomationRule) => {
  const made = await (await w.call('POST', `/${rule.id}/secret`)).json<{ secret: string }>();
  return () =>
    w.raw(
      new Request(`https://api.test/api/hooks/automations/A/${rule.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${made.secret}`, 'Content-Type': 'application/json' },
        body: '{}',
      }),
    );
};

describe('with Pro off', () => {
  beforeEach(async () => {
    // The service is there to be asked, and the flag is not set: nothing may ask it.
    fake = fakeSubscription({ [ME]: 'pro' });
    w = await automationWorld();
    Object.assign(w.env, { SUBSCRIPTION_KEY: 'key', SUBSCRIPTION: fake.fetcher });
    plan().restart();
  });

  it('keeps the plan’s own limits, names no owner and never asks the subscription service', async () => {
    expect(await list()).toMatchObject({ runsPerDay: 1000, rulesMax: 50 });
    expect((await list()).owner).toBeUndefined();
    await rules(50);
    const full = await add('One too many');
    expect(full.status).toBe(409);
    // The refusal's body as it always was: no limit named.
    expect(await full.json()).toEqual({ error: 'automation_rules_full' });
    expect(fake.calls).toEqual([]);
  });

  it('runs up to the plan’s 1,000 a day, and refuses there as it always did', async () => {
    const rule = await manual();
    ranToday(999);
    expect((await runNow(rule)).status).toBe(200);
    const spent = await runNow(rule);
    expect(spent.status).toBe(429);
    expect(await spent.json()).toEqual({ error: 'automation_budget_spent' });
    await room().alarm();
    expect(fake.calls).toEqual([]);
  });

  it('keeps a copy’s and a file’s rules to the plan’s 50', () => {
    expect(rulesCopyMax()).toBe(50);
  });
});

describe('rules on any tier', () => {
  const toggle = (id: string, enabled: boolean) => w.call('POST', `/${id}/toggle`, { enabled });

  it('adds, copies and turns on a 26th rule in a Free owner’s plan, telling the service nothing of it', async () => {
    await on();
    await rules(25);
    expect(await list()).toMatchObject({ runsPerDay: 1000, rulesMax: 50, owner: ME });
    const added = await add('Twenty-sixth');
    expect(added.status).toBe(201);
    const { rule } = await added.json<{ rule: AutomationRule }>();
    expect(rule.enabled).toBe(true);
    expect((await w.call('POST', `/${rule.id}/duplicate`)).status).toBe(201);
    expect((await toggle(rule.id, false)).status).toBe(200);
    const back = await toggle(rule.id, true);
    expect(back.status).toBe(200);
    expect(await back.json()).toMatchObject({ rule: { enabled: true } });
    expect((await w.call('DELETE', `/${rule.id}`)).status).toBe(204);
    expect(fake.calls.filter((c) => c.path !== 'entitlement')).toEqual([]);
  });

  it.each(['free', 'pro'] as const)(
    'refuses an add and a copy at the plan’s own 50 on %s, with no tier named',
    async (tier) => {
      await on({ [ME]: tier });
      await rules(AUTOMATION_RULES_MAX);
      const [first] = (await list()).rules;
      for (const full of [
        await add('Fifty-first'),
        await w.call('POST', `/${first!.id}/duplicate`),
      ]) {
        expect(full.status).toBe(409);
        expect(await full.json()).toEqual({ error: 'automation_rules_full' });
      }
      expect(room().automations.store.count()).toBe(AUTOMATION_RULES_MAX);
    },
  );

  it('switches nothing on while the plan holds more than its 50, and does again at it', async () => {
    await on();
    await rules(AUTOMATION_RULES_MAX);
    const { store } = room().automations;
    const [first, second] = (await list()).rules;
    store.insert({ ...store.get(first!.id)!, id: 'over', name: 'Over' });
    expect((await toggle(first!.id, false)).status).toBe(200);
    const refused = await toggle(first!.id, true);
    expect(refused.status).toBe(409);
    expect(await refused.json<AutomationErrorBody>()).toEqual({ error: 'automation_rules_full' });
    await w.call('DELETE', `/${second!.id}`);
    expect((await toggle(first!.id, true)).status).toBe(200);
  });

  it('keeps a copy’s and a file’s rules up to the limit handed in', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...ruleBody({ name: `R${i}` }) }));
    expect(rulesFromFile(many, 1)).toHaveLength(50);
    expect(rulesFromFile(many, 1, new Map(), [], 500)).toHaveLength(60);
    const env = { PLAN_DB: { prepare: () => ({ bind: () => ({}) }) } } as never;
    const stored = rulesFromFile(many, 1, new Map(), [], 500);
    expect(copiedRuleStatements(env, stored, 1)).toHaveLength(50);
    expect(copiedRuleStatements(env, stored, 1, 500)).toHaveLength(60);
  });
});

describe('runs over the owner’s month', () => {
  it('spends one of the owner’s runs for a run that acts, and none for a test', async () => {
    await on();
    const rule = await manual();
    expect((await runNow(rule)).status).toBe(200);
    expect(fake.spent.get(`${ME}:automationRuns`)).toBe(1);
    const c = await w.make('A', { title: 'Tried' });
    expect((await w.call('POST', '/test', { rule: ruleBody({}), item: c.id })).status).toBe(200);
    expect(fake.spent.get(`${ME}:automationRuns`)).toBe(1);
  });

  it('refuses Run Rule once the month is used, in the tier’s numbers until the 1st', async () => {
    await on();
    const rule = await manual();
    fake.spent.set(`${ME}:automationRuns`, 250);
    const used = await runNow(rule);
    expect(used.status).toBe(429);
    expect(await used.json()).toEqual({
      error: 'automation_runs_used',
      limit: 'automationRunsPerMonth',
      used: 250,
      max: 250,
    });
    expect(Number(used.headers.get('Retry-After'))).toBeGreaterThan(0);
    // The rule stays on, and the Audit Trail says it once.
    expect((await list()).rules[0]!.enabled).toBe(true);
    const lines = await (await w.call('GET', '/runs')).json<{ runs: AutomationRun[] }>();
    expect(lines.runs.filter((r) => r.reason === RUNS_USED)).toHaveLength(1);
  });

  it('holds a wake to the month: a trigger past it runs nothing, and asks the service once', async () => {
    await on();
    await w.rule({});
    await w.rule({ name: 'Second' });
    fake.spent.set(`${ME}:automationRuns`, 250);
    for (const title of ['One', 'Two']) {
      const c = await w.make('A', { title });
      await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    }
    await room().alarm();
    expect((await w.items('A')).every((i) => i.fields['labels'] === undefined)).toBe(true);
    expect(fake.to('spend')).toHaveLength(1);
  });

  it('answers an Incoming Webhook call 429 while the month is known used, and past the plan’s day', async () => {
    await on();
    const manualRule = await manual();
    const call = await hook(await w.rule({ name: 'Hook', trigger: { kind: 'incoming_webhook' } }));
    fake.spent.set(`${ME}:automationRuns`, 250);
    expect((await runNow(manualRule)).status).toBe(429);
    const month = await call();
    expect(month.status).toBe(429);
    expect(await month.json()).toMatchObject({ error: 'automation_runs_used', max: 250 });
    ranToday(1000);
    const day = await call();
    expect(day.status).toBe(429);
    expect(await day.json()).toEqual({ error: 'automation_budget_spent' });
  });

  it('refuses Run Rule past the plan’s 1,000 a day with no tier named', async () => {
    await on({ [ME]: 'pro' });
    const rule = await manual();
    ranToday(1000);
    const spent = await runNow(rule);
    expect(spent.status).toBe(429);
    expect(await spent.json()).toEqual({ error: 'automation_budget_spent' });
    expect(await list()).toMatchObject({ runsToday: 1000, runsPerDay: 1000 });
  });

  it('spends the team’s month on a team’s plan when the person acting is Free', async () => {
    await on({ 't:team_1': 'pro' });
    setPlanOwner(plan().db, 'A', OWNER, 'team_1');
    const rule = await manual();
    const c = await w.make('A', { title: 'Card' });
    const run = await w.call('POST', `/${rule.id}/run`, { item: c.id }, 'team');
    expect(run.status).toBe(200);
    expect((await run.json<{ run: AutomationRun }>()).run.result).toBe('done');
    expect(fake.spent.get('t:team_1:automationRuns')).toBe(1);
  });
});

describe('a space’s pooled month', () => {
  it('is 4,000 runs for a Pro space of 2, and a run past it is refused in the pool’s figure', async () => {
    await on({ 't:team_1': 'pro' });
    fake.seats.set('t:team_1', 2);
    setPlanOwner(plan().db, 'A', OWNER, 'team_1');
    const rule = await manual();
    const c = await w.make('A', { title: 'Card' });
    const run = () => w.call('POST', `/${rule.id}/run`, { item: c.id }, 'team');
    fake.spent.set('t:team_1:automationRuns', 3999);
    expect((await run()).status).toBe(200);
    const used = await run();
    expect(used.status).toBe(429);
    expect(await used.json()).toEqual({
      error: 'automation_runs_used',
      limit: 'automationRunsPerMonth',
      used: 4000,
      max: 4000,
    });
  });

  it('ignores a tier a request claims in its body or headers', async () => {
    await on();
    const rule = await manual();
    const c = await w.make('A', { title: 'Card' });
    fake.spent.set(`${ME}:automationRuns`, 250);
    const headed = await room().route(
      'A',
      new Request(`https://api.test/api/projects/A/automations/${rule.id}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tier': 'pro',
          'X-Subscription-Tier': 'pro',
          'X-Subscription-App': 'liveplanner.app',
          'X-Owner-Scope': 't:my_user_ada',
        },
        body: JSON.stringify({
          item: c.id,
          tier: 'pro',
          limits: { automationRunsPerMonth: 9999 },
          owner: 't:my_user_ada',
        }),
      }),
      identityOf('A', 'owner'),
    );
    expect(headed.status).toBe(429);
    expect(await headed.json()).toMatchObject({ used: 250, max: 250 });
  });
});

describe('what the subscription service is asked and told', () => {
  it('reads the owner’s entitlement once for a busy plan, not once a request, wake or run', async () => {
    await on();
    await w.rule({});
    for (let i = 0; i < 5; i += 1) {
      const c = await w.make('A', { title: `Card ${i}` });
      await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
      await room().alarm();
      await list();
    }
    expect(fake.to('entitlement')).toEqual([{ owner: ME }]);
    // One spend a run that acted.
    expect(fake.to('spend')).toHaveLength(5);
  });

  it('reads it again once a minute has passed, and at once when the plan changes owner', async () => {
    await on();
    await list();
    await list();
    expect(fake.to('entitlement')).toHaveLength(1);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 61_000);
    await list();
    expect(fake.to('entitlement')).toHaveLength(2);
    setPlanOwner(plan().db, 'A', 'user_ada');
    await list();
    expect(fake.to('entitlement').at(-1)).toEqual({ owner: 't:my_user_ada' });
  });
});
