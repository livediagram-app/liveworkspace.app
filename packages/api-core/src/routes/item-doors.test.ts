import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_CONTENT, type ItemAccess, type ItemRouteContext } from './access';
import {
  createItemDoors,
  createItemStart,
  createItemTabs,
  type ItemDoorBindings,
  type StartedItem,
} from './item-doors';

// What the worker settles before an item's Durable Object: whose create, under which grant, and what the index is told
// after. Each product's item route tests run its binding over its real store.

type Ctx = ItemRouteContext<{ INDEX_ORIGIN: string }> & { inItem?: boolean };
type Grant = NonNullable<Ctx['grant']>;
const grant = (over: Partial<Grant> = {}): Grant => ({
  item: 'i1',
  level: 'edit',
  tab: null,
  sub: 'user_ana',
  team: null,
  exp: 0,
  shareCode: null,
  token: 'signed',
  ...over,
});
const made = { id: 'i1', folderId: 'f1', teamId: 'team1' };

function setup(
  over: Partial<ItemDoorBindings<Ctx, Ctx>> & {
    answer?: () => Response;
    held?: Grant | null | Response;
    taken?: boolean;
    signed?: null;
    noIndex?: boolean;
  } = {},
) {
  const { answer, held, taken, signed, noIndex, ...rest } = over;
  const client = {
    createItem: vi.fn(async (_asked: object) => {
      if (taken) {
        throw new IndexError(409, 'item_exists');
      }
      return { item: made, grant: { grant: 'signed', exp: 1 } };
    }),
    recordOpen: vi.fn(async (): Promise<unknown> => undefined),
    updateItem: vi.fn(async (_id: string, _to: object): Promise<unknown> => undefined),
    deleteItem: vi.fn(async () => undefined),
  };
  const forgetGrant = vi.fn();
  const sent: Ctx[] = [];
  const waits: Promise<unknown>[] = [];
  const asked: string[] = [];
  const handle = createItemDoors<Ctx, Ctx>({
    collection: 'plans',
    noun: 'plan',
    responses: {
      json: (body, init) => Response.json(body, init),
      badRequest: (message) => new Response(message, { status: 400 }),
      notFound: () => new Response(null, { status: 404 }),
    },
    isInItem: (ctx): ctx is Ctx => ctx.inItem === true,
    answerInItem: async () => new Response('in the item'),
    handleList: async () => new Response('the list'),
    doors: ['copy', 'ws'].map((name) => async (ctx: Ctx) => {
      asked.push(name);
      return ctx.segments[3] === name ? new Response(name) : null;
    }),
    requireOwner: (ctx) => ctx.resolveOwner() ?? new Response(null, { status: 401 }),
    readBody: async (ctx) =>
      ctx.request
        .json()
        .then((body) => body as Record<string, unknown>)
        .catch(() => new Response('unread', { status: 400 })),
    indexService: {
      app: 'liveplanner',
      requestGrant: async () => ({ ok: true, grant: grant() }),
      clientFor: () => client as unknown as IndexClient,
      verifyGrant: async () => (signed === null ? null : grant()),
      forgetGrant,
    } as never,
    indexFor: () => (noIndex ? null : (client as unknown as IndexClient)),
    grantCallerOf: () => ({ kind: 'bearer', token: 'jwt', visitor: null }),
    resolveGrant: async () => (held === undefined ? grant() : held),
    agentHeaders: { client: 'X-Client', agent: 'X-Agent' },
    route: async (ctx) => {
      sent.push(ctx);
      return answer?.() ?? Response.json({ plan: { id: 'i1' } }, { status: 201 });
    },
    renamesAtIndex: (ctx) => !!ctx.token,
    intentOf: ({ intent }) =>
      intent === 'bad' ? new Response('intent', { status: 400 }) : 'pages:plan',
    ...rest,
  });
  const ask = (
    method: string,
    path = '',
    body?: unknown,
    more: Partial<Ctx> = {},
    headers = {},
  ) => {
    const url = new URL(`https://api.test/api/plans${path}`);
    return handle({
      request: new Request(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env: { INDEX_ORIGIN: 'https://index.test' },
      url,
      segments: url.pathname.slice(1).split('/'),
      resolveOwner: () => 'user_ana',
      waitUntil: (p: Promise<unknown>) => void waits.push(p),
      ...more,
    } as Ctx);
  };
  return { ask, client, sent, waits, asked, forgetGrant };
}

const NEW = { id: 'i1', name: 'Plan' };
const WITH_GRANT = { 'X-Index-Grant': 'signed' };
const status = async (res: Response | Promise<Response>) => (await res).status;
afterEach(() => void vi.restoreAllMocks());

describe('where a request goes', () => {
  it('is the item itself, the list, the doors in order, and then the item’s own object', async () => {
    const { ask, asked, sent } = setup();
    expect(await (await ask('GET', '/i1', undefined, { inItem: true })).text()).toBe('in the item');
    expect(await (await ask('GET')).text()).toBe('the list');
    expect(asked).toEqual([]);
    expect(await (await ask('GET', '/i1/ws')).text()).toBe('ws');
    expect(asked).toEqual(['copy', 'ws']);
    expect(sent).toEqual([]);
    await ask('GET', '/i1/tabs');
    expect(sent[0]!.grant).toEqual(grant());
  });

  it('is nowhere for another collection, no id, or one too long to name an object by', async () => {
    const { ask, sent } = setup();
    expect(await status(ask('GET', '/i1', undefined, { segments: ['api', 'others'] }))).toBe(404);
    expect(await status(ask('PUT'))).toBe(404);
    expect(await status(ask('GET', '/'))).toBe(404);
    expect(await status(ask('GET', `/${'x'.repeat(201)}`))).toBe(404);
    expect(
      await status(ask('GET', '', undefined, { segments: ['api', 'plans', undefined!, 'x'] })),
    ).toBe(404);
    expect(await status(ask('POST', '', { id: 'x'.repeat(201), name: 'n' }))).toBe(404);
    expect(sent).toEqual([]);
  });

  it('is refused as the index refuses it, and carries no grant the index did not give', async () => {
    const asks = new Response('password', { status: 401 });
    expect(await setup({ held: asks }).ask('GET', '/i1')).toBe(asks);
    expect(await setup({ held: asks }).ask('POST', '', NEW, {}, WITH_GRANT)).toBe(asks);
    const none = setup({ held: null });
    await none.ask('GET', '/i1');
    expect(none.sent[0]!.grant).toBeNull();
  });
});

describe('a create', () => {
  it('with a grant goes straight to the item', async () => {
    const { ask, client, sent } = setup();
    expect(await status(ask('POST', '', NEW, {}, WITH_GRANT))).toBe(201);
    expect(client.createItem).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
  });

  it('by an API client is made at the index first, and answers where it was filed', async () => {
    const { ask, client, waits } = setup();
    const body = { ...NEW, folderId: null, teamId: 'team1', source: 'mcp' };
    const res = await ask('POST', '', body);
    expect([res.status, await res.json()]).toEqual([
      201,
      { plan: { id: 'i1', folderId: 'f1', teamId: 'team1' } },
    ]);
    expect(client.createItem.mock.calls[0]![0]).toMatchObject({
      id: 'i1',
      title: 'Plan',
      folderId: null,
      teamId: 'team1',
      intent: 'pages:plan',
      source: 'ai',
    });
    await Promise.all(waits);
    expect(client.recordOpen).toHaveBeenCalledWith('i1', null);
  });

  it('leaves out what the body does not say, and counts no use it says is none', async () => {
    const { ask, client } = setup({ answer: () => Response.json({}, { status: 201 }) });
    const res = await ask('POST', '', { id: 'i1', name: ' ', markUsed: false });
    expect(await res.json()).toEqual({});
    const sent = client.createItem.mock.calls[0]![0];
    for (const field of ['title', 'folderId', 'teamId']) expect(sent).not.toHaveProperty(field);
    await ask('POST', '', { ...NEW, markUsed: 'yes' });
    expect(client.recordOpen).not.toHaveBeenCalled();
  });

  it('is refused before the index makes anything', async () => {
    const { ask, client } = setup();
    expect(await status(ask('POST', '', NEW, { resolveOwner: () => null }))).toBe(401);
    for (const body of [{}, { id: 'i1' }, { id: '', name: 'n' }, { id: 4, name: 'n' }]) {
      expect(await (await ask('POST', '', body)).text()).toBe('missing id/name');
    }
    expect(await (await ask('POST', '', { ...NEW, intent: 'bad' })).text()).toBe('intent');
    expect(await (await ask('POST')).text()).toBe('unread');
    expect(client.createItem).not.toHaveBeenCalled();
  });

  it('of an id already taken is the same client’s re-commit: its own grant decides', async () => {
    const { ask, client, sent } = setup({ taken: true });
    const res = await ask('POST', '', NEW);
    expect(await res.json()).toEqual({ plan: { id: 'i1' } });
    expect(sent[0]!.grant).toMatchObject({ item: 'i1' });
    expect(client.recordOpen).not.toHaveBeenCalled();
    expect(client.deleteItem).not.toHaveBeenCalled();
  });

  it('whose grant does not check out reaches the item with none', async () => {
    const { ask, sent } = setup({ signed: null });
    await ask('POST', '', NEW);
    expect(sent[0]!.grant).toBeNull();
  });

  it('carries the agent that made it, for History', async () => {
    const { ask, client } = setup();
    await ask('POST', '', NEW, { token: { id: 'k1' } }, { 'X-Agent': 'Claude' });
    expect(client.createItem.mock.calls[0]![0]).toMatchObject({
      agent: { name: 'Claude', via: 'api' },
    });
  });

  it('the item refuses leaves no item at the index, and counts no use', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { ask, client } = setup({ answer: () => new Response(null, { status: 400 }) });
    expect(await status(ask('POST', '', NEW))).toBe(400);
    expect(client.deleteItem).toHaveBeenCalledWith('i1', { permanent: true });
    expect(client.recordOpen).not.toHaveBeenCalled();
  });

  it('the index refuses never reaches the item', async () => {
    const { ask, client, sent } = setup();
    client.createItem.mockRejectedValue(new Error('down'));
    expect(await status(ask('POST', '', NEW))).toBeGreaterThanOrEqual(400);
    expect(sent).toEqual([]);
  });

  it('logs a use the index would not take, and answers all the same', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { ask, client, waits } = setup();
    client.recordOpen.mockRejectedValue(new Error('down'));
    expect(await status(ask('POST', '', NEW))).toBe(201);
    await Promise.all(waits);
    expect(warn).toHaveBeenCalledWith('[plans] use not recorded', {
      planId: 'i1',
      error: 'Error: down',
    });
  });
});

