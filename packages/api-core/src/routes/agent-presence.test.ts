import { RoomUnavailableError } from '@liveworkspace/api-kit/room-client';
import { computeRefs } from '@liveworkspace/element-model/element-refs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAgentPresenceRoute,
  type AgentPresenceBindings,
  type AgentPresenceContext,
} from './agent-presence';

// The route's own decisions, over stand-ins: which requests it takes, who it refuses and in what order. The suite in
// testing/agent-presence-suite.ts runs it through each product's real gates, refs and store.

type Bindings = AgentPresenceBindings<AgentPresenceContext, { id: string }>;

const ITEM = { id: 'd1', ownerId: 'ana', teamId: null };

function setup(over: Partial<Bindings> = {}) {
  const put = vi.fn<Bindings['putPresence']>(async () => ({
    ok: true,
    expiresAt: 9,
    created: true,
  }));
  const del = vi.fn<Bindings['deletePresence']>(async () => true);
  const report = vi.fn<Bindings['reportPresent']>(async () => undefined);
  const handle = createAgentPresenceRoute<AgentPresenceContext, { id: string }>({
    idKey: 'itemId',
    refsOf: () => computeRefs([]),
    getItem: async (_env, id) => (id === 'd1' ? ITEM : null),
    getTab: async (_env, _id, tabId) => (tabId === 't1' ? { id: tabId } : null),
    getParticipant: async () => null,
    missingItem: async () => new Response('missing', { status: 404 }),
    gateParticipate: async () => true,
    deniedParticipate: async () => new Response('denied', { status: 403 }),
    levelOf: (_ctx, _item, _tab, readOnly) => (readOnly ? 'view' : 'edit'),
    shareCodeOf: () => null,
    putPresence: put,
    deletePresence: del,
    reportPresent: report,
    json: (body, init) => Response.json(body, init),
    noContent: () => new Response(null, { status: 204 }),
    notFound: () => Response.json({ error: 'not_found' }, { status: 404 }),
    ...over,
  });
  const ask = (
    method: string,
    path = 'd1/tabs/t1/presence',
    ctx: Partial<AgentPresenceContext> & { body?: string } = {},
  ) =>
    handle({
      request: new Request('https://api.test/', {
        method,
        ...(method === 'PUT' ? { body: ctx.body ?? '{}' } : {}),
      }),
      env: {},
      segments: ['api', 'items', ...path.split('/')],
      token: { id: 'tok' },
      resolveOwner: () => 'ana',
      ...ctx,
    });
  return { ask, put, del, report };
}

describe('the agent presence route', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('leaves every other path and method to the other routes', async () => {
    const { ask } = setup();
    expect(await ask('GET')).toBeNull();
    expect(await ask('PUT', 'd1/tabs/t1')).toBeNull();
    expect(await ask('PUT', 'd1/tabs/t1/name')).toBeNull();
    expect(await ask('PUT', 'd1/pages/t1/presence')).toBeNull();
  });

  it('takes a token with an owner only, and asks the gate before anything of the tab', async () => {
    const getTab = vi.fn(async () => null);
    const { ask, put, del } = setup({ gateParticipate: async () => false, getTab });
    expect((await ask('PUT', undefined, { token: null }))?.status).toBe(403);
    expect((await ask('PUT', undefined, { resolveOwner: () => null }))?.status).toBe(403);
    expect(await (await ask('PUT', 'nope/tabs/t1/presence'))?.text()).toBe('missing');
    expect(await (await ask('PUT'))?.text()).toBe('denied');
    expect(await (await ask('DELETE'))?.text()).toBe('denied');
    expect(getTab).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('names an unknown person Anonymous, and shows a read-only token as the product levels it', async () => {
    const { ask, put, report } = setup();
    const waitUntil = vi.fn();
    const res = await ask('PUT', undefined, { token: { id: 'ro', readOnly: true }, waitUntil });
    expect(await res?.json()).toEqual({
      presence: { tabId: 't1', status: null, focus: [], expiresAt: 9 },
    });
    expect(put).toHaveBeenCalledWith(
      {},
      'd1',
      expect.objectContaining({ name: 'Anonymous', color: '#94a3b8', role: 'view', tokenId: 'ro' }),
    );
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledTimes(1);
    // A repeat of an entry already there is not counted.
    put.mockResolvedValueOnce({ ok: true, expiresAt: 9, created: false });
    expect((await ask('PUT', undefined, { waitUntil }))?.status).toBe(200);
    expect(report).toHaveBeenCalledTimes(1);
    // With nothing to hold the work open, a new entry is still set.
    expect((await ask('PUT'))?.status).toBe(200);
  });

  it('names the token’s owner, and the link its grant came through', async () => {
    const { ask, put } = setup({
      getParticipant: async (_env, id) => ({ name: `Name of ${id}`, color: '#123456' }),
      shareCodeOf: () => 'CODE',
    });
    await ask('PUT');
    expect(put).toHaveBeenCalledWith(
      {},
      'd1',
      expect.objectContaining({ name: 'Name of ana', color: '#123456', shareCode: 'CODE' }),
    );
  });

  it('clears an entry on a tab that has gone, and refuses to set one there', async () => {
    const { ask, del } = setup();
    expect((await ask('DELETE', 'd1/tabs/gone/presence'))?.status).toBe(204);
    expect(del).toHaveBeenCalledWith({}, 'd1', 'tok', 'gone');
    expect((await ask('PUT', 'd1/tabs/gone/presence'))?.status).toBe(404);
  });

  it('refuses a body it cannot read, and answers the room’s own refusals', async () => {
    const { ask, put, del } = setup();
    expect(await (await ask('PUT', undefined, { body: '{' }))?.json()).toEqual({
      error: 'invalid_json',
    });
    expect((await ask('PUT', undefined, { body: '{"ttl":5}' }))?.status).toBe(400);
    put.mockResolvedValueOnce({ ok: false, error: 'agent_presence_full' });
    expect((await ask('PUT'))?.status).toBe(409);
    put.mockRejectedValueOnce(new RoomUnavailableError('down'));
    expect((await ask('PUT'))?.status).toBe(503);
    put.mockRejectedValueOnce(new Error('bug'));
    await expect(ask('PUT')).rejects.toThrow('bug');
    del.mockRejectedValueOnce(new RoomUnavailableError('down'));
    expect((await ask('DELETE'))?.status).toBe(503);
    del.mockRejectedValueOnce(new Error('bug'));
    await expect(ask('DELETE')).rejects.toThrow('bug');
  });

  it('resolves each focus ref once, and refuses one that names nothing or several', async () => {
    const { ask } = setup({ refsOf: () => computeRefs(['web-app', 'web-api']) });
    const focus = async (refs: string[]) =>
      (await ask('PUT', undefined, { body: JSON.stringify({ focus: refs }) }))?.json();
    expect(await focus(['web-app', 'web-app'])).toMatchObject({ presence: { focus: ['web-app'] } });
    expect(await focus(['nope', 'web-app'])).toEqual({ error: 'focus_not_found', refs: ['nope'] });
    expect(await focus(['web'])).toMatchObject({ error: 'focus_ambiguous', ref: 'web' });
  });
});
