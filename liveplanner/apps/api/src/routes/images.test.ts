import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GrantClaims } from '@liveworkspace/index-client';
import { MAX_IMAGE_BYTES, ORIGINAL_NAME_MAX, mediaGuestOwner } from '@liveworkspace/media';
import { MAX_BODY_BYTES } from '../limits';
import { clearMediaOwnersForTests, MEDIA_APP } from '../media';
import { setGrantVerifierForTests } from '../index-service';
import { IMAGE_GRANT_CHECK_MAX } from '@liveplanner/api-schema';
import { IMAGE_ID_MAX } from '../plan-room/image-grants';
import type { Env } from '../types';
import type { WorkbenchContext } from './context';
import type { UploadTicket } from '../plan-room/image-upload-tickets';
import { ticketHash } from './image-upload-url';
import { makeTestRouteContext } from './test-route-context';

// The pictures of Image fields (docs/specs/026-plan/item-types.md "Image fields"), through the real worker: an upload
// for a plan by someone who may write its cards, recorded as a grant in the plan's room, and the byte read, to the
// uploader or to anyone who may read a plan that serves the picture. The media service, the index and the plan's
// room are stood in for (the room's own answer is plan-room/image-grants.test.ts's).

// `Bearer guest:<id>` stands in for a verified guest token; no Authorization is nobody (a link visitor).
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async (_env: unknown, request: Request) => {
    const bearer = request.headers.get('Authorization') ?? '';
    return bearer.startsWith('Bearer guest:')
      ? { kind: 'guest', guestId: bearer.slice('Bearer guest:'.length) }
      : null;
  },
  accountCredentials: () => null,
}));

import worker from '../index';
import { handleImages, originalNameOf } from './images';

const PLAN = 'plan-1';
const MEDIA_URL = 'https://media.test/api/media';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

// The index's grants, signed by a stand-in (`G.<claims>`): `person` holds `level` on `item`, on one tab or all.
const grantOf = (person: string, level: string, item = PLAN, tab: string | null = null) =>
  `G.${btoa(JSON.stringify({ item, sub: person, level, tab, team: null, exp: 9e9 }))}`;

// The media service, as far as these calls need it: a gallery per owner, deduped by bytes.
type Stored = { id: string; owner: string; bytes: Uint8Array; contentType: string };
let stored: Map<string, Stored>;
let serviceCalls: { method: string; path: string; headers: Headers }[];
let refuseUpload: { status: number; body: Record<string, unknown> } | null;
// The service failing a read (Work Tracker 2010): its picture record (`record`) or bytes (`bytes`) answered with that
// status, or not reached at all.
let mediaDown: { record?: number | 'unreached'; bytes?: number | 'unreached' };
// The grant requests that reached the index (a caller who sent none), and how it answers them.
let indexGrantAsks: string[];
let indexGrantAnswer: { status: number; body: Record<string, unknown> };

// The plan's room: what it was told and what it answers, its Community post's link included (none by default).
let granted: string[];
// The pictures a scoped tab's cards (or Form tab) show.
let shownOnTab: string[];
let serves: boolean;
let post: { code: string; open: boolean } | null;
// The plan rooms' upload tickets (an agent's upload URL), by plan and hash, each taken once; `ticketsFull` refuses a mint.
let tickets: Map<string, UploadTicket>;
let ticketsFull: boolean;
const room = {
  mintUploadTicket: vi.fn(async (plan: string, hash: string, ticket: UploadTicket) => {
    if (ticketsFull) return 'full' as const;
    tickets.set(`${plan}:${hash}`, ticket);
    return 'minted' as const;
  }),
  takeUploadTicket: vi.fn(async (plan: string, hash: string) => {
    const ticket = tickets.get(`${plan}:${hash}`) ?? null;
    tickets.delete(`${plan}:${hash}`);
    return ticket;
  }),
  grantImage: vi.fn(async (_plan: string, id: string) => void granted.push(id)),
  servesImage: vi.fn(async () => serves),
  grantedImages: vi.fn(async (_plan: string, ids: readonly string[]) =>
    ids.filter((id) => granted.includes(id)),
  ),
  imagesShownOnTab: vi.fn(async (_plan: string, ids: readonly string[], _tab: string) =>
    ids.filter((id) => shownOnTab.includes(id)),
  ),
  community: vi.fn(async () => post),
};

let env: Env;

beforeEach(() => {
  stored = new Map();
  serviceCalls = [];
  refuseUpload = null;
  mediaDown = {};
  indexGrantAsks = [];
  indexGrantAnswer = { status: 404, body: { error: 'not_found' } };
  granted = [];
  shownOnTab = [];
  serves = true;
  post = null;
  tickets = new Map();
  ticketsFull = false;
  room.takeUploadTicket.mockClear();
  room.grantImage.mockClear();
  room.servesImage.mockClear();
  room.grantedImages.mockClear();
  room.imagesShownOnTab.mockClear();
  clearMediaOwnersForTests();
  setGrantVerifierForTests(async (token: string) =>
    token.startsWith('G.') ? (JSON.parse(atob(token.slice(2))) as GrantClaims) : null,
  );
  env = {
    MEDIA_URL,
    MEDIA_KEY: 'media-key',
    INDEX_ORIGIN: 'https://index.test',
    PLAN_ROOM: { idFromName: (name: string) => name, get: () => room },
  } as unknown as Env;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (req.url.startsWith(MEDIA_URL)) return media(req, url);
    if (/\/grant$/.test(url.pathname)) {
      indexGrantAsks.push(url.pathname);
      return Response.json(indexGrantAnswer.body, { status: indexGrantAnswer.status });
    }
    throw new Error(`unexpected fetch ${req.url}`);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  setGrantVerifierForTests(null);
});

