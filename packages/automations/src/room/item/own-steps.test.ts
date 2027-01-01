// What an app's own step may answer, runs that are free, events rules always hear, counting triggers and put-off
// quiet stretches (liveworkspace automations.md "Runs, limits and loops"; blueprint item-engine.md).
import type { ItemTier } from '@liveworkspace/subscription';
import { describe, expect, it, vi } from 'vitest';
import {
  defineEventTrigger,
  defineItemKinds,
  defineTrigger,
  type ItemEvent,
  type ItemKinds,
  type ItemPart,
} from '../../item';
import { queueEvent, queueApprovalGiven, SOMEONE } from '../app/host';
import { listRuns } from '../automation-log';
import { ItemEngine } from './engine';
import type { ItemRoomKit, StepOutcome } from './kit';
import { deferSettle } from './settles';
import { ANA, TEST_KINDS, queued, rowsOf, world, type World } from './test-kit';
import { runItemAutomations } from './wake';
import { runsOfMonthUsed } from '../tier';

const NOW = Date.parse('2027-01-14T10:00:00Z');
const quiet = 5 * 60_000;

const KINDS: ItemKinds = defineItemKinds({
  itemWord: 'site',
  collab: false,
  tabTemplates: false,
  dateEnds: true,
  triggers: [
    defineEventTrigger({
      kind: 'went_live',
      name: 'Went Live',
      line: 'it goes live',
      fromRules: true,
      said: (who) => `${who} did`,
    }),
    defineEventTrigger({
      kind: 'plain',
      name: 'Plain',
      line: 'a plain event',
      said: (who) => `${who} did`,
    }),
    defineTrigger({
      kind: 'waiting',
      name: 'Waiting',
      group: 'Time',
      line: 'x',
      format: '{"kind":"waiting"}',
      hears: [],
      time: true,
      counts: true,
      personless: true,
      read: () => ({ kind: 'waiting', at: '09:00' }),
      defaults: () => ({ kind: 'waiting', at: '09:00' }),
      matches: () => false,
      words: () => [],
      said: () => 'waited',
      due: (_t, m) => (m.since ? String(m.since) : null),
    }),
    defineTrigger<ItemPart>({
      kind: 'shown',
      name: 'Shown',
      group: 'x',
      line: 'x',
      format: '{"kind":"shown"}',
      hears: [],
      personless: true,
      read: () => ({ kind: 'shown' }),
      defaults: () => ({ kind: 'shown' }),
      matches: () => true,
      words: () => [],
      said: () => 'shown',
      settle: { after: ['shown'], quietMs: () => quiet, key: () => '' },
    }),
  ],
  actions: TEST_KINDS.actions.filter((a) => a.kind === 'clear_box'),
});

function own(over: Partial<ItemRoomKit>, tier?: ItemTier): World {
  const w = world({ kinds: KINDS, crossApp: { client: null, app: 'livesites' }, ...over });
  w.engine = new ItemEngine({
    sql: () => w.sql,
    ready: () => true,
    arm: () => {},
    kinds: KINDS,
    kit: () => w.kit,
    putAway: () => false,
    ...(tier ? { tier: () => tier } : {}),
  });
  return w;
}
const clear = { kind: 'clear_box' };
const snapshot = { kind: 'take_snapshot', name: 'After' };
const answers = (outcome: StepOutcome) => ({ run: { clear_box: () => Promise.resolve(outcome) } });
const event = (over: Partial<ItemEvent> = {}): ItemEvent => ({
  id: 'e1',
  kind: 'plain',
  at: NOW,
  by: ANA,
  role: 'editor',
  ...over,
});
const runs = (w: World) => listRuns(w.sql, { limit: 50 });
const wake = (w: World, now = NOW) => runItemAutomations(w.engine, now);

