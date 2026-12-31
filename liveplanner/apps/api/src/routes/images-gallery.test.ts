import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMediaOwnersForTests, MEDIA_APP } from '../media';
import type { Env } from '../types';
import type { RouteContext } from './context';
import { makeTestRouteContext } from './test-route-context';

// liveplanner's Image Gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries", "Usage"; docs/specs/015-
// api/api.md "Images"; Work Tracker 1612): the Explorer reads it from this api, never another app's. The list, its
// usage and the delete, the person's own and a team's, by role, over a stand-in media service and index.

vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async () => null,
  accountCredentials: () => null,
}));

import { handleImages } from './images';

type TeamClaim = NonNullable<RouteContext['teams']>[number];
const ADMIN: TeamClaim[] = [{ id: 't1', name: 'Design', role: 'admin' }];
const MEMBER: TeamClaim[] = [{ id: 't1', name: 'Design', role: 'member' }];
const OUTSIDER: TeamClaim[] = [{ id: 't2', name: 'Ops', role: 'admin' }];

const MEDIA_URL = 'https://media.test/api/media';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

type Stored = { id: string; owner: string; bytes: Uint8Array };
let stored: Map<string, Stored>;
// Which items, in which apps, place each picture, as the service answers `GET /usage`.
let refs: Record<string, { app: string; document: string }[]>;
// The index's items, as `POST /items/lookup` answers them, and how many lookups reached it.
let items: { id: string; app: string; title: string; ownerId: string; trashedAt: number | null }[];
let lookups: string[][];
let mediaCalls: string[];
// The service failing on its side (its own 5xx).
let mediaDown: boolean;
let env: Env;

beforeEach(() => {
  stored = new Map();
  refs = {};
  items = [];
  lookups = [];
  mediaCalls = [];
  mediaDown = false;
  clearMediaOwnersForTests();
  env = {
    MEDIA_URL,
    MEDIA_KEY: 'media-key',
    INDEX_ORIGIN: 'https://index.test',
    INDEX_KEY: 'index-key',
  } as unknown as Env;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (req.url.startsWith(MEDIA_URL)) return media(req, url);
    if (url.pathname.endsWith('/items/lookup')) {
      const { ids } = await req.json<{ ids: string[] }>();
      lookups.push(ids);
      return Response.json({ items: items.filter((i) => ids.includes(i.id)) });
    }
    throw new Error(`unexpected fetch ${req.url}`);
  });
});
afterEach(() => vi.unstubAllGlobals());

async function media(req: Request, url: URL): Promise<Response> {
  const path = url.pathname.slice(new URL(MEDIA_URL).pathname.length);
  mediaCalls.push(`${req.method} ${path}`);
  if (mediaDown) return Response.json({ error: 'internal' }, { status: 500 });
  const owner = url.searchParams.get('owner');
  const summary = (s: Stored) => ({
    id: s.id,
    contentType: 'image/png',
    byteSize: s.bytes.byteLength,
    width: 4,
    height: 3,
    createdAt: 1,
    app: MEDIA_APP,
  });
  if (req.method === 'POST' && path === '/app/images') {
    const s = {
      id: `img-${stored.size + 1}`,
      owner: owner!,
      bytes: new Uint8Array(await req.arrayBuffer()),
    };
    stored.set(s.id, s);
    return Response.json({ image: summary(s), deduped: false });
  }
  if (req.method === 'GET' && path === '/app/images') {
    return Response.json({
      images: [...stored.values()].filter((s) => s.owner === owner).map(summary),
    });
  }
  if (req.method === 'GET' && path === '/app/usage') {
    const mine = Object.fromEntries(
      Object.entries(refs).filter(([id]) => stored.get(id)?.owner === owner),
    );
    return Response.json({ usage: mine });
  }
  const bytes = /^\/app\/images\/([^/]+)\/bytes$/.exec(path);
  if (bytes) {
    const s = stored.get(bytes[1]!);
    if (!s) return Response.json({ error: 'not_found' }, { status: 404 });
    return new Response(s.bytes, {
      headers: { 'Content-Type': 'image/png', 'X-Media-Owner': s.owner },
    });
  }
  const one = /^\/app\/images\/([^/]+)$/.exec(path);
  if (one) {
    const s = stored.get(one[1]!);
    if (req.method === 'DELETE') {
      if (!s || s.owner !== owner) return Response.json({ error: 'not_found' }, { status: 404 });
      stored.delete(s.id);
      return Response.json({ ok: true });
    }
    if (!s) return Response.json({ error: 'not_found' }, { status: 404 });
    return Response.json({ image: summary(s), owner: s.owner });
  }
  throw new Error(`unexpected media call ${req.method} ${path}`);
}

const call = (
  method: string,
  path: string,
  {
    owner = 'user_ada',
    teams = [],
    extra = {},
    body = null,
  }: { owner?: string; teams?: TeamClaim[]; extra?: object; body?: BodyInit | null } = {},
) => {
  const ctx = makeTestRouteContext(method, path, {
    owner,
    accountUserId: owner,
    env,
    teams,
    ...extra,
  });
  return handleImages({
    ...ctx,
    bearer: 'access-token',
    ...(body
      ? {
          request: new Request(`https://api.test${path}`, {
            method,
            headers: {
              'Content-Type': 'image/png',
              'Content-Length': String(PNG.byteLength),
              'X-Image-Width': '4',
              'X-Image-Height': '3',
            },
            body,
          }),
        }
      : {}),
  });
};