async function media(req: Request, url: URL): Promise<Response> {
  const path = url.pathname.slice(new URL(MEDIA_URL).pathname.length);
  serviceCalls.push({ method: req.method, path, headers: req.headers });
  const image = (s: Stored) => ({
    id: s.id,
    contentType: s.contentType,
    byteSize: s.bytes.byteLength,
    width: 4,
    height: 3,
    createdAt: 1,
    app: MEDIA_APP,
  });
  if (req.method === 'POST' && path === '/app/images') {
    if (refuseUpload) return Response.json(refuseUpload.body, { status: refuseUpload.status });
    const owner = url.searchParams.get('owner')!;
    const bytes = new Uint8Array(await req.arrayBuffer());
    const same = [...stored.values()].find(
      (s) => s.owner === owner && s.bytes.join() === bytes.join(),
    );
    if (same) return Response.json({ image: image(same), deduped: true });
    const s = {
      id: `img-${stored.size + 1}`,
      owner,
      bytes,
      contentType: req.headers.get('Content-Type')!,
    };
    stored.set(s.id, s);
    return Response.json({ image: image(s), deduped: false });
  }
  const bytesOf = /^\/app\/images\/([^/]+)\/bytes$/.exec(path);
  const down =
    req.method === 'GET'
      ? bytesOf
        ? mediaDown.bytes
        : /^\/app\/images\/[^/]+$/.test(path)
          ? mediaDown.record
          : undefined
      : undefined;
  if (down === 'unreached') throw new TypeError('fetch failed');
  if (down !== undefined) return Response.json({ error: 'storage_unavailable' }, { status: down });
  if (bytesOf) {
    const s = stored.get(decodeURIComponent(bytesOf[1]!));
    if (!s) return Response.json({ error: 'not_found' }, { status: 404 });
    return new Response(s.bytes, {
      headers: { 'Content-Type': s.contentType, 'X-Media-Owner': s.owner },
    });
  }
  if (req.method === 'GET' && path === '/app/images') {
    const owner = url.searchParams.get('owner');
    return Response.json({
      images: [...stored.values()].filter((s) => s.owner === owner).map(image),
    });
  }
  const one = /^\/app\/images\/([^/]+)$/.exec(path);
  if (one) {
    const s = stored.get(decodeURIComponent(one[1]!));
    if (!s) return Response.json({ error: 'not_found' }, { status: 404 });
    return Response.json({ image: image(s), owner: s.owner });
  }
  throw new Error(`unexpected media call ${req.method} ${path}`);
}

type Who = { person?: string | null; grant?: string | null; headers?: Record<string, string> };

const identity = ({ person = 'alice', grant = null }: Who) => ({
  ...(person ? { Authorization: `Bearer guest:${person}` } : {}),
  ...(grant ? { 'X-Index-Grant': grant } : {}),
});

const upload = (who: Who = {}, bytes: Uint8Array = PNG, path = `/api/images?p=${PLAN}`) =>
  worker.fetch(
    new Request(`https://api.test${path}`, {
      method: 'POST',
      headers: {
        ...identity(who),
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'X-Image-Width': '4',
        'X-Image-Height': '3',
        ...who.headers,
      },
      body: bytes,
    }),
    env,
  );

const read = (id: string, who: Who = {}, query = `?p=${PLAN}`) =>
  worker.fetch(
    new Request(`https://api.test/api/images/${id}${query}`, {
      headers: { ...identity(who), ...who.headers },
    }),
    env,
  );

// Alice uploads for the plan she edits; answers the picture's id.
async function uploaded(person = 'alice'): Promise<string> {
  const res = await upload({ person, grant: grantOf(person, 'edit') });
  expect(res.status).toBe(200);
  return (await res.json<{ image: { id: string } }>()).image.id;
}

describe('without the media service', () => {
  it('answers 503 images_unavailable to an upload and a read', async () => {
    env = { ...env, MEDIA_KEY: undefined };
    for (const res of [await upload({ grant: grantOf('alice', 'edit') }), await read('img-1')]) {
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'images_unavailable' });
    }
  });
});

