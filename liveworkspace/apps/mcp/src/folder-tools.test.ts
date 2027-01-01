// list_folders and move_item end to end through the one MCP's Worker entry (liveworkspace/docs/specs/021-mcp/mcp.md
// "Folders and moving"), over a stand-in of each app's api that files items as the real doors do
// (@liveworkspace/index-app move-doors.ts): who may is its answer, never this server's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issueTokens } from '@liveworkspace/mcp-kit/oauth-tokens';
import { APPS, refOf, type AppId, type Binding } from './apps';
import { forgetCatalogues } from './app-client';
import { forgetBearers } from './bearer';
import { runCore } from './core';
import type { Env } from './env';
import { FOLDERS_LISTED_MAX } from './folder-tools';
import { keepGrant } from './grants';
import { oneMcp } from './one-mcp';

const worker = oneMcp<Env>((e) => e);
const HOST = 'mcp.liveworkspace.test';
const ADA = 'lwt_ada';
const BOB = { count: 1, names: ['Bob'] };
const NOBODY = { count: 0, names: [] };

type Folder = { id: string; name: string; parentId: string | null; teamId: string | null };
let folders: Folder[];
let at: { teamId: string | null; folderId: string | null };
let plan: Record<string, unknown>;
// The api's refusal of a path, by its method.
let refusals: Partial<Record<'GET' | 'POST', { status: number; error: string }>>;
let calls: { app: AppId; request: string; body: unknown; auth: string | null }[];
let down: Set<AppId>;
let unauthorised: Set<AppId>;
let live: boolean;

function api(app: AppId): Fetcher {
  return {
    fetch: async (input: RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const path = url.pathname.replace(/^\/api/, '');
      if (path === '/tokens/current') return new Response('{}', { status: live ? 200 : 401 });
      const text = await request.text();
      const body = text ? (JSON.parse(text) as Record<string, string | null>) : null;
      calls.push({
        app,
        request: `${request.method} ${path}${url.search}`,
        body,
        auth: request.headers.get('Authorization'),
      });
      if (down.has(app)) return Response.json({ error: 'index_unavailable' }, { status: 503 });
      if (unauthorised.has(app)) return Response.json({ error: 'unauthorized' }, { status: 401 });
      if (path === '/teams')
        return Response.json({
          teams: [
            { id: 't_fin', name: 'Finance Team' },
            { id: 't_ops', name: 'Ops' },
          ],
          own: { id: 'my_user_ada', name: 'Ada’s Space' },
        });
      const team = url.searchParams.get('team');
      if (path === '/folders')
        return Response.json({
          folders: folders.filter((f) =>
            team === 'all' ? true : team === 'personal' ? f.teamId === null : f.teamId === team,
          ),
        });
      const refusal = refusals[request.method as 'GET' | 'POST'];
      if (refusal) return Response.json({ error: refusal.error }, { status: refusal.status });
      if (request.method === 'GET') {
        const to = team === 'personal' ? null : team;
        return Response.json({
          move: {
            id: 'x1',
            name: 'Budget',
            from: at,
            to: { teamId: to },
            changesSpace: to !== at.teamId,
            ...plan,
          },
        });
      }
      const named = body!.teamId === 'personal' ? null : body!.teamId;
      at = { teamId: named === undefined ? at.teamId : named, folderId: body!.folderId ?? null };
      return Response.json({ item: { id: 'x1', ...at } });
    },
  } as unknown as Fetcher;
}

const quiet = {
  fetch: async (input: RequestInfo, init?: RequestInit) => {
    const { id } = await new Request(input, init).json<{ id: number }>();
    return Response.json({ jsonrpc: '2.0', id, result: { tools: [] } });
  },
} as unknown as Fetcher;

