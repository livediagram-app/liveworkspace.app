import { describeAutomationRuns } from '@liveworkspace/api-core/testing/automation-runs-suite';
import { describe, expect, it, vi } from 'vitest';
import { SNAPSHOT_REVERTED_CLOSE } from '@livehuddle/api-schema';
import { readGeneration } from '@liveworkspace/snapshots/server';
import type { Env } from '../../types';
import { box, suggestionBox, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

const BASE = `/api/documents/${DOC}`;

async function started(extra: Partial<Env> = {}): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  const w = roomWorld(extra);
  await w.create([
    { id: 't1', name: 'Lobby', elements: [box('a', 'Checkout'), suggestionBox('s')] },
    { id: 't2', name: 'Garden', elements: [box('n', 'Remember')] },
  ]);
  return w;
}

const later = (ms: number) => vi.useFakeTimers({ now: Date.now() + ms, toFake: ['Date'] });

// Run Rule, answered as how it ended and what each line of its run says.
async function runNow(w: RoomWorld, ruleId: string) {
  const res = await w.send('POST', `${BASE}/automations/${ruleId}/run`, {});
  const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
  return { result: run.result, said: run.steps.map((s) => s.text) };
}

describeAutomationRuns(
  { ...world, roomWorld },
  {
    more: () => [suggestionBox('s')],
    connect: (w, level, name) =>
      (w as unknown as RoomWorld).visit(`k-${name}`, 't1', { name, level }),
    generation: (env, id) => readGeneration((env as { DOCUMENT_DB: D1Database }).DOCUMENT_DB, id),
    revertedClose: SNAPSHOT_REVERTED_CLOSE,
    addsTabs: {
      template: 'blank-session',
      blank: 'blank-session',
      noun: 'Space',
    },
    versions: null,
    outlines: false,
  },
);

describe('Someone Arrived', () => {
  it('runs once for a burst of arrivals into an empty tab, naming who came', async () => {
    const w = await started();
    const rule = await w.rule({
      trigger: { kind: 'someone_arrived', tab: 't1' },
      steps: [{ kind: 'take_snapshot', name: '{{person}} opened {{tab.name}}' }],
    });
    await w.visit('k-ana', 't1', { name: 'Ana' });
    await w.visit('k-ben', 't1', { name: 'Ben' });
    // Another tab is no arrival here.
    await w.visit('k-cy', 't2', { name: 'Cy' });
    await w.alarm();
    expect(w.runs().filter((r) => r['result'] === 'done')).toMatchObject([{ ruleId: rule.id }]);
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Ana opened Lobby' },
    ]);
  });
});

describe('Everyone Left', () => {
  it('runs once its window has passed with nobody back, reading who was there', async () => {
    const w = await started();
    const rule = await w.rule({
      trigger: { kind: 'everyone_left', minutes: 10 },
      steps: [
        {
          kind: 'take_snapshot',
          name: '{{visit.people}} ({{visit.count}}) for {{visit.minutes}} min in {{tab.name}}',
        },
      ],
    });
    const ana = await w.visit('k-ana', 't1', { name: 'Ana' });
    later(30 * 60_000);
    const ben = await w.visit('k-ben', 't1', { name: 'Ben' });
    w.leave(ana);
    w.leave(ben);
    // The quiet stretch arms the alarm, and inside it nothing runs.
    expect(w.room.automations.schedule.wakeAt).not.toBeNull();
    later(5 * 60_000);
    await w.alarm();
    expect(w.runs()).toEqual([]);
    later(6 * 60_000);
    await w.alarm();
    expect(w.runs()).toMatchObject([{ ruleId: rule.id, result: 'done' }]);
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Ana, Ben (2) for 30 min in Lobby' },
    ]);
    // Once per emptying.
    later(20 * 60_000);
    await w.alarm();
    expect(w.runs()).toHaveLength(1);
  });

  it('runs nothing when someone comes back inside the window', async () => {
    const w = await started();
    await w.rule({ trigger: { kind: 'everyone_left', minutes: 10 } });
    w.leave(await w.visit('k-ana', 't1', { name: 'Ana' }));
    later(5 * 60_000);
    await w.visit('k-ben', 't1', { name: 'Ben' });
    later(15 * 60_000);
    await w.alarm();
    expect(w.runs()).toEqual([]);
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
  });
});

describe('Clear the Suggestion Box', () => {
  it('clears every note in every box of the Space, and says so when there were none', async () => {
    const w = await started();
    for (const text of ['More plants', 'Quieter music']) {
      expect((await w.drop('t1', 's', text)).status).toBe(201);
    }
    const rule = await w.rule({ steps: [{ kind: 'clear_suggestions' }] });
    const ran = await runNow(w, rule.id);
    expect(ran).toMatchObject({ result: 'done' });
    expect(ran.said).toContain('Cleared 2 notes from the Suggestion Box');
    expect(w.rows('SELECT * FROM suggestions')).toEqual([]);
    expect((await runNow(w, rule.id)).said).toContain('The Suggestion Box was already empty');
  });

  it('runs on a dropped note, which reads as {{suggestion}}', async () => {
    const w = await started();
    await w.rule({
      trigger: { kind: 'suggestion_dropped' },
      steps: [{ kind: 'take_snapshot', name: 'Note: {{suggestion}}' }],
    });
    await w.drop('t1', 's', 'More plants');
    await w.alarm();
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Note: More plants' },
    ]);
  });
});

describe('Summarise with AI', () => {
  it('sends the Space’s outline, each tab under its name, never a note in a box, and keeps the summary', async () => {
    const asked: string[] = [];
    const AI = {
      run: async (_model: string, input: { messages: { content: string }[] }) => {
        asked.push(input.messages.map((m) => m.content).join('\n'));
        return { response: JSON.stringify({ summary: 'Checkout and notes.' }) };
      },
    };
    const w = await started({ AI });
    await w.drop('t1', 's', 'A private note');
    const rule = await w.rule({
      steps: [
        { kind: 'ai', task: 'summarise' },
        { kind: 'take_snapshot', name: '{{summary}}' },
      ],
    });
    const ran = await runNow(w, rule.id);
    expect(ran, ran.said.join(' | ')).toMatchObject({ result: 'done' });
    expect(asked).toHaveLength(1);
    for (const said of ['# Lobby', 'Checkout', '# Garden', 'Remember'])
      expect(asked[0], asked[0]).toContain(said);
    expect(asked[0]).not.toContain('A private note');
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Checkout and notes.' },
    ]);
  });
});
