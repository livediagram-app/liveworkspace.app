// A run its item watches (automations.md "Runs, limits and loops"): a trigger whose steps are separate places, set off
// by someone outside.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineItemKinds, defineTrigger, readItemRule, type ItemEvent } from '../../item';
import { AUTOMATION_RUNS_PER_DAY } from '../../limits';
import { listRuns, runsToday } from '../automation-log';
import type { ItemRoomKit } from './kit';
import { runItemRule, type ItemRunOptions } from './run';
import { ANA, world } from './test-kit';
import { nextDay, type RunWatch, type WatchedOutcome, type WatchedStart } from './watch';

const KINDS = defineItemKinds({
  itemWord: 'site',
  collab: false,
  tabTemplates: false,
  triggers: [
    defineTrigger({
      kind: 'letter',
      name: 'Letter',
      group: 'Post',
      line: 'a letter comes',
      format: '{"kind":"letter"}',
      hears: ['letter'],
      personless: true,
      keepsGoing: true,
      visitor: 'letter.from',
      read: () => ({ kind: 'letter' }),
      defaults: () => ({ kind: 'letter' }),
      matches: () => true,
      words: () => [{ chip: 'Letter', trigger: true }],
      said: () => 'A letter came',
    }),
  ],
  values: [
    { name: 'letter.from', label: 'From', under: ['letter'], fill: () => '' },
    { name: 'letter.part.', label: 'Part', family: true, under: ['letter'], fill: () => '' },
  ],
});

const email = (to: unknown, more = {}) => ({
  kind: 'email',
  to,
  subject: 'A letter',
  body: '{{letter.part.body}}',
  ...more,
});
const card = {
  kind: 'plan_card',
  target: { app: 'liveplanner', item: 'plan-1', title: 'Leads' },
  board: 'b1',
  column: 'New',
  title: '{{letter.part.body}}',
  description: '',
  linkBack: true,
  skipIfOpen: false,
};
const slack = { kind: 'notify', via: 'slack', webhook: 'w1', text: '{{letter.part.body}}' };

type Heard = {
  ended: { kind: string; at: string; outcome: WatchedOutcome }[];
  over: { result: string | null; why?: string }[];
};

function letters(
  over: Partial<ItemRoomKit> = {},
  start: (kind: string, at: string) => WatchedStart | null = () => null,
) {
  const heard: Heard = { ended: [], over: [] };
  const watch: RunWatch = {
    begin: (step, at) => start(step.kind, at),
    ended: (step, at, outcome) => void heard.ended.push({ kind: step.kind, at, outcome }),
    key: (step) => `letter-1:${step.kind}`,
    over: (run, why) =>
      void heard.over.push({ result: run?.result ?? null, ...(why ? { why } : {}) }),
  };
  const pushed: { key: string }[] = [];
  const w = world({
    kinds: KINDS,
    itemWord: 'site',
    values: async () => ({
      'letter.from': 'visitor@example.com',
      'letter.part.body': 'Secret words',
    }),
    watch: () => watch,
    crossApp: {
      app: 'livesites',
      client: {
        push: async (_item, push) => {
          pushed.push(push);
          return { ok: true, text: 'Created “Secret words” in Leads' };
        },
      },
    },
    ...over,
  });
  const event: ItemEvent = { id: 'letter-1', kind: 'letter', at: Date.now() };
  const go = (steps: unknown[], opts: ItemRunOptions = {}, deps = {}) => {
    const rule = w.rule({ trigger: { kind: 'letter' }, steps: steps as never });
    return runItemRule(
      { ...w.engine.deps()!, ...deps },
      { outline: null, today: 0 },
      rule,
      event,
      opts,
    );
  };
  return { w, heard, pushed, go, event };
}

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('a trigger whose steps are separate places', () => {
  it('goes on past a step that fails, and ends Failed with the first failure', async () => {
    const { w, heard, go } = letters();
    const run = await go([email({ person: 'gone' }), email({ owner: true }), slack]);
    expect(run).toMatchObject({ result: 'failed', reason: 'The person is gone' });
    expect(heard.ended.map((e) => [e.at, e.outcome.ok])).toEqual([
      ['0', false],
      ['1', true],
      ['2', true],
    ]);
    expect(w.mailed).toHaveLength(1);
    expect(heard.over).toEqual([{ result: 'failed' }]);
  });

  it('counts a plan its author lost as a failure, not a pause at once', async () => {
    const { w, go } = letters({
      crossApp: {
        app: 'livesites',
        client: { push: async () => ({ ok: false, code: 'no_access', reason: '' }) },
      },
    });
    const run = await go([card, email({ owner: true })]);
    expect(run?.result).toBe('failed');
    expect(w.mailed).toHaveLength(1);
    const [rule] = w.engine.store.list();
    expect(rule).toMatchObject({ enabled: true });
    expect(w.engine.store.failures(rule!.id)).toBe(1);
  });

  it('passes over a step done before, and sends to the addresses left', async () => {
    const { w, heard, go } = letters({}, (kind) =>
      kind === 'notify' ? { skip: 'Sent already' } : { except: ['a@example.com'] },
    );
    await go([slack, email({ addresses: ['a@example.com', 'b@example.com'] })]);
    expect(w.posted).toHaveLength(0);
    expect(w.mailed.map((m) => m.to)).toEqual(['b@example.com']);
    expect(heard.ended).toHaveLength(1);
    expect(heard.ended[0]!.outcome).toMatchObject({ ok: true, reached: ['b@example.com'] });
  });

  it('says when a day’s limit held some back, and when it starts again', async () => {
    const { w, heard, go } = letters();
    w.ownersDay = 1;
    await go([email({ addresses: ['a@example.com', 'b@example.com'] })]);
    expect(heard.ended[0]!.outcome).toMatchObject({
      reached: ['a@example.com'],
      limit: { until: nextDay(Date.now()) },
    });
  });

  it('knows a step to other services by the watch’s key, and keeps a visitor’s words off the trail', async () => {
    const { w, pushed, go } = letters();
    const run = await go([card, slack]);
    expect(pushed[0]!.key).toBe('letter-1:plan_card');
    expect(w.posted[0]!.key).toBe('letter-1:notify:1');
    expect(w.posted[0]!.text).toBe('Secret words');
    expect(JSON.stringify(run)).not.toContain('Secret words');
    expect(JSON.stringify(listRuns(w.sql, {}))).not.toContain('Secret words');
    expect(run?.steps[1]).toMatchObject({ ok: true, text: 'Done: Create a Card in “Leads”' });
  });

  it('keeps going when a step breaks', async () => {
    const { heard, go, w } = letters({
      mail: {
        ...world().kit.mail!,
        sendToPerson: async () => {
          throw new Error('down');
        },
      },
    });
    expect((await go([email({ owner: true }), slack]))?.result).toBe('failed');
    expect(heard.ended.map((e) => e.outcome.ok)).toEqual([false, true]);
    expect(w.posted).toHaveLength(1);
  });
});