describe('POST /api/images?p=', () => {
  it("uploads into the uploader's gallery, grants the plan, and answers { image, deduped }", async () => {
    const res = await upload({ grant: grantOf('alice', 'edit') });
    expect(res.status).toBe(200);
    const body = await res.json<{ image: Record<string, unknown>; deduped: boolean }>();
    expect(body.deduped).toBe(false);
    expect(body.image).toMatchObject({ id: 'img-1', contentType: 'image/png', width: 4 });
    expect(body.image).not.toHaveProperty('app');
    expect(granted).toEqual(['img-1']);
    // The plan claims it at the service, so the media sweep keeps it until the plan reports it gone.
    expect(serviceCalls.at(-1)!.headers.get('X-Media-Document')).toBe(PLAN);
    // A guest is named at the service by a hash of this app and their id, never the id itself.
    expect(stored.get('img-1')!.owner).toBe(await mediaGuestOwner(MEDIA_APP, 'alice'));
  });

  it('grants the same bytes again when they come back deduped', async () => {
    await uploaded();
    const again = await (
      await upload({ grant: grantOf('alice', 'edit') })
    ).json<{
      deduped: boolean;
    }>();
    expect(again.deduped).toBe(true);
    expect(granted).toEqual(['img-1', 'img-1']);
  });

  describe('who may upload (docs/specs/013-workspace/share-roles.md)', () => {
    it('an Editor and a Participant, a Participant on one tab too', async () => {
      for (const grant of [
        grantOf('bob', 'edit'),
        grantOf('bob', 'participate'),
        grantOf('bob', 'participate', PLAN, 'tab-1'),
      ]) {
        expect((await upload({ person: 'bob', grant })).status).toBe(200);
      }
    });

    it('not a Viewer (403), and nothing reaches the service or the plan', async () => {
      const res = await upload({ person: 'vic', grant: grantOf('vic', 'view') });
      expect(res.status).toBe(403);
      expect(serviceCalls).toEqual([]);
      expect(granted).toEqual([]);
    });

    it('not someone without access (404): the index gives them no grant', async () => {
      const res = await upload({ person: 'eve' });
      expect(res.status).toBe(404);
      expect(indexGrantAsks).toEqual([`/api/index/items/${PLAN}/grant`]);
      expect(serviceCalls).toEqual([]);
    });

    it('not with a grant on another plan (404)', async () => {
      const res = await upload({ grant: grantOf('alice', 'edit', 'other-plan') });
      expect(res.status).toBe(404);
    });

    it("passes on the index's password refusal on a protected link", async () => {
      indexGrantAnswer = { status: 401, body: { error: 'password_required' } };
      const res = await upload({ headers: { 'X-Share-Code': 'code-1' } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'password_required' });
    });

    it('400 with no identity', async () => {
      const res = await upload({ person: null, grant: grantOf('alice', 'edit') });
      expect(res.status).toBe(400);
    });
  });

  it("without p (an offline plan), only into the uploader's gallery; 404 for an overlong p", async () => {
    const grant = grantOf('alice', 'edit');
    const res = await upload({}, PNG, '/api/images');
    expect(res.status).toBe(200);
    expect(granted).toEqual([]);
    // No plan the server holds claims it: the service's sweep never takes an unclaimed liveplanner picture.
    expect(serviceCalls.at(-1)!.headers.has('X-Media-Document')).toBe(false);
    expect(indexGrantAsks).toEqual([]);
    const long = 'p'.repeat(201);
    expect((await upload({ grant }, PNG, `/api/images?p=${long}`)).status).toBe(404);
  });

  it('415 for a type the service does not take, naming the ones it does', async () => {
    const res = await upload({
      grant: grantOf('alice', 'edit'),
      headers: { 'Content-Type': 'image/svg+xml' },
    });
    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({ error: 'unsupported_type' });
  });

  it('refuses a request naming no type (415) or no readable length (400)', async () => {
    const call = (headers: Record<string, string>) => {
      const ctx = makeTestRouteContext('POST', `/api/images?p=${PLAN}`, { owner: 'alice', env });
      return handleImages({
        ...ctx,
        request: new Request(ctx.url, {
          method: 'POST',
          headers: { 'X-Index-Grant': grantOf('alice', 'edit'), ...headers },
        }),
      });
    };
    expect((await call({})).status).toBe(415);
    expect((await call({ 'Content-Type': 'image/png' })).status).toBe(400);
    expect((await call({ 'Content-Type': 'image/png', 'Content-Length': 'many' })).status).toBe(
      400,
    );
    expect(serviceCalls).toEqual([]);
  });

  it('400 for a missing or empty Content-Length', async () => {
    const res = await upload({ grant: grantOf('alice', 'edit') }, new Uint8Array());
    expect(res.status).toBe(400);
  });

  it("takes a picture past the api's own body cap, and refuses one past the image cap", async () => {
    const big = new Uint8Array(MAX_BODY_BYTES + 1);
    expect((await upload({ grant: grantOf('alice', 'edit') }, big)).status).toBe(200);
    const tooBig = await upload(
      {
        grant: grantOf('alice', 'edit'),
        headers: { 'Content-Length': String(MAX_IMAGE_BYTES + 1) },
      },
      PNG,
    );
    expect(tooBig.status).toBe(413);
  });

  it('413 file_too_large when the declared length is past the cap, or the body is', async () => {
    const call = (declared: number, body: Uint8Array) => {
      const ctx = makeTestRouteContext('POST', `/api/images?p=${PLAN}`, {
        owner: 'alice',
        env,
        grant: null,
      });
      return handleImages({
        ...ctx,
        request: new Request(ctx.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(declared),
            'X-Index-Grant': grantOf('alice', 'edit'),
          },
          body,
        }),
      });
    };
    for (const res of [
      await call(MAX_IMAGE_BYTES + 1, PNG),
      await call(10, new Uint8Array(MAX_IMAGE_BYTES + 1)),
    ]) {
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({ error: 'file_too_large', limitBytes: MAX_IMAGE_BYTES });
    }
  });

  it("sends the hash shortcut for the owner's own editor only, never an API token's or a workbench's", async () => {
    const sha = 'a'.repeat(64);
    await upload({ grant: grantOf('alice', 'edit'), headers: { 'X-Image-Sha256': sha } });
    expect(serviceCalls[0]!.headers.get('X-Image-Sha256')).toBe(sha);
    serviceCalls = [];
    const ctx = makeTestRouteContext('POST', `/api/images?p=${PLAN}`, {
      owner: 'user_ada',
      env,
      token: { id: 'tok' },
    });
    await handleImages({
      ...ctx,
      request: new Request(ctx.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'image/png',
          'Content-Length': String(PNG.byteLength),
          'X-Image-Sha256': sha,
          'X-Index-Grant': grantOf('user_ada', 'edit'),
        },
        body: PNG,
      }),
    });
    expect(serviceCalls[0]!.headers.get('X-Image-Sha256')).toBeNull();
  });

  it("names an API token's tool to the service (Made by AI), never the editor's", async () => {
    await upload({ grant: grantOf('alice', 'edit'), headers: { 'X-Image-Source': 'mcp' } });
    expect(serviceCalls[0]!.headers.get('X-Image-Source')).toBeNull();
    serviceCalls = [];
    for (const [sent, named] of [
      ['mcp', 'mcp'],
      ['cli', 'cli'],
      ['robot', null],
    ] as const) {
      const ctx = makeTestRouteContext('POST', `/api/images?p=${PLAN}`, {
        owner: 'user_ada',
        env,
        token: { id: 'tok' },
      });
      await handleImages({
        ...ctx,
        request: new Request(ctx.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(PNG.byteLength),
            'X-Image-Source': sent,
            'X-Index-Grant': grantOf('user_ada', 'edit'),
          },
          body: PNG,
        }),
      });
      expect(serviceCalls.at(-1)!.headers.get('X-Image-Source')).toBe(named);
    }
  });

  it("passes on the service's refusal (a full gallery), and its own failure as 503", async () => {
    refuseUpload = { status: 409, body: { error: 'gallery_full', limit: 1000 } };
    const full = await upload({ grant: grantOf('alice', 'edit') });
    expect(full.status).toBe(409);
    expect(await full.json()).toEqual({ error: 'gallery_full', limit: 1000 });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    refuseUpload = { status: 500, body: { error: 'internal' } };
    const down = await upload({ grant: grantOf('alice', 'edit') });
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ error: 'images_unavailable' });
    expect(granted).toEqual([]);
  });

  it('answers 404 to any other method or path', async () => {
    const other = (method: string, path: string) =>
      worker.fetch(new Request(`https://api.test${path}`, { method, headers: identity({}) }), env);
    expect((await other('PUT', '/api/images')).status).toBe(404);
    expect((await other('DELETE', '/api/images/img-1')).status).toBe(404);
    expect((await other('GET', '/api/images/')).status).toBe(404);
    expect((await other('GET', '/api/images/a/b')).status).toBe(404);
  });
});