function mockKV(): KVNamespace {
  const m = new Map<string, string>();
  return {
    get: async (k: string, type?: string): Promise<unknown> => {
      const v = m.get(k);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    put: async (k: string, v: string) => void m.set(k, v),
    delete: async (k: string) => void m.delete(k),
  } as unknown as KVNamespace;
}

let env: Env;
beforeEach(() => {
  forgetCatalogues();
  forgetBearers();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  folders = [
    { id: 'f-clients', name: 'Clients', parentId: null, teamId: null },
    { id: 'f-acme', name: 'Acme', parentId: 'f-clients', teamId: null },
    { id: 'f-plans', name: 'Plans', parentId: null, teamId: null },
    { id: 't-plans', name: 'Plans', parentId: null, teamId: 't_ops' },
    { id: 't-2027', name: '2027', parentId: null, teamId: 't_fin' },
  ];
  at = { teamId: null, folderId: null };
  plan = { gains: BOB, loses: NOBODY, linked: false, posted: false, version: 'v1' };
  refusals = {};
  calls = [];
  down = new Set();
  unauthorised = new Set();
  live = true;
  env = {
    ...(Object.fromEntries(APPS.map((a) => [a.binding, quiet])) as Record<Binding, Fetcher>),
    OAUTH_KV: mockKV(),
    TOKEN_API: api('livediagram'),
    APIS: Object.fromEntries(APPS.map((a) => [a.binding, api(a.app)])),
  };
});
afterEach(() => vi.restoreAllMocks());

type Result = {
  content: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

async function call(name: string, args: Record<string, unknown>, account = ADA) {
  const { access_token: token } = await issueTokens(env.OAUTH_KV, {
    aud: `https://${HOST}/mcp`,
    clientId: 'client',
    upstream: account,
  });
  const response = await worker.fetch(
    new Request(`https://${HOST}/mcp`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    }),
    env,
    {
      waitUntil: () => {},
      passThroughOnException: () => {},
      props: {},
    } as unknown as ExecutionContext,
  );
  if (response.status !== 200) return { status: response.status, result: {} as Result };
  return { status: 200, result: (await response.json<{ result: Result }>()).result };
}
const tool = async (name: string, args: Record<string, unknown> = {}) =>
  (await call(name, args)).result;
const move = (args: Record<string, unknown>) => tool('move_item', { ref: 'plan:x1', ...args });
const posts = () => calls.filter((c) => c.request.startsWith('POST'));

describe('list_folders', () => {
  it('lists every space’s folders with their paths, the person’s own first, in two calls of one app', async () => {
    const result = await tool('list_folders');
    expect(result.structuredContent).toEqual({
      count: 5,
      spaces: [
        {
          space: 'Ada’s Space',
          spaceId: 'personal',
          folders: [
            { id: 'f-clients', path: 'Clients' },
            { id: 'f-acme', path: 'Clients/Acme' },
            { id: 'f-plans', path: 'Plans' },
          ],
        },
        { space: 'Finance Team', spaceId: 't_fin', folders: [{ id: 't-2027', path: '2027' }] },
        { space: 'Ops', spaceId: 't_ops', folders: [{ id: 't-plans', path: 'Plans' }] },
      ],
    });
    expect(calls.map((c) => c.request).sort()).toEqual(['GET /folders?team=all', 'GET /teams']);
    expect(calls.every((c) => c.auth === `Bearer ${ADA}`)).toBe(true);
  });

  it('narrows to a space and to words in the path', async () => {
    expect((await tool('list_folders', { space: 'ops' })).structuredContent).toMatchObject({
      count: 1,
      spaces: [{ space: 'Ops' }],
    });
    expect((await tool('list_folders', { query: 'acme CLIENTS' })).structuredContent).toMatchObject(
      {
        count: 1,
      },
    );
    const unknown = await tool('list_folders', { space: 'Legal' });
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]!.text).toContain('You are in no space called "Legal"');
  });

  it('lists so many and says to narrow', async () => {
    folders = Array.from({ length: FOLDERS_LISTED_MAX + 5 }, (_, i) => ({
      id: `f${i}`,
      name: `N${i}`,
      parentId: null,
      teamId: null,
    }));
    const { structuredContent } = await tool('list_folders');
    expect(structuredContent).toMatchObject({ count: FOLDERS_LISTED_MAX + 5 });
    expect(structuredContent!.note).toContain('space or query');
    const [own] = structuredContent!.spaces as { folders: unknown[] }[];
    expect(own!.folders).toHaveLength(FOLDERS_LISTED_MAX);
  });

  it('asks the next app when one is down or refuses a live token, and fails in words when all are', async () => {
    down.add('livediagram');
    unauthorised.add('livedocuments');
    expect((await tool('list_folders')).structuredContent).toMatchObject({ count: 5 });
    expect(calls.at(-1)!.app).toBe('liveplanner');
    for (const a of APPS) down.add(a.app);
    unauthorised.clear();
    expect((await tool('list_folders')).isError).toBe(true);
  });

  it('answers 401 for a token that is dead', async () => {
    forgetBearers();
    await tool('list_folders');
    live = false;
    unauthorised.add('livediagram');
    expect((await call('list_folders', {})).status).toBe(401);
  });
});

