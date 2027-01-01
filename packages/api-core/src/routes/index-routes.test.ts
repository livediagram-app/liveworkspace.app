import type { IndexClient, Item } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createIndexRoutes, type IndexRouteBindings } from './index-routes';

// The index's doors for an API client, over a stand-in for its client: what each asks the index for, and what it
// refuses itself. Who may do each is the index's answer. Each product's index-adapters tests run its binding.

type Ctx = ItemRouteContext<object>;
const item = {
  id: 'i1',
  title: 'Plan',
  app: 'liveplanner',
  teamId: null,
  trashedAt: null,
  sharedVia: null,
} as unknown as Item;

function setup(
  over: Partial<IndexRouteBindings<Ctx>> & { client?: Response; fails?: Error; post?: string } = {},
) {
  const { client: down, fails, post, ...rest } = over;
  const client = {
    deleteItem: vi.fn(async (_id: string, _opts: object) => {
      if (fails) throw fails;
      return { purgeAt: 99 };
    }),
    copyItem: vi.fn(async (_id: string, _opts: object, _share: unknown) => ({ item })),
    createShareLink: vi.fn(async (_id: string, _link: object) => ({ link: { code: 'CODE' } })),
    setShareSignIn: vi.fn(async (_id: string, rule: object) => ({ signIn: rule })),
    archiveItem: vi.fn(async () => ({ item })),
    updateItem: vi.fn(async (_id: string, _to: object) => ({ item })),
    getItem: vi.fn(async () => ({ item })),
    listShareLinks: vi.fn(async () => ({ links: [] })),
  };
  const joined = { userId: 'user_ana', status: 'joined', role: 'owner' };
  const teamPeople = vi.fn(async () => [joined] as never);
  const countCopy = vi.fn(async () => undefined);
  const listAsked = vi.fn(async (_client: IndexClient, _asked: object) => {
    if (fails) throw fails;
    return [item];
  });
  const sharedAsked = vi.fn(
    async () =>
      [
        { item: { ...item, id: 's1', ownerId: 'user_bo', folderId: 'f1' }, level: 'view' },
        { item: { ...item, id: 's2', ownerId: 'user_bo', teamId: 't1' }, level: 'edit' },
        { item: { ...item, id: 's3', ownerId: 'user_cy' }, level: 'participate' },
      ] as never,
  );
  const ownerNames = vi.fn(
    async (_env: object, _ids: readonly string[]) => new Map([['user_bo', { name: 'Bo' }]]),
  );
  const routes = createIndexRoutes<Ctx>({
    collection: 'plans',
    noun: 'plan',
    json: (body, init) => Response.json(body, init),
    noContent: (headers) => new Response(null, { status: 204, headers }),
    requireOwner: (ctx) => ctx.resolveOwner() ?? new Response(null, { status: 400 }),
    index: {
      clientFor: () => down ?? (client as unknown as IndexClient),
      listAsked,
      sharedAsked,
      summaryOf: (i) => ({ id: i.id, name: i.title }),
      shareLinkOf: (link) => link,
      refusal: (err) => new Response((err as Error).message, { status: 409 }),
    },
    ownerNames,
    filing: { teamPeople },
    goesOffline: (request) => request.headers.get('X-Offline') === '1',
    purgeOffline: async (_ctx, _id, purge) => purge(),
    postTitle: async (_env, _id, code) => (code === 'POST' ? (post ?? 'The post') : null),
    countCopy,
    capsCopyName: false,
    countsNamedCopies: false,
    offersLevel: () => true,
    setsSignIn: true,
    ...rest,
  });
  const ctxOf = (method: string, path: string, body?: object, headers = {}, more = {}) => {
    const url = new URL(`https://api.test/api/plans${path}`);
    return {
      request: new Request(url, {
        method,
        headers,
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      env: {},
      url,
      segments: url.pathname.slice(1).split('/'),
      verifiedUserId: 'user_ana',
      resolveOwner: () => 'user_ana',
      teams: [],
      ...more,
    } as unknown as Ctx;
  };
  const ask = async (...args: Parameters<typeof ctxOf>) =>
    (await routes.handleIndexRoutes(ctxOf(...args)))!;
  const list = (query = '', more = {}) =>
    routes.handleList(ctxOf('GET', query, undefined, {}, more));
  return { ask, list, client, countCopy, listAsked, ownerNames, sharedAsked, teamPeople };
}

const IN_TEAM = { teams: [{ id: 'team1', name: 'Team', role: 'owner' }] };
const VIA_POST = { 'X-Share-Code': 'POST' };
afterEach(() => void vi.restoreAllMocks());

describe('the list', () => {
  it('is what the index answers the caller', async () => {
    const { list, listAsked } = setup();
    expect(await (await list('?team=all&q=road')).json()).toEqual({
      plans: [{ id: 'i1', name: 'Plan' }],
    });
    expect(listAsked.mock.calls[0]![1]).toMatchObject({ q: 'road' });
  });

  it('with shared=1 is what others shared, each with the caller’s role and its owner’s name, and no place', async () => {
    const { list, listAsked, ownerNames } = setup();
    const { plans } = await (await list('?shared=1&q=plan')).json<{ plans: object[] }>();
    const nowhere = { name: 'Plan', folderId: null, teamId: null };
    expect(plans).toEqual([
      { id: 's1', ...nowhere, role: 'view', ownerName: 'Bo' },
      // A team's names no person, as the Explorer's page doesn't; nor does one whose name is unknown.
      { id: 's2', ...nowhere, role: 'edit' },
      { id: 's3', ...nowhere, role: 'participate' },
    ]);
    expect(ownerNames.mock.calls[0]![1]).toEqual(['user_bo', 'user_cy']);
    expect(listAsked).not.toHaveBeenCalled();
    expect((await setup().list('?shared=1&team=all')).status).toBe(400);
  });

  it('is refused to nobody, for a query it cannot read, and as the index refuses it', async () => {
    expect((await setup().list('', { resolveOwner: () => null })).status).toBe(400);
    expect((await setup().list('?limit=x')).status).toBe(400);
    const down = new Response(null, { status: 503 });
    expect(await setup({ client: down }).list()).toBe(down);
    expect((await setup({ fails: new Error('no') }).list()).status).toBe(409);
  });
});

describe('which paths are the index’s', () => {
  it.each([
    ['GET', ''],
    ['GET', '/i1'],
    ['GET', '/i1/copy'],
    ['POST', '/i1/tabs'],
    ['DELETE', '/i1/share'],
  ])('leaves %s %s to the other routes', async (method, path) => {
    expect(await setup().ask(method, path)).toBeNull();
  });

  it('leaves filing to the index alone where the product has no such door', async () => {
    const { ask } = setup({ filing: null });
    for (const door of ['archive', 'unarchive', 'move']) {
      expect(await ask('POST', `/i1/${door}`, {})).toBeNull();
    }
  });

  it('answers what stands between it and the index', async () => {
    const down = new Response(null, { status: 503 });
    expect(await setup({ client: down }).ask('DELETE', '/i1')).toBe(down);
    const refused = await setup({ fails: new Error('not yours') }).ask('DELETE', '/i1');
    expect([refused.status, await refused.text()]).toEqual([409, 'not yours']);
  });
});

describe('a delete', () => {
  it('goes to the Trash, saying when it is purged, or for good when asked', async () => {
    const { ask, client } = setup();
    const res = await ask('DELETE', '/i1');
    expect(res.status).toBe(204);
    expect(res.headers.get('X-Trash-Purge-At')).toBe('99');
    expect(client.deleteItem).toHaveBeenCalledWith('i1', { permanent: false, fromLive: true });
    await ask('DELETE', '/i1?permanent=1');
    expect(client.deleteItem).toHaveBeenLastCalledWith('i1', { permanent: true, fromLive: false });
  });

  it('takes an offline item’s cloud copy for good, through what the product does first', async () => {
    const offline = { 'X-Offline': '1' };
    const plain = setup();
    expect((await plain.ask('DELETE', '/i1', undefined, offline)).status).toBe(204);
    expect(plain.client.deleteItem).toHaveBeenCalledWith('i1', {
      permanent: true,
      reason: 'offline',
    });
    const told: string[] = [];
    const quiet = setup({
      purgeOffline: async (_ctx, id, purge) => {
        told.push(id);
        await purge();
        return undefined;
      },
    });
    const res = await quiet.ask('DELETE', '/i1', undefined, offline);
    expect(res.headers.get('X-Trash-Purge-At')).toBeNull();
    expect(told).toEqual(['i1']);
  });
});

describe('a copy', () => {
  it('takes the name asked for, or none', async () => {
    const { ask, client, countCopy } = setup();
    const res = await ask('POST', '/i1/copy', { name: ' Mine ' });
    expect([res.status, await res.json()]).toEqual([
      201,
      { plan: { id: 'i1', name: 'Plan', tabs: [] } },
    ]);
    expect(client.copyItem.mock.calls[0]!.slice(0, 2)).toEqual(['i1', { title: ' Mine ' }]);
    await ask('POST', '/i1/copy', { name: 4 });
    expect(client.copyItem.mock.calls[1]![1]).toEqual({});
    expect(countCopy).not.toHaveBeenCalled();
    const capped = setup({ capsCopyName: true });
    await capped.ask('POST', '/i1/copy', { name: ' Mine ' });
    expect(capped.client.copyItem.mock.calls[0]![1]).toEqual({ title: 'Mine' });
  });

  it('through a Community post is named after the post, and counted toward it', async () => {
    const { ask, client, countCopy } = setup();
    await ask('POST', '/i1/copy', {}, VIA_POST);
    expect(client.copyItem.mock.calls[0]![1]).toEqual({ title: 'The post' });
    expect(countCopy).toHaveBeenCalledTimes(1);
    await ask('POST', '/i1/copy', {}, { 'X-Share-Code': 'OTHER' });
    expect(client.copyItem.mock.calls[1]![1]).toEqual({});
    await ask('POST', '/i1/copy', {}, VIA_POST, { verifiedUserId: null, resolveOwner: () => null });
    await ask('POST', '/i1/copy', { name: 'Mine' }, VIA_POST);
    expect(countCopy).toHaveBeenCalledTimes(1);
    await ask('POST', '/i1/copy', {}, VIA_POST, { verifiedUserId: null });
    expect(countCopy).toHaveBeenCalledTimes(2);
  });

  it('with a name of its own counts too where the product says so', async () => {
    const { ask, client, countCopy } = setup({ countsNamedCopies: true });
    await ask('POST', '/i1/copy', { name: 'Mine' }, VIA_POST);
    expect(countCopy).toHaveBeenCalledTimes(1);
    expect(client.copyItem.mock.calls[0]![1]).toEqual({ title: 'Mine' });
  });
});

describe('filing an item', () => {
  it('takes it to Archived and back out', async () => {
    const { ask, client } = setup();
    expect(await (await ask('POST', '/i1/archive')).json()).toEqual({
      plan: { id: 'i1', name: 'Plan' },
    });
    expect(client.archiveItem).toHaveBeenCalledWith('i1');
    expect((await ask('POST', '/i1/unarchive', { folderId: 4 })).status).toBe(400);
  });

  it('moves it for a caller who is known, and says what a move would do', async () => {
    const { ask, client, teamPeople } = setup();
    const moved = await ask('POST', '/i1/move', { folderId: 'f1' });
    expect(await moved.json()).toEqual({ plan: { id: 'i1', name: 'Plan' } });
    expect(client.updateItem).toHaveBeenCalledWith('i1', { folderId: 'f1' });
    const nowhere = await ask('POST', '/i1/move', {});
    expect([nowhere.status, await nowhere.json()]).toEqual([400, { error: 'invalid_body' }]);
    const plan = await (
      await ask('GET', '/i1/move?team=team1', undefined, {}, IN_TEAM)
    ).json<object>();
    expect(plan).toHaveProperty('move');
    expect(teamPeople).toHaveBeenCalledWith({}, 'team1');
    const nobody = await ask('POST', '/i1/move', {}, {}, { resolveOwner: () => null });
    expect(nobody.status).toBe(400);
    expect(client.updateItem).toHaveBeenCalledTimes(1);
  });
});

describe('a share link', () => {
  it('is made as asked', async () => {
    const { ask, client } = setup();
    const res = await ask('POST', '/i1/share', { role: 'view' });
    expect([res.status, await res.json()]).toEqual([201, { link: { code: 'CODE' } }]);
    expect(client.createShareLink.mock.calls[0]![1]).toMatchObject({ level: 'view' });
    expect((await ask('POST', '/i1/share', {})).status).toBe(201);
    const signed = await ask('POST', '/i1/share', { requireSignIn: true });
    expect(await signed.json()).toMatchObject({ signIn: { requireAccount: true } });
  });

  it('leaves the item’s sign-in rule alone, whatever is asked, in an app that sets it elsewhere', async () => {
    const { ask, client } = setup({ setsSignIn: false });
    for (const rule of [{ requireSignIn: false }, { requireSignIn: true }, { domains: 'nope' }]) {
      const res = await ask('POST', '/i1/share', { role: 'view', ...rule });
      expect([res.status, await res.json()]).toEqual([201, { link: { code: 'CODE' } }]);
    }
    expect(client.setShareSignIn).not.toHaveBeenCalled();
  });

  it('is never made at another level than the one named', async () => {
    const { ask, client } = setup({ offersLevel: (level) => level !== 'view' });
    for (const [body, error] of [
      [{ role: 'boss' }, expect.any(String)],
      [{ role: 'view' }, 'level_not_offered'],
      [{ requireSignIn: 'yes' }, expect.any(String)],
    ] as const) {
      const res = await ask('POST', '/i1/share', body);
      expect([res.status, await res.json()]).toEqual([400, expect.objectContaining({ error })]);
    }
    expect(client.createShareLink).not.toHaveBeenCalled();
  });
});