// An agent's upload URL (docs/specs/015-api/mcp-server.md §4.5b "A file on disk", Work Tracker 1718): minted with every
// check the upload makes, then one PUT of the bytes, with no token, bound to the minter and the plan.
describe('POST /api/images/upload-url and PUT /api/images/upload/{ticket}', () => {
  // A PNG whose header gives its size (4 by 3): the PUT reads the type and size from the bytes alone.
  const SIZED_PNG = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 4,
    0, 0, 0, 3, 8, 6, 0, 0, 0, 0, 0, 0, 0,
  ]);
  type Minted = { path: string; method: string; expiresAt: string; maxBytes: number };
  const mint = (who: Who = {}, path = `/api/images/upload-url?p=${PLAN}`, body: unknown = {}) =>
    worker.fetch(
      new Request(`https://api.test${path}`, {
        method: 'POST',
        headers: { ...identity(who), 'Content-Type': 'application/json', ...who.headers },
        body: JSON.stringify(body),
      }),
      env,
    );
  const put = (path: string, bytes: Uint8Array = SIZED_PNG, headers: Record<string, string> = {}) =>
    worker.fetch(
      new Request(`https://api.test${path}`, { method: 'PUT', headers, body: bytes }),
      env,
    );
  const minted = async (person = 'alice', body: unknown = { name: 'Main.png' }) => {
    const res = await mint({ person, grant: grantOf(person, 'edit') }, undefined, body);
    expect(res.status).toBe(200);
    return res.json<Minted>();
  };

  it('mints a short-lived URL for the plan, keeping only its hash, the minter and their limit', async () => {
    const before = Date.now();
    const answer = await minted();
    expect(answer).toMatchObject({ method: 'PUT', maxBytes: MAX_IMAGE_BYTES });
    const match = /^\/api\/images\/upload\/([A-Za-z0-9_-]{43})\?p=plan-1$/.exec(answer.path);
    expect(match).not.toBeNull();
    const expires = Date.parse(answer.expiresAt) - before;
    expect(expires).toBeGreaterThan(9 * 60_000);
    expect(expires).toBeLessThanOrEqual(10 * 60_000 + 1_000);
    expect([...tickets.keys()]).toEqual([`${PLAN}:${await ticketHash(match![1]!)}`]);
    expect([...tickets.values()][0]).toMatchObject({
      owner: await mediaGuestOwner(MEDIA_APP, 'alice'),
      name: 'Main.png',
      source: null,
    });
    // Nothing reaches the service until the bytes come.
    expect(serviceCalls).toEqual([]);
  });

  it('takes the bytes once, with no token, into the minter’s gallery, and grants the plan', async () => {
    const { path } = await minted();
    const res = await put(path);
    expect(res.status).toBe(200);
    const body = await res.json<{ image: { id: string; width: number }; deduped: boolean }>();
    expect(body).toMatchObject({ image: { id: 'img-1', width: 4 }, deduped: false });
    expect(granted).toEqual(['img-1']);
    expect(stored.get('img-1')!.owner).toBe(await mediaGuestOwner(MEDIA_APP, 'alice'));
    const call = serviceCalls.at(-1)!;
    expect(call.headers.get('Content-Type')).toBe('image/png');
    expect(call.headers.get('X-Media-Document')).toBe(PLAN);
    expect(call.headers.get('X-Image-Original-Name')).toBe('Main.png');
    expect(call.headers.get('X-Image-Width')).toBe('4');
    // Single use: the same URL again is unknown, and nothing more is uploaded.
    const again = await put(path);
    expect(again.status).toBe(404);
    expect(await again.json()).toMatchObject({ error: 'upload_url_unknown' });
    expect(granted).toEqual(['img-1']);
  });

  it('is bound to its plan: another plan’s p finds no ticket, and the URL still works for its own', async () => {
    const { path } = await minted();
    expect((await put(path.replace('p=plan-1', 'p=plan-2'))).status).toBe(404);
    expect((await put(path)).status).toBe(200);
  });

  it('answers an unknown or malformed URL as unknown, asking the plan nothing for a malformed one', async () => {
    expect((await put(`/api/images/upload/${'a'.repeat(43)}?p=${PLAN}`)).status).toBe(404);
    room.takeUploadTicket.mockClear();
    for (const path of [
      `/api/images/upload/short?p=${PLAN}`,
      `/api/images/upload/${'a'.repeat(43)}`,
      `/api/images/upload/${'a'.repeat(43)}?p=${'x'.repeat(201)}`,
    ])
      expect((await put(path)).status).toBe(404);
    expect(room.takeUploadTicket).not.toHaveBeenCalled();
    expect(
      (await worker.fetch(new Request(`https://api.test/api/images/upload/x?p=${PLAN}`), env))
        .status,
    ).toBe(404);
  });

  it('holds the bytes to the minter’s limit, by the header and by the body', async () => {
    const small = (owner: string) => ({
      owner,
      allowance: JSON.stringify({ pro: false, maxBytes: 16, itemOwner: null, owner: null }),
      name: null,
      source: null,
    });
    const owner = await mediaGuestOwner(MEDIA_APP, 'alice');
    for (const headers of [{ 'Content-Length': String(SIZED_PNG.byteLength) }, {}] as Record<
      string,
      string
    >[]) {
      const ticket = 'b'.repeat(43);
      tickets.set(`${PLAN}:${await ticketHash(ticket)}`, small(owner));
      const res = await put(`/api/images/upload/${ticket}?p=${PLAN}`, SIZED_PNG, headers);
      expect(res.status).toBe(413);
      expect(await res.json()).toMatchObject({ error: 'file_too_large', limitBytes: 16 });
    }
    expect(serviceCalls).toEqual([]);
  });

  it('reads the type and size from the bytes: SVG, an empty body and a damaged header are refused', async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    for (const [bytes, status, error] of [
      [svg, 415, 'unsupported_type'],
      [PNG, 415, 'unreadable_image'],
      [new Uint8Array(0), 400, undefined],
    ] as const) {
      const { path } = await minted();
      const res = await put(path, bytes, { 'Content-Type': 'image/png' });
      expect(res.status).toBe(status);
      if (error) expect(await res.json()).toMatchObject({ error });
    }
    expect(serviceCalls).toEqual([]);
    expect(granted).toEqual([]);
  });

  it('passes on a refusal from the service, granting nothing', async () => {
    const { path } = await minted();
    refuseUpload = { status: 409, body: { error: 'gallery_full' } };
    const res = await put(path);
    expect(res.status).toBe(409);
    expect(granted).toEqual([]);
  });

  describe('who may mint one (docs/specs/013-workspace/share-roles.md)', () => {
    it('an Editor and a Participant, a Participant on one tab too', async () => {
      for (const grant of [
        grantOf('bob', 'edit'),
        grantOf('bob', 'participate'),
        grantOf('bob', 'participate', PLAN, 'tab-1'),
      ])
        expect((await mint({ person: 'bob', grant })).status).toBe(200);
    });

    it('not a Viewer (403), nobody without a grant or with another plan’s (404), and never without p (400)', async () => {
      expect((await mint({ person: 'vic', grant: grantOf('vic', 'view') })).status).toBe(403);
      expect((await mint({ person: 'eve' })).status).toBe(404);
      expect((await mint({ grant: grantOf('alice', 'edit', 'other-plan') })).status).toBe(404);
      expect(
        (await mint({ grant: grantOf('alice', 'edit') }, '/api/images/upload-url')).status,
      ).toBe(400);
      expect((await mint({ person: null })).status).not.toBe(200);
      expect(tickets.size).toBe(0);
    });

    // Through the route itself, with the session or token the worker would have resolved.
    const direct = (opts: NonNullable<Parameters<typeof makeTestRouteContext>[2]>, plan = PLAN) => {
      const ctx = makeTestRouteContext('POST', `/api/images/upload-url?p=${plan}`, {
        owner: 'alice',
        env,
        ...opts,
      });
      return handleImages({
        ...ctx,
        request: new Request(ctx.url, {
          method: 'POST',
          headers: {
            'X-Index-Grant': grantOf('alice', 'edit', plan),
            'Content-Type': 'application/json',
            ...opts.headers,
          },
          body: '{}',
        }),
      });
    };

    it('a project-scope workbench session for its own plan only', async () => {
      const workbench = {
        sessionId: 'lvw_s',
        ownerId: 'alice',
        tokenId: 't',
        pairingId: 'p',
        tabId: null,
        origin: 'https://x.test',
        level: 'edit',
        expiresAt: 9e12,
        scope: 'project',
        projectId: PLAN,
        folderId: null,
      } as WorkbenchContext;
      expect((await direct({ workbench }, 'other-plan')).status).toBe(404);
      expect(tickets.size).toBe(0);
      expect((await direct({ workbench })).status).toBe(200);
      expect(tickets.size).toBe(1);
    });

    it('names an API token’s tool, so the picture is Made by AI; never anyone else’s word for it', async () => {
      const token = { id: 'tok', readOnly: false, name: 'Claude' };
      await direct({ token, headers: { 'X-Image-Source': 'mcp' } });
      await direct({ headers: { 'X-Image-Source': 'mcp' } });
      expect([...tickets.values()].map((t) => t.source)).toEqual(['mcp', null]);
    });
  });

  it('refuses a mint while too many wait on the plan (429)', async () => {
    ticketsFull = true;
    const res = await mint({ grant: grantOf('alice', 'edit') });
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: 'upload_tickets_full' });
  });
});

