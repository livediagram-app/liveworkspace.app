import { describeAutomationEvents } from '@liveworkspace/api-core/testing/automation-events-suite';
import { describe, expect, it, vi } from 'vitest';
import { box, suggestionBox, BEN, roomWorld, type RoomWorld, world } from './test-automation-world';
import { standingKey } from '@liveworkspace/automations/room';

async function started(
  tabs = [
    { id: 't1', name: 'Lobby', elements: [box('a'), suggestionBox('s')] },
    { id: 't2', name: 'Garden', elements: [] },
  ],
): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  const w = roomWorld();
  await w.create(tabs);
  return w;
}

const hearing = (w: RoomWorld, kind: string, more: Record<string, unknown> = {}) =>
  w.rule({ trigger: { kind, ...more } });

describeAutomationEvents(
  { ...world, roomWorld },
  {
    more: () => [suggestionBox('s')],
    moments: async (room) => {
      const w = room as unknown as RoomWorld;
      expect((await w.drop('t1', 's', 'Hello')).status).toBe(201);
      w.leave(await w.visit('k-ana', 't1'));
    },
    readsThreads: false,
    versions: false,
    approvals: false,
    articles: false,
    comments: false,
    agentWrites: null,
    tabAddedByToken: 'An agent',
    standingKey: standingKey(),
  },
);

describe('Someone Arrived', () => {
  it('fires once for a burst of arrivals into an empty tab, naming the first one', async () => {
    const w = await started();
    await hearing(w, 'someone_arrived');
    await w.visit('k-ana', 't1', { name: 'Ana' });
    await w.visit('k-ben', 't1', { name: 'Ben', level: 'participate' });
    await w.visit('k-cy', 't1', { name: 'Cy' });
    // Three visits, one of them into an empty tab: the rule's `empty` (on) hears only that one.
    expect(w.queued()).toMatchObject([
      {
        kind: 'someone_arrived',
        tab: 't1',
        by: { id: '', name: 'Ana' },
        role: 'editor',
        data: { 'visit.empty': true },
      },
      {
        kind: 'someone_arrived',
        by: { name: 'Ben' },
        role: 'participant',
        data: { 'visit.empty': false },
      },
      { kind: 'someone_arrived', by: { name: 'Cy' }, data: { 'visit.empty': false } },
    ]);
  });

  it('starts nothing for a second device or a reconnect inside the grace', async () => {
    const w = await started();
    await hearing(w, 'someone_arrived');
    const first = await w.visit('k-ana', 't1', { name: 'Ana' });
    await w.visit('k-ana', 't1', { name: 'Ana' });
    w.leave(first);
    expect(w.queued()).toHaveLength(1);
    const all = w.room.state.getWebSockets() as unknown as Parameters<RoomWorld['leave']>[0][];
    for (const ws of all) w.leave(ws);
    await w.visit('k-ana', 't1', { name: 'Ana' });
    expect(w.queued()).toHaveLength(1);
  });

  it('hears a move into another tab as arriving there', async () => {
    const w = await started();
    await hearing(w, 'someone_arrived');
    const ws = await w.visit('k-ana', 't1', { name: 'Ana' });
    w.focus(ws, 't2');
    expect(w.queued().map((e) => e.tab)).toEqual(['t1', 't2']);
  });

  it('writes no visit event and probes nothing more while no rule hears one', async () => {
    const w = await started();
    const ws = await w.visit('k-ana', 't1');
    w.leave(ws);
    expect(w.rows('SELECT name, left_at IS NOT NULL AS left FROM tab_attendance')).toEqual([
      { name: 'k-ana', left: 1 },
    ]);
    expect(w.rows('SELECT * FROM automation_queue')).toEqual([]);
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
  });
});

describe('Everyone Left', () => {
  it('starts a quiet stretch when the last one leaves, carrying who was there', async () => {
    const w = await started();
    const rule = await hearing(w, 'everyone_left', { minutes: 10 });
    const ana = await w.visit('k-ana', 't1', { name: 'Ana' });
    const ben = await w.visit('k-ben', 't1', { name: 'Ben' });
    w.leave(ana);
    // Ben is still there: nothing starts.
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
    w.leave(ben);
    const [row] = w.rows('SELECT rule_id, key, data FROM automation_settles');
    expect(row).toMatchObject({ rule_id: rule.id, key: 't1' });
    expect(JSON.parse(String(row!['data']))).toMatchObject({
      tab: 't1',
      data: { 'visit.people': 'Ana, Ben', 'visit.count': 2, 'visit.minutes': 0 },
    });
    // Its edges never sit on the queue.
    expect(w.queued()).toEqual([]);
  });

  it('is called off when someone comes back, even inside the grace', async () => {
    const w = await started();
    await hearing(w, 'everyone_left', { minutes: 10 });
    const ana = await w.visit('k-ana', 't1', { name: 'Ana' });
    w.leave(ana);
    expect(w.rows('SELECT * FROM automation_settles')).toHaveLength(1);
    await w.visit('k-ana', 't1', { name: 'Ana' });
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
  });

  it('keeps to its tab', async () => {
    const w = await started();
    await hearing(w, 'everyone_left', { minutes: 10, tab: 't2' });
    w.leave(await w.visit('k-ana', 't1'));
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
    w.leave(await w.visit('k-ana', 't2'));
    expect(w.rows('SELECT key FROM automation_settles')).toEqual([{ key: 't2' }]);
  });

  it('starts nothing when a restart sweeps the visits a deploy left open', async () => {
    const w = await started();
    await hearing(w, 'everyone_left', { minutes: 10 });
    await w.visit('k-ana', 't1');
    for (const ws of w.room.state.getWebSockets()) (ws as unknown as { close(): void }).close();
    const { sweepStaleAttendance } = await import('../room-attendance');
    sweepStaleAttendance(w.room);
    expect(w.rows('SELECT left_at IS NOT NULL AS left FROM tab_attendance')).toEqual([{ left: 1 }]);
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
  });
});

describe('Suggestion Dropped', () => {
  it('queues a note with its tab and nobody behind it', async () => {
    const w = await started();
    await hearing(w, 'suggestion_dropped');
    const res = await w.drop('t1', 's', '  More plants please  ');
    expect(res.status).toBe(201);
    const [event] = w.queued();
    expect(event).toMatchObject({
      kind: 'suggestion_dropped',
      tab: 't1',
      data: { suggestion: 'More plants please' },
    });
    expect(event!.by).toBeUndefined();
    expect(JSON.stringify(event)).not.toContain(BEN);
  });
});
