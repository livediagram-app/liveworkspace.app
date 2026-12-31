import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeAutomationRoutes } from '@liveworkspace/api-core/testing/automation-routes-suite';
import {
  ANA,
  BEN,
  DOC,
  roomWorld,
  type Who,
} from '../document-room/automations/test-automation-world';

// Who may do what with the item's Automations, in its real room: the shared suite over this app's gates.
describeAutomationRoutes({
  item: 'document',
  app: 'liveknowledge',
  ANA,
  BEN,
  DOC,
  roomWorld,
  oneTabLevels: ['view', 'participate', 'edit'],
});

// Knowledge's own: an Editor's full token writes with nothing granted, and a token never outranks its person.
describe('a full API token', () => {
  afterEach(() => vi.restoreAllMocks());

  const BASE = `/api/documents/${DOC}/automations`;
  const TOKEN: Who = { token: { name: 'Robot' } };
  const RULE = {
    name: 'Friday Snapshot',
    trigger: { kind: 'manual' },
    conditions: [],
    steps: [{ kind: 'take_snapshot', name: 'Week of {{now.date}}' }],
    chain: false,
    timeZone: 'UTC',
  };

  async function started() {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const w = roomWorld();
    await w.create([{ id: 't1', name: 'Letter', elements: [] }]);
    return w;
  }

  it("changes the rules when it is an Editor's, nothing granted", async () => {
    const w = await started();
    const rule = await w.rule({});
    expect((await w.send('PUT', `${BASE}/${rule.id}`, RULE, TOKEN)).status).toBe(200);
    expect((await w.send('POST', `${BASE}/${rule.id}/run`, {}, TOKEN)).status).toBe(200);
  });

  it('is refused whatever it holds when its person is a Participant', async () => {
    const w = await started();
    const participant: Who = { id: BEN, level: 'participate', token: { name: 'Robot' } };
    const res = await w.send('GET', BASE, undefined, participant);
    expect(res.status).toBe(403);
    expect((await res.json<{ error?: string }>()).error).toBe('automations_need_editor');
  });
});