describe('a run that never starts', () => {
  const spent = {
    tier: { on: true, spend: async () => ({ ok: false, used: 250, limit: 250 }) },
  };

  it('tells the watch the month is used, or the day', async () => {
    const month = letters();
    expect(await month.go([email({ owner: true })], {}, spent)).toBeNull();
    expect(month.heard.over).toEqual([{ result: null, why: 'month' }]);
    const day = letters();
    day.w.sql.exec(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${AUTOMATION_RUNS_PER_DAY})
       INSERT INTO automation_runs (id, rule_id, at, result, body) SELECT 'x' || i, 'r', ?, 'done', '{}' FROM n`,
      Date.now(),
    );
    expect(await day.go([email({ owner: true })])).toBeNull();
    expect(day.heard.over).toEqual([{ result: null, why: 'day' }]);
  });

  it('pauses, free, when the app says its author lost the right', async () => {
    const { w, go } = letters({
      before: async () => ({ pause: 'Stopped: no access to this site' }),
    });
    const spend = vi.fn();
    const run = await go([email({ owner: true })], {}, { tier: { on: true, spend } });
    expect(run).toMatchObject({ result: 'skipped', reason: 'Stopped: no access to this site' });
    expect(spend).not.toHaveBeenCalled();
    expect(w.mailed).toHaveLength(0);
    expect(w.engine.store.list()[0]).toMatchObject({
      enabled: false,
      paused: { reason: 'Stopped: no access to this site' },
    });
  });

  it('by hand spends nothing, counts nothing and never counts toward a pause', async () => {
    const { w, go } = letters();
    const spend = vi.fn(async () => ({ ok: false, used: 250, limit: 250 }));
    const run = await go(
      [email({ person: 'gone' }), slack],
      { hand: true },
      { tier: { on: true, spend } },
    );
    expect(run?.result).toBe('failed');
    expect(w.posted).toHaveLength(1);
    expect(spend).not.toHaveBeenCalled();
    expect(runsToday(w.sql, Date.now())).toBe(0);
    expect(w.engine.store.failures(w.engine.store.list()[0]!.id)).toBe(0);
  });
});

describe('Replies Go To', () => {
  const body = (step: unknown, trigger = 'letter') => ({
    name: 'R',
    trigger: { kind: trigger },
    conditions: [],
    steps: [step],
    chain: false,
    timeZone: 'UTC',
  });

  it('sends the visitor’s address as Reply-To, whatever the owner’s notification settings', async () => {
    const { w, go } = letters();
    await go([email({ owner: true }, { replyTo: 'visitor' }), email({ person: ANA.id })]);
    expect(w.mailed[0]!.mail).toMatchObject({ replyTo: 'visitor@example.com', direct: true });
    expect(w.mailed[1]!.mail.replyTo).toBeUndefined();
  });

  it('never takes an outsider’s address as a To, in any way it can be written', () => {
    for (const to of [
      { addresses: ['{{letter.from}}'] },
      { addresses: ['a@example.com', '{{letter.part.email}}'] },
      { visitor: true },
      { person: '{{letter.from}}' },
      { trigger: true },
    ])
      expect(readItemRule(body(email(to)), KINDS)).toHaveProperty('error');
  });

  it('is refused where no visitor is behind the trigger', () => {
    const plain = { ...email({ owner: true }, { replyTo: 'visitor' }), body: 'Hi' };
    expect(readItemRule(body(plain), KINDS)).toMatchObject({
      body: { steps: [{ replyTo: 'visitor' }] },
    });
    expect(readItemRule(body(plain, 'manual'), KINDS)).toMatchObject({ path: 'steps.0.replyTo' });
  });

  it('takes a value of a family by any id, and no other', () => {
    const ok = (text: string) =>
      'body' in readItemRule(body({ ...email({ owner: true }), body: text }), KINDS);
    expect(ok('{{letter.part.n_9-a}}')).toBe(true);
    expect(ok('{{letter.part.}}')).toBe(false);
    expect(ok('{{letter.part.a.b}}')).toBe(false);
  });
});