describe('a rename', () => {
  const ok = () => new Response(null, { status: 200 });
  const token = { token: { id: 'k1' } };

  it('by an API client is the index’s title too', async () => {
    const { ask, client } = setup({ answer: ok });
    await ask('PUT', '/i1', { name: ' New ' }, token);
    expect(client.updateItem).toHaveBeenCalledWith('i1', { title: 'New' });
  });

  it('is left alone when it is an editor’s, none at all, or refused by the item', async () => {
    const { ask, client } = setup({ answer: ok });
    await ask('PUT', '/i1', { name: 'New' });
    await ask('PUT', '/i1/tabs', { name: 'New' }, token);
    await ask('PUT', '/i1', { name: 4 }, token);
    await ask('PUT', '/i1', { name: ' ' }, token);
    await ask('PUT', '/i1', undefined, token);
    expect(client.updateItem).not.toHaveBeenCalled();
    const refused = setup({ answer: () => new Response(null, { status: 403 }) });
    await refused.ask('PUT', '/i1', { name: 'New' }, token);
    expect(refused.client.updateItem).not.toHaveBeenCalled();
    const alone = setup({ answer: ok, noIndex: true });
    expect(await status(alone.ask('PUT', '/i1', { name: 'New' }, token))).toBe(200);
    const bare = setup({ answer: ok });
    await bare.ask('PUT', '/i1', { name: 'New' }, { ...token, waitUntil: undefined });
    expect(bare.client.updateItem).not.toHaveBeenCalled();
  });
});