const upload = (path: string, owner: string, teams: TeamClaim[] = []) =>
  call('POST', path, { owner, teams, body: PNG });
const uploadedId = async (path: string, owner: string, teams: TeamClaim[] = []) => {
  const res = await upload(path, owner, teams);
  expect(res.status).toBe(200);
  return (await res.json<{ image: { id: string } }>()).image.id;
};
const listIds = async (res: Response) =>
  (await res.json<{ images: { id: string }[] }>()).images.map((i) => i.id);

describe("the person's own gallery", () => {
  it('lists their pictures only, without the app, never cached', async () => {
    const mine = await uploadedId('/api/images', 'user_ada');
    await uploadedId('/api/images', 'user_bob');
    const res = await call('GET', '/api/images');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await res.clone().json<{ images: Record<string, unknown>[] }>();
    expect(body.images[0]).not.toHaveProperty('app');
    expect(body).not.toHaveProperty('space');
    expect(await listIds(res)).toEqual([mine]);
  });

  it('answers an upload to it with the name their own space has', async () => {
    const own: TeamClaim = { id: 'my_user_ada', name: 'Ada’s Space', role: 'admin', own: true };
    const uploadedBy = async (path: string, teams: TeamClaim[]) =>
      (await upload(path, 'user_ada', teams)).json<{ own?: unknown; team?: unknown }>();
    const mine = await uploadedBy('/api/images', [own]);
    expect(mine.own).toEqual({ id: 'my_user_ada', name: 'Ada’s Space' });
    expect(mine.team).toBeUndefined();
    expect(await uploadedBy('/api/images', [])).not.toHaveProperty('own');
    expect(await uploadedBy('/api/images?team=t1', [own, ...ADMIN])).not.toHaveProperty('own');
  });

  it("names the plans that use each picture in one lookup, the caller's own items alone", async () => {
    const a = await uploadedId('/api/images', 'user_ada');
    const b = await uploadedId('/api/images', 'user_ada');
    refs = {
      [a]: [
        { app: 'liveplanner.app', document: 'plan-1' },
        { app: 'liveplanner.app', document: 'plan-2' },
        { app: 'livedocuments.app', document: 'doc-1' },
      ],
      [b]: [{ app: 'liveplanner.app', document: 'plan-3' }],
    };
    items = [
      { id: 'plan-1', app: 'liveplanner', title: 'Roadmap', ownerId: 'user_ada', trashedAt: null },
      { id: 'doc-1', app: 'livedocuments', title: 'Brief', ownerId: 'user_ada', trashedAt: 5 },
      {
        id: 'plan-2',
        app: 'liveplanner',
        title: "Bob's plan",
        ownerId: 'user_bob',
        trashedAt: null,
      },
      { id: 'plan-3', app: 'liveplanner', title: 'Hiring', ownerId: 'user_ada', trashedAt: null },
    ];
    const res = await call('GET', '/api/images/usage');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({
      usage: {
        [a]: [
          { id: 'doc-1', name: 'Brief', app: 'livedocuments', trashed: true },
          { id: 'plan-1', name: 'Roadmap', app: 'liveplanner' },
        ],
        [b]: [{ id: 'plan-3', name: 'Hiring', app: 'liveplanner' }],
      },
      unchecked: [],
      library: [],
    });
    // Every plan named in one request to the index, never a read per plan.
    expect(lookups).toEqual([['plan-1', 'plan-2', 'doc-1', 'plan-3']]);
  });

  it('answers unknown, never "Not used", without the index', async () => {
    const a = await uploadedId('/api/images', 'user_ada');
    refs = { [a]: [{ app: 'liveplanner.app', document: 'plan-1' }] };
    env.INDEX_ORIGIN = '';
    const res = await call('GET', '/api/images/usage');
    expect(await res.json()).toMatchObject({ unknown: true });
  });

  it("deletes their own picture, and someone else's is not theirs to delete", async () => {
    const a = await uploadedId('/api/images', 'user_ada');
    expect((await call('DELETE', `/api/images/${a}`, { owner: 'user_bob' })).status).toBe(404);
    expect((await call('DELETE', `/api/images/${a}`)).status).toBe(200);
    expect(await listIds(await call('GET', '/api/images'))).toEqual([]);
    expect((await call('DELETE', `/api/images/${'x'.repeat(300)}`)).status).toBe(404);
  });

  it('refuses an API token and a workbench session on the list, the usage and the delete', async () => {
    for (const extra of [
      { token: { id: 'tok' } },
      { workbench: { scope: 'workspace', projectId: null, folderId: null } },
    ]) {
      for (const [method, path] of [
        ['GET', '/api/images'],
        ['GET', '/api/images/usage'],
        ['DELETE', '/api/images/img-1'],
      ] as const) {
        expect((await call(method, path, { extra })).status, `${method} ${path}`).toBe(403);
      }
    }
    expect(mediaCalls).toEqual([]);
  });

  it("lists a guest's own gallery, and no team's", async () => {
    const id = await uploadedId('/api/images', 'guest_1');
    const ctx = makeTestRouteContext('GET', '/api/images', { owner: 'guest_1', env, teams: null });
    expect(await listIds(await handleImages(ctx))).toEqual([id]);
    // A guest is in no team: a team's gallery is missing to them.
    const team = makeTestRouteContext('GET', '/api/images?team=t1', {
      owner: 'guest_1',
      env,
      teams: null,
    });
    expect((await handleImages(team)).status).toBe(404);
  });

  it("answers 503 when the service fails on its side, and doesn't log the failure as the caller's", async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mediaDown = true;
    expect((await call('GET', '/api/images')).status).toBe(503);
    expect((await call('DELETE', '/api/images/img-1')).status).toBe(503);
    spy.mockRestore();
  });

  it('answers 503 for each without the media service', async () => {
    env.MEDIA_KEY = '';
    for (const [method, path] of [
      ['GET', '/api/images/usage'],
      ['DELETE', '/api/images/img-1'],
    ] as const) {
      expect((await call(method, path)).status).toBe(503);
    }
  });
});

