import { describeAutomationEvents } from '@liveworkspace/api-core/testing/automation-events-suite';
import { describe, expect, it, vi } from 'vitest';
import { box, ANA, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';
import { standingKey } from '@liveworkspace/automations/room';

const BASE = `/api/designs/${DOC}`;

async function started(
  tabs = [
    { id: 't1', name: 'Letter', elements: [box('a')] },
    { id: 't2', name: 'Deck', elements: [] },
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

describeAutomationEvents(world, {
  moments: async (w) => {
    await w.send('PUT', `${BASE}/components/c1`, {
      id: 'c1',
      name: 'Button',
      width: 120,
      height: 60,
      elements: [box('e1')],
      updatedAt: 0,
    });
  },
  readsThreads: true,
  versions: false,
  articles: false,
  comments: true,
  agentWrites: (id) => ({ op: 'add', element: box(id) }),
  tabAddedByToken: 'Deploy Bot',
  standingKey: standingKey('design'),
});

describe('Component Changed', () => {
  const main = (id: string, name: string) => ({
    id,
    name,
    width: 120,
    height: 60,
    elements: [box('e1')],
    updatedAt: 0,
  });
  const put = (w: RoomWorld, id: string, name: string, who?: Parameters<RoomWorld['send']>[3]) =>
    w.send('PUT', `${BASE}/components/${id}`, main(id, name), who);

  it('settles a burst of changes into one run, 2 minutes after the last, named by the last', async () => {
    const w = await started();
    const rule = await w.rule({
      trigger: { kind: 'component_changed' },
      steps: [{ kind: 'take_snapshot', name: 'After {{component.name}}' }],
    });
    for (const name of ['Button', 'Button 2', 'Primary Button'])
      expect((await put(w, 'c1', name)).status).toBe(200);
    // One stretch, carrying the last change.
    expect(w.rows('SELECT rule_id, key FROM automation_settles')).toEqual([
      { rule_id: rule.id, key: '' },
    ]);
    await w.alarm();
    expect(w.runs()).toEqual([]);
    vi.useFakeTimers({ now: Date.now() + 3 * 60_000, toFake: ['Date'] });
    await w.alarm();
    expect(w.runs()).toMatchObject([{ ruleId: rule.id, result: 'done' }]);
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'After Primary Button' },
    ]);
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
  });

  it('keeps to its one component when it picks one', async () => {
    const w = await started();
    const rule = await w.rule({ trigger: { kind: 'component_changed', component: 'c2' } });
    await put(w, 'c1', 'Button');
    expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
    await put(w, 'c2', 'Card');
    expect(w.rows('SELECT rule_id, key FROM automation_settles')).toEqual([
      { rule_id: rule.id, key: 'c2' },
    ]);
  });

  it('is an agent’s too when a token changes a component', async () => {
    const w = await started();
    await hearing(w, 'agent_changed');
    expect((await put(w, 'c1', 'Button', { token: { name: 'Deploy Bot' } })).status).toBe(200);
    expect(w.queued()).toMatchObject([
      { kind: 'agent_changed', by: { id: ANA, name: 'Deploy Bot' }, role: 'agent' },
    ]);
    expect(w.queued()[0]).not.toHaveProperty('tab');
    // A person's change is no agent's.
    await put(w, 'c1', 'Button 2');
    expect(w.queued()).toHaveLength(1);
  });
});