describe('an app’s own step', () => {
  it('skipped: the rest goes on, and the run ends Skipped without a failure', async () => {
    const w = own(answers({ ok: false, text: 'Nothing new', skip: true }));
    const rule = w.rule({ trigger: { kind: 'plain' }, steps: [clear, snapshot] });
    queueEvent({ AUTOMATIONS: w.engine }, event());
    await wake(w);
    expect(w.taken).toHaveLength(1);
    expect(runs(w)[0]).toMatchObject({ result: 'skipped', reason: 'Nothing new' });
    expect(w.engine.store.failures(rule.id)).toBe(0);
  });

  it('pausing: the rule stops at once and the steps after it never run', async () => {
    const w = own(answers({ ok: false, text: 'Stopped: no access to this site', pause: true }));
    const rule = w.rule({ trigger: { kind: 'plain' }, steps: [clear, snapshot] });
    queueEvent({ AUTOMATIONS: w.engine }, event());
    await wake(w);
    expect(w.taken).toHaveLength(0);
    expect(w.engine.store.get(rule.id)).toMatchObject({
      enabled: false,
      paused: { reason: 'Stopped: no access to this site' },
    });
  });
});

describe('before a run spends anything', () => {
  const tier = () => {
    const spend = vi.fn(() => Promise.resolve({ ok: true as const }));
    return {
      spend,
      tier: {
        on: true,
        fresh: () => true,
        refresh: () => Promise.resolve(),
        spend,
      } as unknown as ItemTier,
    };
  };

  it('a run with nothing to do is Skipped, free', async () => {
    const t = tier();
    const w = own({ before: () => Promise.resolve({ skip: 'Nothing new to publish' }) }, t.tier);
    w.rule({ trigger: { kind: 'plain' }, steps: [clear] });
    queueEvent({ AUTOMATIONS: w.engine }, event());
    await wake(w);
    expect(runs(w)[0]).toMatchObject({ result: 'skipped', reason: 'Nothing new to publish' });
    expect(w.cleared.count).toBe(0);
    expect(t.spend).not.toHaveBeenCalled();
  });

  it('a run put off leaves no trace, and one that goes on spends one', async () => {
    const t = tier();
    let later = true;
    const w = own({ before: () => Promise.resolve(later ? { later: true } : null) }, t.tier);
    w.rule({ trigger: { kind: 'plain' }, steps: [clear] });
    queueEvent({ AUTOMATIONS: w.engine }, event());
    await wake(w);
    expect(runs(w)).toEqual([]);
    later = false;
    queueEvent({ AUTOMATIONS: w.engine }, event({ id: 'e2' }));
    await wake(w);
    expect(w.cleared.count).toBe(1);
    expect(t.spend).toHaveBeenCalledTimes(1);
  });
});

describe('a run the app paid for itself', () => {
  it('goes on with none taken by the engine', async () => {
    const spend = vi.fn(() => Promise.resolve({ ok: true as const }));
    const tier = { on: true, fresh: () => true, refresh: () => Promise.resolve(), spend };
    const w = own({ before: () => Promise.resolve({ paid: true }) }, tier as unknown as ItemTier);
    w.rule({ trigger: { kind: 'plain' }, steps: [clear] });
    queueEvent({ AUTOMATIONS: w.engine }, event());
    await wake(w);
    expect(w.cleared.count).toBe(1);
    expect(spend).not.toHaveBeenCalled();
  });
});

describe('runs taken together', () => {
  const store = () => ({ monthUsed: () => null, runsUsed: null });
  const at = Date.parse('2026-12-17T09:00:00Z');

  it('are asked for in one go, and taken or not as one', async () => {
    const spend = vi.fn().mockResolvedValueOnce({ ok: true });
    expect(await runsOfMonthUsed(store(), { spend }, at, 2)).toBe(false);
    expect(spend).toHaveBeenCalledWith('automationRuns', 2);
    const one = store();
    const refuses = vi.fn().mockResolvedValue({ ok: false, used: 99, limit: 100 });
    expect(await runsOfMonthUsed(one, { spend: refuses }, at, 2)).toBe(true);
    // One is still left, so the month isn't said to be used.
    expect(one.runsUsed).toBeNull();
  });

  it('cost nothing where nothing is metered', async () => {
    expect(await runsOfMonthUsed(store(), null, at, 2)).toBe(false);
  });
});