describe('an item started on its first read', () => {
  type Item = { id: string };
  const start = (startsAsLinkPerson: boolean, found: Item | null = null) => {
    let stored = found;
    const init = vi.fn(async (_env: object, id: string, _item: StartedItem) => {
      stored = { id };
    });
    const notifyMilestone = vi.fn(async () => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const started = createItemStart<ItemRouteContext<object>, Item>({
      collection: 'plans',
      idKey: 'planId',
      getItem: async () => stored,
      init,
      startsAsLinkPerson,
      notifyMilestone,
    });
    const open = (held: Grant | null | undefined) =>
      started(
        { env: {}, grant: held, waitUntil: () => undefined } as unknown as ItemRouteContext<object>,
        'i1',
      );
    return { open, init, notifyMilestone };
  };

  it('is the owner’s the grant names', async () => {
    const { open, init, notifyMilestone } = start(false);
    expect(await open(grant({ owner: 'user_bo', team: 'team1' }))).toEqual({ id: 'i1' });
    expect(init.mock.calls[0]![2]).toMatchObject({
      name: 'Untitled',
      ownerId: 'user_bo',
      teamId: 'team1',
    });
    expect(notifyMilestone).not.toHaveBeenCalled();
    const own = start(false);
    await own.open(grant());
    expect(own.init.mock.calls[0]![2]).toMatchObject({ ownerId: 'user_ana' });
    expect(own.notifyMilestone).toHaveBeenCalled();
  });

  it('is never a visitor’s, and a signed-in person’s through a link only where the product says so', async () => {
    const visitor = grant({ sub: 'link:CODE', shareCode: 'CODE' });
    const person = grant({ shareCode: 'CODE' });
    for (const allows of [true, false]) {
      const { open, init } = start(allows);
      expect(await open(visitor)).toBeNull();
      expect(init).not.toHaveBeenCalled();
      expect(await open(person)).toEqual(allows ? { id: 'i1' } : null);
    }
  });

  it('is nothing without a grant on it, and left alone once started', async () => {
    const { open, init } = start(true);
    expect(await open(null)).toBeNull();
    expect(await open(grant({ item: 'i2' }))).toBeNull();
    expect(init).not.toHaveBeenCalled();
    const there = start(true, { id: 'i1' });
    expect(await there.open(null)).toEqual({ id: 'i1' });
    expect(there.init).not.toHaveBeenCalled();
  });
});

describe('an item’s tabs alone', () => {
  const rows = ['t1', 't2'].map((id) => ({ id, name: id, kind: null }));
  const list = async (
    access: Partial<ItemAccess> | null,
    over: { rows?: typeof rows; started?: boolean } = {},
  ) => {
    const gateGrant = vi.fn(async (..._args: unknown[]) =>
      access
        ? { role: 'view' as const, tabScope: null, shareCode: null, community: false, ...access }
        : null,
    );
    const res = await createItemTabs<ItemRouteContext<object>>({
      gateGrant,
      passes: COMMUNITY_CONTENT,
      readTabs: async () => over.rows ?? rows,
      isStarted: async () => over.started ?? true,
      notFound: () => new Response(null, { status: 404 }),
      corsHeaders: { 'X-Cors': '1' },
    })({ env: {} } as ItemRouteContext<object>, 'i1');
    expect(gateGrant.mock.calls[0]![4]).toBe(COMMUNITY_CONTENT);
    return res;
  };

  it('are for whoever reads it, a tab’s link its own tab', async () => {
    const all = await (await list({})).json<{ tabs: object[] }>();
    expect(all.tabs).toHaveLength(2);
    const one = await (await list({ tabScope: 't2' })).json<{ tabs: object[] }>();
    expect(one.tabs).toEqual([expect.objectContaining({ id: 't2' })]);
    expect((await list(null)).status).toBe(404);
  });

  it('are missing for an item nothing started, and none for an empty one', async () => {
    expect((await list({}, { rows: [], started: false })).status).toBe(404);
    expect((await list({}, { rows: [] })).status).toBe(200);
  });
});