describe('move_item within a space', () => {
  it.each(APPS.map((a) => [a.kind, a] as const))(
    'moves a %s to a folder named in words',
    async (_k, spec) => {
      const result = await tool('move_item', { ref: refOf(spec, 'x1'), folder: 'clients/acme' });
      expect(result.structuredContent).toEqual({
        ref: `${spec.kind}:x1`,
        name: 'Budget',
        moved: true,
        where: 'Clients/Acme in Ada’s Space',
        space: 'Ada’s Space',
        folder: { id: 'f-acme', path: 'Clients/Acme' },
      });
      // Its space is not named, so the index itself keeps the move inside it.
      expect(posts()).toEqual([
        {
          app: spec.app,
          request: `POST /${spec.itemWord}s/x1/move`,
          body: { folderId: 'f-acme' },
          auth: `Bearer ${ADA}`,
        },
      ]);
    },
  );

  it('moves it to the top of its space by the space alone', async () => {
    at = { teamId: 't_ops', folderId: 't-plans' };
    expect((await move({ space: 'Ops' })).structuredContent).toMatchObject({
      moved: true,
      where: 'Ops',
      folder: null,
    });
    expect(posts()[0]!.body).toEqual({ folderId: null });
  });

  it('says it was already there, and moves nothing', async () => {
    at = { teamId: null, folderId: 'f-plans' };
    expect((await move({ folder: 'Plans', space: 'personal' })).structuredContent).toMatchObject({
      moved: false,
      where: 'Plans in Ada’s Space',
      note: 'It was already there.',
    });
    expect(posts()).toEqual([]);
  });

  it('lists two folders of one name, and asks where when told nowhere', async () => {
    const two = await move({ folder: 'Plans' });
    expect(two.isError).toBe(true);
    expect(two.content[0]!.text).toContain('f-plans');
    expect(two.content[0]!.text).toContain('t-plans');
    expect((await move({})).content[0]!.text).toContain('Say where it goes');
    expect((await move({ folder: 'Zebra' })).content[0]!.text).toContain('no folder "Zebra"');
    expect(posts()).toEqual([]);
  });
});