describe('an event rules always hear', () => {
  const made = (over: Partial<ItemEvent>) =>
    event({ kind: 'went_live', role: 'automation', chain: 1, ...over });

  it('starts another rule though the rule that made it keeps its changes to itself', async () => {
    const w = own({});
    const maker = w.rule({ trigger: { kind: 'manual' }, steps: [clear] });
    w.rule({ trigger: { kind: 'went_live' }, steps: [clear] });
    w.rule({ trigger: { kind: 'plain' }, steps: [snapshot] });
    queueEvent({ AUTOMATIONS: w.engine }, made({ rule: maker.id }));
    queueEvent({ AUTOMATIONS: w.engine }, made({ id: 'e2', kind: 'plain', rule: maker.id }));
    await wake(w);
    expect(w.cleared.count).toBe(1);
    expect(w.taken).toHaveLength(0);
  });

  it('never starts the rule that made it, one already in the chain, or a sixth', async () => {
    const w = own({});
    const rule = w.rule({ trigger: { kind: 'went_live' }, steps: [clear] });
    const other = w.rule({ trigger: { kind: 'manual' }, steps: [clear] });
    const key = `livesites:item-1:${rule.id}`;
    queueEvent({ AUTOMATIONS: w.engine }, made({ rule: rule.id }));
    queueEvent(
      { AUTOMATIONS: w.engine },
      made({ id: 'e2', rule: other.id, cross: { id: 'c', hops: 0, rules: [key] } }),
    );
    queueEvent({ AUTOMATIONS: w.engine }, made({ id: 'e3', rule: other.id, chain: 5 }));
    await wake(w);
    expect(w.cleared.count).toBe(0);
    expect(
      runs(w)
        .map((r) => r.reason)
        .sort(),
    ).toEqual(['Chain stopped after 5 rules', 'Skipped: would loop back to this rule']);
  });
});

describe('a quiet stretch in a chain', () => {
  const chain = (rule: string) => ({ id: 'c', hops: 1, rules: [`livesites:item-1:${rule}`] });
  const shown = (over: Partial<ItemEvent> = {}) =>
    event({ kind: 'shown', by: undefined, role: undefined, ...over });

  it('never runs a rule the change came from, and runs once a person’s change joins it', async () => {
    const w = own({});
    const rule = w.rule({ trigger: { kind: 'shown' }, steps: [clear] });
    const host = { AUTOMATIONS: w.engine };
    queueEvent(host, shown({ cross: chain(rule.id) }));
    await wake(w, NOW + quiet);
    expect(w.cleared.count).toBe(0);
    expect(runs(w)[0]).toMatchObject({ reason: 'Skipped: would loop back to this rule' });

    // A person first, then the rule's own change.
    queueEvent(host, shown({ id: 'p', at: NOW + quiet }));
    queueEvent(host, shown({ id: 'r', at: NOW + quiet + 1, cross: chain(rule.id) }));
    await wake(w, NOW + 3 * quiet);
    expect(w.cleared.count).toBe(1);

    // The rule's own change, then a person.
    queueEvent(host, shown({ id: 'r2', at: NOW + 3 * quiet, cross: chain(rule.id) }));
    queueEvent(host, shown({ id: 'p2', at: NOW + 3 * quiet + 1 }));
    await wake(w, NOW + 5 * quiet);
    expect(w.cleared.count).toBe(2);
  });

  it('stops at its own rule in a room that reaches no other app too', async () => {
    const w = own({});
    delete w.kit.crossApp;
    const rule = w.rule({ trigger: { kind: 'went_live' }, steps: [clear] });
    const cross = (by: string) => ({ id: 'c', hops: 1, rules: [by] });
    const live = (id: string, by: string) =>
      event({ id, kind: 'went_live', by: undefined, role: undefined, cross: cross(by) });
    queueEvent({ AUTOMATIONS: w.engine }, live('mine', `livediagram:item-1:${rule.id}`));
    await wake(w);
    expect(w.cleared.count).toBe(0);
    queueEvent({ AUTOMATIONS: w.engine }, live('other', 'livediagram:item-1:another'));
    await wake(w);
    expect(w.cleared.count).toBe(1);
  });

  it('starts again when the app puts the run off, never ending one under way sooner', () => {
    const w = own({});
    const rule = w.rule({ trigger: { kind: 'shown' }, steps: [clear] });
    const due = () =>
      rowsOf(w.sql, 'SELECT due_at FROM automation_settles').map((r) => r['due_at']);
    deferSettle(w.engine, shown({ ruleId: rule.id }), NOW + 1000);
    expect(due()).toEqual([NOW + 1000]);
    deferSettle(w.engine, shown({ ruleId: rule.id }), NOW + 500);
    expect(due()).toEqual([NOW + 1000]);
    expect(w.engine.schedule.settleAt).toBe(NOW + 1000);
    // A run that isn't a rule's own quiet stretch has none to put off.
    deferSettle(w.engine, shown({}), NOW + 9000);
    expect(due()).toEqual([NOW + 1000]);
  });
});

