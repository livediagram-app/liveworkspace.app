import { describeAutomationEvents } from '@liveworkspace/api-core/testing/automation-events-suite';
import { describe, expect, it, vi } from 'vitest';
import { box, ANA, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';
import { standingKey } from '@liveworkspace/automations/room';

const BASE = `/api/sites/${DOC}`;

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
  agentWrites: null,
  tabAddedByToken: null,
  standingKey: standingKey('site'),
});

describe('Agent Made Changes', () => {
  it('queues once per site change a token wrote, by the token’s name', async () => {
    const w = await started();
    await hearing(w, 'agent_changed');
    const change = (who?: Parameters<RoomWorld['send']>[3]) =>
      w.send(
        'POST',
        `${BASE}/tabs/t1/site`,
        { changes: [{ op: 'start', template: 'saas', replace: true }] },
        who,
      );
    expect((await change({ token: { name: 'Deploy Bot' } })).status).toBe(200);
    expect(w.queued()).toMatchObject([
      { kind: 'agent_changed', tab: 't1', by: { id: ANA, name: 'Deploy Bot' }, role: 'agent' },
    ]);
    // A person's change is no agent's.
    expect((await change()).status).toBe(200);
    expect(w.queued()).toHaveLength(1);
  });

  it('queues once for a restyle a token recoloured the elements with', async () => {
    const letter = {
      id: 't1',
      name: 'Letter',
      theme: 'ocean',
      elements: [{ ...box('b'), fillColor: '#cffafe' }],
    };
    const w = await started([letter]);
    await hearing(w, 'agent_changed');
    const res = await w.send(
      'POST',
      `${BASE}/tabs/t1/pages`,
      { pages: [{ op: 'tab_style', theme: 'forest' }] },
      { token: { name: 'Deploy Bot' } },
    );
    expect(res.status).toBe(200);
    const { changesetId } = await res.json<{ changesetId: string }>();
    expect(w.queued()).toMatchObject([
      { id: `agent:${changesetId}`, tab: 't1', by: { id: ANA, name: 'Deploy Bot' }, role: 'agent' },
    ]);
  });
});