describe('move_item to another space', () => {
  it('moves nothing at first, and says who gains and loses access and what goes with it', async () => {
    plan = {
      gains: { count: 9, names: ['Bob', 'Cy'] },
      loses: { count: 1, names: [] },
      linked: true,
      posted: true,
      version: 'v7',
    };
    const result = await move({ folder: '2027' });
    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toMatchObject({
      moved: false,
      needsConfirmation: true,
      to: '2027 in Finance Team',
      gainsAccess: { count: 9, people: 'Bob, Cy and 7 more' },
      losesAccess: { count: 1, people: '1 person' },
      warnings: [expect.stringContaining('share link'), expect.stringContaining('Community post')],
      confirm: 'v7',
    });
    expect(posts()).toEqual([]);
  });

  it('moves it once confirmed, naming the space, and says where it is', async () => {
    const first = await move({ space: 'Finance Team' });
    expect(first.structuredContent).toMatchObject({ losesAccess: { people: 'Nobody' } });
    expect(first.structuredContent).not.toHaveProperty('warnings');
    const done = await move({ space: 'Finance Team', confirm: first.structuredContent!.confirm });
    expect(done.structuredContent).toMatchObject({ moved: true, where: 'Finance Team' });
    expect(posts()[0]!.body).toEqual({ folderId: null, teamId: 't_fin' });
    const home = await move({ space: 'personal', confirm: 'v1' });
    expect(home.structuredContent).toMatchObject({ moved: true, where: 'Ada’s Space' });
  });

  it('asks again when what it would do has changed, and never takes a made-up confirm', async () => {
    for (const confirm of ['true', 'v0']) {
      const again = await move({ space: 'Ops', confirm });
      expect(again.structuredContent).toMatchObject({ moved: false, confirm: 'v1' });
      expect(again.structuredContent!.note).toContain('has changed since');
    }
    expect(posts()).toEqual([]);
  });

  it('says so when it can’t tell who gains or loses access', async () => {
    plan = { ...plan, gains: null, loses: null };
    const { structuredContent } = await move({ space: 'Ops' });
    expect(structuredContent).not.toHaveProperty('gainsAccess');
    expect((structuredContent!.warnings as string[])[0]).toContain('Couldn’t check who');
  });
});

describe('what the api refuses', () => {
  it('names the folder the person can’t add to', async () => {
    refusals.GET = { status: 403, error: 'not_team_member' };
    const result = await move({ folder: '2027' });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('You can’t add to “2027” in Finance Team');
    expect(result.content[0]!.text).toContain('Nothing has moved.');
  });

  it.each([
    [403, 'read_only_token', 'read-only'],
    [404, 'folder_not_found', 'is gone'],
    [409, 'archived', 'archived'],
    [409, 'trashed', 'restore_item'],
    [403, 'forbidden', 'shared with by link'],
    [404, 'not_found', 'No such item'],
    [429, 'rate_limited', 'Too many calls'],
    [400, 'odd', 'The api refused it (odd)'],
  ])('says %i %s in words', async (status, error, words) => {
    refusals.POST = { status, error };
    const result = await move({ folder: 'Acme' });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain(words);
  });

  it('says the top when the folder went as it moved', async () => {
    const real = env.APIS!.LIVEPLANNER!;
    env.APIS!.LIVEPLANNER = {
      fetch: async (input: Request) =>
        input.method === 'POST'
          ? Response.json({ project: { folderId: null } })
          : real.fetch(input),
    } as unknown as Fetcher;
    expect((await move({ folder: 'Acme' })).structuredContent).toMatchObject({
      where: 'Ada’s Space',
      folder: null,
    });
  });

  it('leaves a failure to the server’s own words', async () => {
    refusals.POST = { status: 503, error: 'index_unavailable' };
    expect((await move({ folder: 'Acme' })).content[0]!.text).toContain('Try again');
  });

  it('refuses a ref that is none, and an app this connection may not reach', async () => {
    expect((await tool('move_item', { ref: 'x1', folder: 'Acme' })).content[0]!.text).toContain(
      'ref must be',
    );
    // What a token may reach is kept a minute per isolate, so this is another person's.
    await keepGrant(env.OAUTH_KV, 'lwt_narrow', ['livediagram']);
    const { result } = await call('move_item', { ref: 'plan:x1', folder: 'Acme' }, 'lwt_narrow');
    expect(result.content[0]!.text).toContain('liveplanner was left unticked');
    expect(calls).toEqual([]);
  });

  it('runs neither with no api to ask', async () => {
    const ctx = {
      allowed: APPS,
      catalogue: async () => null!,
      call: async () => ({ content: [] }),
    };
    for (const [name, args] of [
      ['list_folders', {}],
      ['move_item', { ref: 'plan:x1', folder: 'Acme' }],
    ] as const)
      expect(await runCore(ctx, name, args)).toMatchObject({ isError: true });
  });
});