describe('POST /api/images/grants?p=', () => {
  const check = (body: unknown, who: Who = {}, path = `/api/images/grants?p=${PLAN}`) =>
    worker.fetch(
      new Request(`https://api.test${path}`, {
        method: 'POST',
        headers: { ...identity(who), 'Content-Type': 'application/json', ...who.headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
      env,
    );

  it('answers the ids uploaded for the plan, each with its name, size and type; the rest left out', async () => {
    const id = await uploaded();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const res = await check({ ids: [id, 'img-elsewhere'] }, { grant: grantOf('alice', 'edit') });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      images: [{ id, name: null, size: PNG.byteLength, type: 'image/png' }],
    });
  });

  it('leaves out a granted id the service no longer has', async () => {
    granted.push('img-gone');
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const res = await check({ ids: ['img-gone'] }, { grant: grantOf('alice', 'edit') });
    expect(await res.json()).toEqual({ images: [] });
  });

  // docs/specs/026-plan/items.md "What a tab-scoped writer places": a scoped caller hears only of its tab's pictures
  // and its own uploads, never of a picture only another tab's cards hold.
  it("answers a tab-scoped caller only its tab's pictures and its own uploads", async () => {
    const own = await uploaded('bob');
    const shown = await uploaded('alice');
    const foreign = await upload(
      { person: 'alice', grant: grantOf('alice', 'edit') },
      new Uint8Array([...PNG, 9]),
    );
    const foreignId = (await foreign.json<{ image: { id: string } }>()).image.id;
    shownOnTab = [shown];
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const ids = [own, shown, foreignId];
    for (const level of ['participate', 'edit']) {
      const res = await check({ ids }, { person: 'bob', grant: grantOf('bob', level, PLAN, 't1') });
      expect(res.status).toBe(200);
      const answer = await res.json<{ images: { id: string }[] }>();
      expect(answer.images.map((i) => i.id)).toEqual([own, shown]);
    }
    expect(room.imagesShownOnTab).toHaveBeenLastCalledWith(PLAN, ids, 't1');
    // A whole-plan grant hears of all three, and the tab is never asked.
    room.imagesShownOnTab.mockClear();
    const whole = await check({ ids }, { person: 'bob', grant: grantOf('bob', 'edit') });
    expect((await whole.json<{ images: unknown[] }>()).images).toHaveLength(3);
    expect(room.imagesShownOnTab).not.toHaveBeenCalled();
  });

  describe('who may check (docs/specs/013-workspace/share-roles.md)', () => {
    it('an Editor and a Participant, a Participant on one tab too', async () => {
      for (const grant of [
        grantOf('bob', 'edit'),
        grantOf('bob', 'participate'),
        grantOf('bob', 'participate', PLAN, 'tab-1'),
      ]) {
        expect((await check({ ids: [] }, { person: 'bob', grant })).status).toBe(200);
      }
    });

    it('not a Viewer (403), nor someone without access (404), nor nobody (400)', async () => {
      expect(
        (await check({ ids: [] }, { person: 'vic', grant: grantOf('vic', 'view') })).status,
      ).toBe(403);
      expect((await check({ ids: [] }, { person: 'eve' })).status).toBe(404);
      expect(
        (await check({ ids: [] }, { person: null, grant: grantOf('alice', 'edit') })).status,
      ).toBe(400);
      expect(room.grantedImages).not.toHaveBeenCalled();
    });

    it('a project-scope workbench session for its own plan only', async () => {
      const ctx = makeTestRouteContext('POST', `/api/images/grants?p=${PLAN}`, {
        owner: 'alice',
        env,
        workbench: { scope: 'project', projectId: 'other' } as WorkbenchContext,
      });
      const res = await handleImages({
        ...ctx,
        request: new Request(ctx.url, { method: 'POST', body: JSON.stringify({ ids: [] }) }),
      });
      expect(res.status).toBe(404);
    });
  });

  it('400 without a plan, 404 for an overlong one; 400 for a body that is not a list of ids', async () => {
    const who = { grant: grantOf('alice', 'edit') };
    expect((await check({ ids: [] }, who, '/api/images/grants')).status).toBe(400);
    expect((await check({ ids: [] }, who, `/api/images/grants?p=${'p'.repeat(201)}`)).status).toBe(
      404,
    );
    for (const body of [
      'not json',
      [],
      {},
      { ids: 'img-1' },
      { ids: [1] },
      { ids: [''] },
      { ids: ['x'.repeat(IMAGE_ID_MAX + 1)] },
      { ids: Array.from({ length: IMAGE_GRANT_CHECK_MAX + 1 }, (_, i) => `img-${i}`) },
    ]) {
      expect((await check(body, who)).status, JSON.stringify(body)).toBe(400);
    }
  });
});

describe('GET /api/images/{id}', () => {
  it('answers the uploader their picture, with or without a plan, cached privately', async () => {
    const id = await uploaded();
    clearMediaOwnersForTests();
    for (const query of ['', `?p=${PLAN}`]) {
      const res = await read(id, {}, query);
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('image/png');
      expect(res.headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
    }
    // The owner shortcut asks nothing of the plan.
    expect(room.servesImage).not.toHaveBeenCalled();
  });

  it('answers every share role of a plan that serves it: Viewer, Participant and Editor', async () => {
    const id = await uploaded();
    for (const level of ['view', 'participate', 'edit']) {
      const res = await read(id, { person: 'bob', grant: grantOf('bob', level) });
      expect(res.status, level).toBe(200);
    }
    expect(room.servesImage).toHaveBeenCalledWith(PLAN, id, null);
  });

  it('serves a PDF an email brought as a sandboxed download, a picture inline', async () => {
    const pdf = new TextEncoder().encode('%PDF-1.7\nbody');
    stored.set('pdf-1', {
      id: 'pdf-1',
      owner: 'someone',
      bytes: pdf,
      contentType: 'application/pdf',
    });
    const res = await read('pdf-1', { person: 'bob', grant: grantOf('bob', 'view') });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/pdf');
    expect(res.headers.get('Content-Disposition')).toBe('attachment');
    expect(res.headers.get('Content-Security-Policy')).toBe('sandbox');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    // The same role checks as a picture's: no access, or a plan that doesn't serve it, is 404.
    expect((await read('pdf-1', { person: 'eve' })).status).toBe(404);
    serves = false;
    expect((await read('pdf-1', { person: 'bob', grant: grantOf('bob', 'view') })).status).toBe(
      404,
    );
    serves = true;
    const picture = await read(await uploaded());
    expect(picture.headers.get('Content-Disposition')).toBeNull();
  });

  // docs/specs/026-plan/items.md "Who sees the bytes": the plan decides by the tab the grant is confined to.
  it("asks the plan with a tab-scoped grant's tab, and 404s when no card on that tab holds it", async () => {
    const id = await uploaded();
    const scoped = { person: 'link:code', grant: grantOf('link:code', 'view', PLAN, 't1') };
    expect((await read(id, scoped)).status).toBe(200);
    expect(room.servesImage).toHaveBeenLastCalledWith(PLAN, id, 't1');
    serves = false;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect((await read(id, scoped)).status).toBe(404);
  });

  it('answers a link visitor with no identity, by the plan alone', async () => {
    const id = await uploaded();
    serviceCalls = [];
    const res = await read(id, { person: null, grant: grantOf('link:code', 'view') });
    expect(res.status).toBe(200);
    // Nobody to compare with the owner: the service is asked for the bytes only.
    expect(serviceCalls.map((c) => c.path)).toEqual([`/app/images/${id}/bytes`]);
  });

  // docs/specs/025-community/community.md "Viewing a post's plan": a card's picture is the plan's content, so the post's
  // link reads it while the post is open, and nothing once it is not; it never uploads.
  it("answers a Community post's open link, and 404s once the post no longer opens the plan", async () => {
    const id = await uploaded();
    const visitor = { person: null, grant: grantOf('link:POST1', 'view') };
    post = { code: 'POST1', open: true };
    expect((await read(id, visitor)).status).toBe(200);
    expect(room.community).toHaveBeenCalled();
    post = { code: 'POST1', open: false };
    expect((await read(id, visitor)).status).toBe(404);
    post = { code: 'POST1', open: true };
    const res = await upload({ person: 'link:POST1', grant: grantOf('link:POST1', 'participate') });
    expect(res.status).toBe(403);
  });

  it('404 when the plan does not serve it (no grant there, or no card holds it)', async () => {
    const id = await uploaded();
    serves = false;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const res = await read(id, { person: 'bob', grant: grantOf('bob', 'edit') });
    expect(res.status).toBe(404);
  });

  it('404 to a stranger: no plan, a plan they cannot read, or a password refusal', async () => {
    const id = await uploaded();
    expect((await read(id, { person: 'eve' }, '')).status).toBe(404);
    expect((await read(id, { person: 'eve' })).status).toBe(404);
    expect((await read(id, { person: 'eve', grant: grantOf('eve', 'edit', 'other') })).status).toBe(
      404,
    );
    indexGrantAnswer = { status: 401, body: { error: 'password_required' } };
    expect((await read(id, { person: 'eve', headers: { 'X-Share-Code': 'c' } })).status).toBe(404);
    expect(room.servesImage).not.toHaveBeenCalled();
  });

  it('404 for an id the service does not know, an overlong id or plan, and bytes gone since', async () => {
    expect((await read('nope')).status).toBe(404);
    expect((await read('x'.repeat(IMAGE_ID_MAX + 1))).status).toBe(404);
    const id = await uploaded();
    const long = `?p=${'p'.repeat(201)}`;
    expect((await read(id, { person: 'bob', grant: grantOf('bob', 'edit') }, long)).status).toBe(
      404,
    );
    // Deleted at the service after its owner was remembered here.
    stored.delete(id);
    expect((await read(id)).status).toBe(404);
  });

  // Work Tracker 2010: the service failing the read threw out of the route, a 500 counted as the api's crash
  // (`Internal.Get.Images`). It is the service's failure, answered as the routes answer it elsewhere, and who may see
  // the picture is unchanged: nobody is served bytes the plan would not serve them.
  describe('when the media service fails the read', () => {
    let errors: string[];
    beforeEach(() => {
      errors = [];
      vi.spyOn(console, 'error').mockImplementation(
        (line: unknown) => void errors.push(String(line)),
      );
    });

    const expectUnavailable = async (res: Response) => {
      expect(res.status).toBe(503);
      expect(res.headers.get('Retry-After')).toBe('5');
      expect(await res.json()).toEqual({ error: 'images_unavailable' });
    };

    it('answers every share role 503 images_unavailable, never a crash: Viewer, Participant and Editor', async () => {
      const id = await uploaded();
      for (const status of [500, 503, 'unreached'] as const) {
        mediaDown = { bytes: status };
        for (const level of ['view', 'participate', 'edit']) {
          await expectUnavailable(await read(id, { person: 'bob', grant: grantOf('bob', level) }));
        }
        expect(errors.at(-1)).toBe(
          `[images] media service unavailable route=Get.Images status=${status}`,
        );
      }
      expect(errors.some((line) => line.startsWith('api error'))).toBe(false);
    });

    it("answers the uploader 503 when the picture's record can't be read", async () => {
      const id = await uploaded();
      clearMediaOwnersForTests();
      mediaDown = { record: 'unreached' };
      await expectUnavailable(await read(id, {}, ''));
    });

    it('serves no one bytes the plan would not: no access, or a plan that does not serve it, never asks for them', async () => {
      const id = await uploaded();
      mediaDown = { bytes: 503 };
      serviceCalls = [];
      expect((await read(id, { person: 'eve' })).status).toBe(404);
      serves = false;
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect((await read(id, { person: 'bob', grant: grantOf('bob', 'view') })).status).toBe(404);
      expect(serviceCalls.some((c) => c.path.endsWith('/bytes'))).toBe(false);
    });

    it('still counts an answer that is a bug in the read (a 400) as a crash, 500', async () => {
      const id = await uploaded();
      mediaDown = { bytes: 400 };
      const res = await read(id, { person: 'bob', grant: grantOf('bob', 'view') });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: 'internal_error' });
      expect(errors.at(-1)).toBe('api error route=Get.Images');
    });
  });

  describe('a project-scope workbench session (docs/specs/013-workspace/workbench-embeds.md)', () => {
    const session = (projectId: string) =>
      ({
        sessionId: 'lvw_s',
        ownerId: 'alice',
        tokenId: 't',
        pairingId: 'p',
        tabId: null,
        origin: 'https://x.test',
        level: 'edit',
        expiresAt: 9e12,
        scope: 'project',
        projectId,
        folderId: null,
      }) as WorkbenchContext;
    const call = (method: string, path: string, workbench: WorkbenchContext, body?: Uint8Array) => {
      const ctx = makeTestRouteContext(method, path, { owner: 'alice', env, workbench });
      return handleImages({
        ...ctx,
        request: new Request(ctx.url, {
          method,
          headers: {
            'X-Index-Grant': grantOf('alice', 'edit'),
            ...(body
              ? { 'Content-Type': 'image/png', 'Content-Length': String(body.byteLength) }
              : {}),
          },
          ...(body ? { body } : {}),
        }),
      });
    };

    it('reads only through its own plan, never by the owner shortcut', async () => {
      const id = await uploaded();
      serves = false;
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect((await call('GET', `/api/images/${id}`, session(PLAN))).status).toBe(404);
      expect((await call('GET', `/api/images/${id}?p=${PLAN}`, session(PLAN))).status).toBe(404);
      serves = true;
      expect((await call('GET', `/api/images/${id}?p=${PLAN}`, session(PLAN))).status).toBe(200);
      expect((await call('GET', `/api/images/${id}?p=${PLAN}`, session('other'))).status).toBe(404);
    });

    it('uploads for its own plan only', async () => {
      expect((await call('POST', `/api/images?p=${PLAN}`, session('other'), PNG)).status).toBe(404);
      expect((await call('POST', '/api/images', session(PLAN), PNG)).status).toBe(404);
      expect((await call('POST', `/api/images?p=${PLAN}`, session(PLAN), PNG)).status).toBe(200);
    });
  });
});

