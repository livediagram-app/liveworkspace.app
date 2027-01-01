import type { IndexClient } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createTrashRoutes } from './trash';

// The Trash for API clients, over a stand-in for the index: whose Trash, what an emptied one answers and what is passed
// on. Each product's trash.test.ts runs its binding.

type Ctx = ItemRouteContext<object>;
const row = (over: object = {}) => ({
  id: 'i1',
  title: 'Plan',
  teamId: null,
  updatedAt: 5,
  trashedAt: 9,
  purgeAt: 99,
  trashReason: 'empty',
  ...over,
});

function setup(
  over: { empties?: boolean; owner?: string | Response; client?: Response; fails?: Error } = {},
) {
  const pages = [
    { items: [row()], nextCursor: 'next' },
    {
      items: [
        row({ id: 'i2', teamId: 'team1', trashedAt: null, purgeAt: null, trashReason: null }),
        row({ id: 'i3', teamId: 'gone' }),
      ],
      nextCursor: null,
    },
  ];
  const client = {
    listTrash: vi.fn(async (_asked: object) => pages.shift()!),
    emptyTrash: vi.fn(async (_asked: object) => ({ purged: 2 })),
    restoreItem: vi.fn(async (_id: string, _opts: object) => ({ item: row() })),
    deleteItem: vi.fn(async (_id: string, _opts: object) => {
      if (over.fails) throw over.fails;
    }),
  };
  const handle = createTrashRoutes<Ctx>({
    app: 'liveplanner',
    noun: 'plan',
    empties: over.empties ?? true,
    requireOwner: () => over.owner ?? 'user_ana',
    clientFor: () => over.client ?? (client as unknown as IndexClient),
    refusal: (err) => new Response((err as Error).message, { status: 409 }),
    json: (body, init) => Response.json(body, init),
    noContent: () => new Response(null, { status: 204 }),
    notFound: () => new Response(null, { status: 404 }),
  });
  const ask = (method: string, path = '', more: Partial<Ctx> = {}) => {
    const url = new URL(`https://api.test/api/trash${path}`);
    return handle({
      request: new Request(url, { method }),
      env: {},
      url,
      segments: url.pathname.slice(1).split('/'),
      teams: [{ id: 'team1', name: 'Team', role: 'owner' }],
      ...more,
    } as Ctx);
  };
  return { ask, client };
}

afterEach(() => void vi.restoreAllMocks());

describe('the Trash', () => {
  it('lists every page, each item with its team and its purge date', async () => {
    const { ask, client } = setup();
    const { trash } = (await (await ask('GET')).json()) as { trash: Record<string, unknown>[] };
    expect(trash[0]).toEqual({
      id: 'i1',
      name: 'Plan',
      teamId: null,
      teamName: null,
      trashedAt: 9,
      purgeAt: 99,
      reason: 'empty',
    });
    // One the index gave no date: from its last save, and thirty days on.
    expect(trash[1]).toMatchObject({ teamName: 'Team', trashedAt: 5, reason: 'deleted' });
    expect(trash[1]!.purgeAt).toBeGreaterThan(5);
    expect(trash[2]).toMatchObject({ teamName: null });
    expect(client.listTrash.mock.calls[1]![0]).toMatchObject({
      app: 'liveplanner',
      cursor: 'next',
    });
  });

  it('restores and purges only what is in it', async () => {
    const { ask, client } = setup();
    expect(await (await ask('POST', '/i1/restore')).json()).toEqual({
      plan: { id: 'i1', name: 'Plan' },
    });
    expect(client.restoreItem).toHaveBeenCalledWith('i1', { fromTrash: true });
    expect((await ask('DELETE', '/i1')).status).toBe(204);
    expect(client.deleteItem).toHaveBeenCalledWith('i1', { permanent: true, fromTrash: true });
  });

  it('empties the caller’s own, or a team’s they are in, where the product does', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { ask, client } = setup();
    for (const path of ['', '?team=personal']) {
      expect(await (await ask('DELETE', path)).json()).toEqual({ purged: 2 });
      expect(client.emptyTrash).toHaveBeenLastCalledWith({ app: 'liveplanner' });
    }
    await ask('DELETE', '?team=team1');
    expect(client.emptyTrash).toHaveBeenLastCalledWith({ app: 'liveplanner', team: 'team1' });
    expect(info).toHaveBeenLastCalledWith('[trash] emptied', 'team', 2);
    expect((await ask('DELETE', '?team=theirs')).status).toBe(404);
    expect((await ask('DELETE', '?team=team1', { teams: null })).status).toBe(404);
    const kept = setup({ empties: false });
    expect((await kept.ask('DELETE')).status).toBe(404);
    expect(kept.client.emptyTrash).not.toHaveBeenCalled();
  });

  it('answers nobody, no index, the index’s refusal and every other path', async () => {
    const nobody = new Response(null, { status: 400 });
    expect(await setup({ owner: nobody }).ask('GET')).toBe(nobody);
    const down = new Response(null, { status: 503 });
    expect(await setup({ client: down }).ask('GET')).toBe(down);
    const refused = await setup({ fails: new Error('not_trashed') }).ask('DELETE', '/i1');
    expect([refused.status, await refused.text()]).toEqual([409, 'not_trashed']);
    for (const [method, path] of [
      ['POST', ''],
      ['GET', '/i1'],
      ['POST', '/i1/purge'],
      ['GET', '/i1/restore'],
    ] as const) {
      expect((await setup().ask(method, path)).status).toBe(404);
    }
  });
});
