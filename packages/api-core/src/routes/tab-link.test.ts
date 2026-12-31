import type { ItemGrant } from '@liveworkspace/index-app';
import { describe, expect, it, vi } from 'vitest';
import { createTabLinkRoute, type TabLinkContext } from './tab-link';

// The route's own decisions, over stand-ins: who may link a tab, and what each refusal answers. The steps it runs are
// @liveworkspace/index-app's tab-link.ts, tested there; each product's room test runs both over its real stores.

type Access = { role: string; tabScope: string | null; shareCode: string | null };
const OWN: Access = { role: 'edit', tabScope: null, shareCode: null };
const grant = (over: Partial<ItemGrant> = {}) =>
  ({ item: 'x', level: 'edit', team: null, owner: 'ana', ...over }) as ItemGrant;

function setup(
  over: {
    held?: Record<string, Access | null>;
    source?: ItemGrant | null | Response;
    target?: ItemGrant | null;
    items?: string[];
    owner?: string | Response;
    body?: Record<string, unknown> | Response;
    workbench?: boolean;
    copy?: object | null;
    taken?: boolean;
  } = {},
) {
  const items = over.items ?? ['target', 'source'];
  const take = vi.fn(async () => over.taken ?? true);
  const handle = createTabLinkRoute<TabLinkContext, { id: string }>({
    grantOn: (_ctx, id) => (over.held && id in over.held ? over.held[id]! : OWN),
    resolveGrant: async () => (over.source === undefined ? grant() : over.source),
    requireOwner: () => over.owner ?? 'ana',
    readBody: async () => over.body ?? { from: 'source' },
    itemMeta: async (_env, id) => (items.includes(id) ? { id } : null),
    missingItem: async () => new Response('missing', { status: 404 }),
    fromWorkbench: () => over.workbench ?? false,
    getTab: async (_env, _id, tabId) => (take.mock.calls.length > 0 ? { id: tabId } : null),
    sourceRoom: () => ({
      sharedTabCopy: async () =>
        (over.copy === undefined ? { members: ['source'], updatedAt: 1 } : over.copy) as never,
      shareJoined: async () => true,
    }),
    take,
    json: (body, init) => Response.json(body, init),
    badRequest: (message) => Response.json({ error: message }, { status: 400 }),
    forbidden: () => Response.json({ error: 'forbidden' }, { status: 403 }),
    notFound: () => Response.json({ error: 'not_found' }, { status: 404 }),
  });
  const ask = (path = '/api/items/target/tabs/t1/link', method = 'POST') =>
    handle({
      request: new Request(`https://api.test${path}`, { method }),
      env: {},
      segments: path.split('/').slice(1),
      grant: over.target === undefined ? grant() : over.target,
    });
  return { ask, take };
}

describe('the tab link route', () => {
  it('leaves every other path and method to the other routes', async () => {
    const { ask } = setup();
    expect(await ask('/api/items/target/tabs/t1/link', 'GET')).toBeNull();
    expect(await ask('/api/items/target/tabs/t1/name')).toBeNull();
    expect(await ask('/api/items/target/pages/t1/link')).toBeNull();
    expect(await ask('/api/items/target/tabs/t1')).toBeNull();
  });

  it('answers the tab once this item holds it', async () => {
    const { ask, take } = setup();
    const res = await ask();
    expect(res?.status).toBe(200);
    expect(await res?.json()).toEqual({ tab: { id: 't1' } });
    expect(take).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a share link’s grant on this item', { held: { target: { ...OWN, shareCode: 'CODE' } } }],
    ['one tab’s grant on this item', { held: { target: { ...OWN, tabScope: 't1' } } }],
    ['a Viewer here', { held: { target: { ...OWN, role: 'view' } } }],
    ['no access here', { held: { target: null } }],
    ['a request that carries no grant', { target: null }],
    ['a workbench session', { workbench: true }],
    ['a Viewer of the other item', { held: { source: { ...OWN, role: 'view' } } }],
    ['a share link’s grant on the other', { held: { source: { ...OWN, shareCode: 'CODE' } } }],
    ['no grant on the other', { source: null, held: { source: null } }],
  ])('refuses %s, taking nothing', async (_who, over) => {
    const { ask, take } = setup(over);
    const res = await ask();
    expect(res?.status).toBe(403);
    expect(await res?.json()).toEqual({ error: 'forbidden' });
    expect(take).not.toHaveBeenCalled();
  });

  it('refuses two scopes by name, a team’s item and the owner’s own', async () => {
    const { ask, take } = setup({ source: grant({ team: 'team1' }) });
    const res = await ask();
    expect(res?.status).toBe(403);
    expect(await res?.json()).toEqual({ error: 'different_scope' });
    expect(take).not.toHaveBeenCalled();
    // An owner the index did not name is none, so it matches nobody's.
    const unnamed = setup({ target: grant({ owner: undefined }) });
    expect((await unnamed.ask())?.status).toBe(403);
    expect(unnamed.take).not.toHaveBeenCalled();
  });

  it('answers what the index, the body and a missing item say', async () => {
    const asked = new Response('password', { status: 401 });
    expect(await setup({ source: asked }).ask()).toBe(asked);
    const nobody = new Response(null, { status: 401 });
    expect(await setup({ owner: nobody }).ask()).toBe(nobody);
    const unreadable = new Response(null, { status: 400 });
    expect(await setup({ body: unreadable }).ask()).toBe(unreadable);
    expect((await setup({ body: {} }).ask())?.status).toBe(400);
    expect(await (await setup({ items: ['source'] }).ask())?.text()).toBe('missing');
    expect((await setup({ items: ['target'] }).ask())?.status).toBe(404);
    expect((await setup({ copy: null }).ask())?.status).toBe(404);
    const full = { members: Array.from({ length: 1000 }, (_, i) => `d${i}`), updatedAt: 1 };
    expect((await setup({ copy: full }).ask())?.status).toBe(409);
  });
});
