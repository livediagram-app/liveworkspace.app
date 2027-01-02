// A run its item watches (automations.md "Runs, limits and loops"): a trigger whose steps are separate places, set off
// by someone outside.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineItemKinds, defineTrigger, readItemRule, type ItemEvent } from '../../item';
import { AI_NOT_SET_UP } from '../../ai';
import {
  AUTOMATION_FAILURES_TO_PAUSE,
  AUTOMATION_RUNS_PER_DAY,
  AUTOMATION_WAITING_RUNS_MAX,
} from '../../limits';
import { listRuns, runsToday } from '../automation-log';
import { AutomationTally } from '../automation-telemetry';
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

// A connection that takes nothing, and why.
const refusing = (code: string, reason: string): Partial<ItemRoomKit> => ({
  sends: {
    push: async (_item, messages) =>
      messages.map((m) => ({ key: m.key, queued: false as const, reason, code })),
  },
});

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
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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

  it('does nothing again at any kind of place done before, and says so on its line', async () => {
    const { w, heard, pushed, go } = letters({}, () => ({ skip: 'Sent already' }));
    const run = await go([email({ owner: true }), card, slack]);
    expect(w.mailed).toHaveLength(0);
    expect(pushed).toHaveLength(0);
    expect(w.posted).toHaveLength(0);
    // Nothing was tried, so what the watch holds of each place stays as it is.
    expect(heard.ended).toEqual([]);
    expect(run?.result).toBe('done');
    expect(run?.steps.slice(1)).toEqual(
      [0, 1, 2].map(() => ({ kind: 'action', ok: true, text: 'Sent already' })),
    );
  });

  it('tells the watch when nobody can say an email arrived, and still goes on', async () => {
    const { w, heard, go } = letters({
      mail: { ...world().kit.mail!, sendToPerson: async () => 'unsure' },
    });
    const run = await go([email({ owner: true }), slack]);
    const text = 'The email to the owner may have been sent: nobody can say';
    expect(heard.ended[0]!.outcome).toEqual({ ok: false, text, unsure: true });
    expect(run).toMatchObject({ result: 'failed', reason: text });
    expect(w.posted).toHaveLength(1);
  });

  it('tries a full connection again an hour later, and the other places still go', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-14T10:00:00Z') });
    const { w, heard, go } = letters(refusing('webhook_full', 'Leads is full'));
    const run = await go([slack, email({ owner: true })]);
    expect(heard.ended[0]!.outcome).toEqual({
      ok: false,
      text: 'Leads is full',
      limit: { until: Date.parse('2027-01-14T11:00:00Z') },
    });
    expect(run).toMatchObject({ result: 'failed', reason: 'Leads is full' });
    expect(w.mailed).toHaveLength(1);
  });

  it('names the connection that failed when ten runs in a row pause the rule', async () => {
    const { w, go } = letters(refusing('webhook_paused', 'Leads is paused'));
    await go([slack, email({ owner: true })]);
    const rule = w.engine.store.list()[0]!;
    for (let i = 1; i < AUTOMATION_FAILURES_TO_PAUSE; i += 1) {
      expect(w.engine.store.get(rule.id)!.enabled).toBe(true);
      const event: ItemEvent = { id: `more-${i}`, kind: 'letter', at: Date.now() };
      await runItemRule(w.engine.deps()!, { outline: null, today: 0 }, rule, event);
    }
    expect(w.engine.store.get(rule.id)).toMatchObject({
      enabled: false,
      paused: { reason: 'Leads is paused', webhook: 'w1' },
    });
    expect(w.mailed).toHaveLength(AUTOMATION_FAILURES_TO_PAUSE);
  });

  it('goes on past a summary that fails', async () => {
    const { w, go } = letters();
    const run = await go([{ kind: 'ai', task: 'summarise' }, email({ owner: true })]);
    expect(run).toMatchObject({ result: 'failed', reason: AI_NOT_SET_UP });
    expect(w.mailed).toHaveLength(1);
  });

  it('stops at a Wait there is no room to hold, so what was to come later never goes at once', async () => {
    const { w, go } = letters();
    w.sql.exec(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${AUTOMATION_WAITING_RUNS_MAX})
       INSERT INTO automation_waiting (id, rule_id, at, event) SELECT 'w' || i, 'r', 9e15, '{}' FROM n`,
    );
    const run = await go([email({ owner: true }), { kind: 'wait', hours: 48 }, slack]);
    expect(run).toMatchObject({
      result: 'failed',
      reason: 'Too many runs are waiting in this site',
    });
    expect(w.mailed).toHaveLength(1);
    expect(w.posted).toHaveLength(0);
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

  it('leaves a rule someone turned off meanwhile as they left it, and counts no pause', async () => {
    const paused = async (meanwhile: (w: ReturnType<typeof world>, id: string) => void) => {
      const { w, event } = letters({
        before: async (rule) => {
          meanwhile(w, rule.id);
          return { pause: 'Stopped: no access to this site' };
        },
      });
      const rule = w.rule({ trigger: { kind: 'letter' }, steps: [email({ owner: true })] });
      const tally = new AutomationTally();
      const run = await runItemRule(
        w.engine.deps()!,
        { outline: null, today: 0, tally },
        rule,
        event,
      );
      expect(run).toMatchObject({ result: 'skipped', reason: 'Stopped: no access to this site' });
      expect(w.mailed).toHaveLength(0);
      const counted: unknown[] = [];
      await tally.flush(async (events) => void counted.push(...events.map((e) => e.type)));
      return { rule: w.engine.store.get(rule.id)!, counted };
    };
    const on = await paused(() => {});
    expect(on.rule.paused).toBeDefined();
    expect(on.counted).toContain('AutomationPaused');
    const off = await paused((w, id) =>
      w.engine.store.update({ ...w.engine.store.get(id)!, enabled: false }),
    );
    expect(off.rule.enabled).toBe(false);
    expect(off.rule.paused).toBeUndefined();
    expect(off.counted).not.toContain('AutomationPaused');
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

  it('may only be The Visitor or nobody, never an address of the rule’s own', () => {
    const to = (replyTo: unknown) =>
      readItemRule(body({ ...email({ owner: true }, { replyTo }), body: 'Hi' }), KINDS);
    for (const other of ['someone@example.com', '{{letter.from}}', true])
      expect(to(other)).toMatchObject({
        path: 'steps.0.replyTo',
        error: expect.any(String),
      });
    expect(to('nobody')).toMatchObject({ body: { steps: [{ kind: 'email' }] } });
    expect(JSON.stringify(to('nobody'))).not.toContain('replyTo');
  });

  it('takes a value of a family by any id, and no other', () => {
    const ok = (text: string) =>
      'body' in readItemRule(body({ ...email({ owner: true }), body: text }), KINDS);
    expect(ok('{{letter.part.n_9-a}}')).toBe(true);
    expect(ok('{{letter.part.}}')).toBe(false);
    expect(ok('{{letter.part.a.b}}')).toBe(false);
  });
});