// A form's picture picker (docs/specs/030-forms/forms.md "Pictures"): Your Images lists the caller's own gallery,
// and taking one claims it for the plan as an upload would.
describe('GET /api/images and POST /api/images/{id}/claim?p=', () => {
  const gallery = (who: Who = {}) =>
    worker.fetch(new Request('https://api.test/api/images', { headers: identity(who) }), env);
  const claim = (id: string, who: Who = {}, query = `?p=${PLAN}`) =>
    worker.fetch(
      new Request(`https://api.test/api/images/${id}/claim${query}`, {
        method: 'POST',
        headers: identity(who),
      }),
      env,
    );

  it("lists the caller's own pictures only, never cached", async () => {
    const id = await uploaded();
    await upload({ person: 'bob', grant: grantOf('bob', 'edit') }, new Uint8Array([...PNG, 9]));
    const res = await gallery();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect((await res.json<{ images: { id: string }[] }>()).images.map((i) => i.id)).toEqual([id]);
    expect((await gallery({ person: null })).status).toBe(400);
  });

  it('claims an own picture for a plan its caller may upload to', async () => {
    const id = await uploaded();
    granted = [];
    const res = await claim(id, { grant: grantOf('alice', 'participate') });
    expect(res.status).toBe(200);
    expect(granted).toEqual([id]);
  });

  it("refuses someone else's picture, an unknown one, a Viewer, and a missing plan", async () => {
    const id = await uploaded();
    granted = [];
    expect((await claim(id, { person: 'bob', grant: grantOf('bob', 'edit') })).status).toBe(404);
    expect((await claim('img-404', { grant: grantOf('alice', 'edit') })).status).toBe(404);
    expect(
      (await claim('x'.repeat(IMAGE_ID_MAX + 1), { grant: grantOf('alice', 'edit') })).status,
    ).toBe(404);
    expect((await claim(id, { grant: grantOf('alice', 'view') })).status).toBe(403);
    expect((await claim(id, { grant: grantOf('alice', 'edit') }, '')).status).toBe(400);
    expect((await claim(id, { person: null })).status).toBe(400);
    expect(granted).toEqual([]);
  });

  it('claims a picture in the caller’s own space, and none in one they only are in or have left', async () => {
    const id = await uploaded();
    const status = async (own: string) => {
      stored.get(id)!.owner = 'team:my_user_ada';
      clearMediaOwnersForTests();
      const ctx = makeTestRouteContext('POST', `/api/images/${id}/claim?p=${PLAN}`, {
        owner: 'user_ada',
        env,
        headers: { 'X-Index-Grant': grantOf('user_ada', 'edit') },
        teams: [
          { id: own, name: 'Own', role: 'admin', own: true },
          { id: 'my_user_ada', name: 'Ada’s Space', role: 'admin' },
        ].slice(0, own === 'my_user_ada' ? 1 : 2) as never,
      });
      return (await handleImages(ctx)).status;
    };
    expect(await status('my_user_ada')).toBe(200);
    expect(await status('space_new')).toBe(404);
  });

  it('refuses an API token and a workbench session both', async () => {
    for (const extra of [
      { token: { id: 'tok' } },
      { workbench: { scope: 'project', projectId: PLAN } },
    ]) {
      for (const [method, path] of [
        ['GET', '/api/images'],
        ['POST', `/api/images/img-1/claim?p=${PLAN}`],
      ] as const) {
        const ctx = makeTestRouteContext(method, path, {
          owner: 'alice',
          env,
          ...(extra as object),
        });
        expect((await handleImages(ctx)).status, `${method} ${path}`).toBe(403);
      }
    }
  });
});

describe('originalNameOf', () => {
  it('decodes the percent-encoded name, keeps a raw one, cuts a long one, and is null when none came', () => {
    expect(originalNameOf(encodeURIComponent('Screenshot 9.41 PM.png'))).toBe(
      'Screenshot 9.41 PM.png',
    );
    expect(originalNameOf('100%.png')).toBe('100%.png');
    expect(Array.from(originalNameOf('é'.repeat(ORIGINAL_NAME_MAX + 5))!)).toHaveLength(
      ORIGINAL_NAME_MAX,
    );
    expect(originalNameOf(null)).toBeNull();
  });
});