describe("a team's gallery, by role", () => {
  it('a member uploads to it and every member lists, reads and sees its usage; an outsider gets 404', async () => {
    const res = await upload('/api/images?team=t1', 'user_bob', MEMBER);
    expect(res.status).toBe(200);
    const body = await res.json<{ image: { id: string }; team?: { id: string; name: string } }>();
    expect(body.team).toEqual({ id: 't1', name: 'Design' });
    const id = body.image.id;
    expect(stored.get(id)?.owner).toBe('team:t1');

    for (const [owner, teams, admin] of [
      ['user_ada', ADMIN, true],
      ['user_bob', MEMBER, false],
    ] as const) {
      const list = await call('GET', '/api/images?team=t1', { owner, teams });
      expect(list.status).toBe(200);
      const listed = await list.json<{ images: { id: string }[]; space: unknown }>();
      expect(listed.images.map((i) => i.id)).toEqual([id]);
      // The Explorer offers Delete to admins alone.
      expect(listed.space).toEqual({ id: 't1', name: 'Design', admin });
      expect((await call('GET', `/api/images/${id}`, { owner, teams })).status).toBe(200);
      expect((await call('GET', '/api/images/usage?team=t1', { owner, teams })).status).toBe(200);
    }

    const outsider = { owner: 'user_cy', teams: OUTSIDER };
    expect((await call('GET', '/api/images?team=t1', outsider)).status).toBe(404);
    expect((await call('GET', `/api/images/${id}`, outsider)).status).toBe(404);
    expect((await call('GET', '/api/images/usage?team=t1', outsider)).status).toBe(404);
    expect((await upload('/api/images?team=t1', 'user_cy', OUTSIDER)).status).toBe(404);
    // Not the uploader's own: their own gallery stays empty.
    expect(
      await listIds(await call('GET', '/api/images', { owner: 'user_bob', teams: MEMBER })),
    ).toEqual([]);
  });

  it("keeps every item the index shows in a team picture's usage", async () => {
    const id = await uploadedId('/api/images?team=t1', 'user_bob', MEMBER);
    refs = { [id]: [{ app: 'liveplanner.app', document: 'plan-9' }] };
    items = [
      { id: 'plan-9', app: 'liveplanner', title: 'Launch', ownerId: 'user_cy', trashedAt: null },
    ];
    const res = await call('GET', '/api/images/usage?team=t1', {
      owner: 'user_bob',
      teams: MEMBER,
    });
    expect(await res.json()).toMatchObject({ usage: { [id]: [{ id: 'plan-9', name: 'Launch' }] } });
  });

  it('only an admin deletes a team picture', async () => {
    const id = await uploadedId('/api/images?team=t1', 'user_bob', MEMBER);
    const del = (owner: string, teams: TeamClaim[]) =>
      call('DELETE', `/api/images/${id}?team=t1`, { owner, teams });
    expect((await del('user_cy', OUTSIDER)).status).toBe(404);
    const member = await del('user_bob', MEMBER);
    expect(member.status).toBe(403);
    expect(await member.json()).toEqual({ error: 'admin_only' });
    // Without ?team= it is nobody's own picture to delete.
    expect(
      (await call('DELETE', `/api/images/${id}`, { owner: 'user_bob', teams: MEMBER })).status,
    ).toBe(404);
    expect(stored.has(id)).toBe(true);
    expect((await del('user_ada', ADMIN)).status).toBe(200);
    expect(stored.has(id)).toBe(false);
  });

  it("never takes a plan and a team at once: a plan picture stays its uploader's", async () => {
    expect((await upload('/api/images?team=t1&p=plan-1', 'user_bob', MEMBER)).status).toBe(400);
    expect(stored.size).toBe(0);
  });
});