describe('moments', () => {
  it('a counting trigger runs once for each stretch the app names, and never with none', async () => {
    let since: number | null = null;
    const w = own({ since: () => Promise.resolve(since) });
    w.rule({ trigger: { kind: 'waiting', at: '09:00' }, steps: [clear] });
    const due = (now: number) => {
      w.sql.exec('UPDATE automation_schedule SET next_at = ?', now - 1000);
      w.engine.schedule.restoreTimes();
      return wake(w, now);
    };
    const nine = Date.parse('2027-01-14T09:00:01Z');
    await due(nine);
    expect(w.cleared.count).toBe(0);
    since = 5;
    await due(nine + 86_400_000);
    await due(nine + 2 * 86_400_000);
    expect(w.cleared.count).toBe(1);
  });

  it('an On a Date runs at its start and, marked, at its end', async () => {
    const seen: (boolean | undefined)[] = [];
    const w = own({
      run: {
        clear_box: (_a, ctx) => {
          seen.push(ctx.event.data?.['date.end'] as boolean | undefined);
          return Promise.resolve({ ok: true, text: 'Done' });
        },
      },
    });
    w.rule({
      trigger: {
        kind: 'on_date',
        on: '2099-01-14',
        at: '09:00',
        until: { on: '2099-01-14', at: '10:00' },
      },
      steps: [clear],
    });
    await wake(w, Date.parse('2099-01-14T09:00:01Z'));
    await wake(w, Date.parse('2099-01-14T10:00:01Z'));
    expect(seen).toEqual([undefined, true]);
    expect(rowsOf(w.sql, 'SELECT * FROM automation_schedule')).toEqual([]);
  });

  it('Approval Given is heard once a request', () => {
    const w = own({});
    w.rule({ trigger: { kind: 'approval_given' }, steps: [clear] });
    const given = { approvalId: 'ap1', approverId: 'user_1', approverName: 'Ana' };
    expect(queueApprovalGiven({ AUTOMATIONS: w.engine }, given)).toBe(true);
    expect(queued(w.sql)[0]).toMatchObject({
      id: 'approval:ap1',
      by: { id: 'user_1', name: 'Ana' },
    });
    // Someone whose name isn't known, or is blank, is still somebody in the run's words.
    for (const [approvalId, approverName] of [
      ['ap2', null],
      ['ap3', '  '],
    ] as const)
      queueApprovalGiven({ AUTOMATIONS: w.engine }, { ...given, approvalId, approverName });
    expect(
      queued(w.sql)
        .slice(1)
        .map((e) => e.by?.name),
    ).toEqual([SOMEONE.name, SOMEONE.name]);
  });
});
