// view_image end to end through the one MCP's Worker entry (liveworkspace/docs/specs/021-mcp/mcp.md "Seeing a
// picture"): the picture read through a stand-in of the app's picture route, which decides who may read what exactly
// as each app's route does (its owner, and a reader of an item that places it; a 404 for anything else), and the
// size rules on what comes back. The renderer is a stand-in too, sized by the long edge asked for: the real drawing is
// render-png's picture.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issueTokens } from '@liveworkspace/mcp-kit/oauth-tokens';
import { APPS, type Binding } from './apps';
import { forgetCatalogues } from './app-client';
import { forgetBearers } from './bearer';
import type { Env } from './env';
import { keepGrant } from './grants';
import { oneMcp } from './one-mcp';
import { VIEW_IMAGE_RESULT_MAX_BYTES } from './view-image';

// What the stand-in renderer answers for each long edge: a PNG of that many bytes.
const drawn = vi.hoisted(() => ({
  bytesAt: (_edge: number): number => 1000,
  edges: [] as number[],
}));
vi.mock('@liveworkspace/render-png/worker', () => ({
  workerPngRenderer: {
    renderPng: async (svg: string, _scale: number, maxSide: number) => {
      drawn.edges.push(maxSide);
      const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(svg)!.map(Number);
      const zoom = Math.min(1, maxSide / Math.max(w!, h!));
      return {
        png: new Uint8Array(drawn.bytesAt(maxSide)),
        width: Math.round(w! * zoom),
        height: Math.round(h! * zoom),
      };
    },
  },
}));

const worker = oneMcp<Env>((e) => e);
const HOST = 'mcp.liveworkspace.test';
const ADA = 'lwt_ada';
const BOB = 'lwt_bob';
const CY = 'lwt_cy';
const PLAN = 'plan-a';

const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
// A PNG's signature and header (all sniffing and sizing read), padded to `size` bytes.
function png(width: number, height: number, size = 64): Uint8Array {
  const head = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...be32(13)];
  const bytes = new Uint8Array(Math.max(size, 40));
  bytes.set([...head, 0x49, 0x48, 0x44, 0x52, ...be32(width), ...be32(height), 8, 6, 0, 0, 0]);
  return bytes;
}
// A lossless WebP's header, padded to `size` bytes.
function webp(width: number, height: number, size = 64): Uint8Array {
  const bytes = new Uint8Array(Math.max(size, 40));
  const ascii = (s: string, at: number) =>
    [...s].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  ascii('RIFF', 0);
  ascii('WEBP', 8);
  ascii('VP8L', 12);
  bytes[20] = 0x2f;
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  bytes.set([bits & 0xff, (bits >>> 8) & 0xff, (bits >>> 16) & 0xff, (bits >>> 24) & 0xff], 21);
  return bytes;
}
const pdf = () => new TextEncoder().encode('%PDF-1.7\n% a bill an email brought\n');

// The stand-in picture route: each picture's owner, the items that place it and who may read each item.
type Picture = { bytes: Uint8Array; owner: string; on: string[] };
let pictures: Map<string, Picture>;
let readers: Map<string, Set<string>>;
let reads: { app: string; url: string; auth: string | null }[];
let routeStatus: number | null;
// What each share code opens (an item, or the api's refusal), and the code each picture read carried.
let links: Map<string, string | Response>;
let codes: (string | null)[];
// The item is behind a share password, which is no fault of the token.
let lockedItem: boolean;

function pictureRoute(app: string): Fetcher {
  return {
    fetch: async (input: RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const auth = request.headers.get('Authorization');
      reads.push({ app, url: `${url.pathname}${url.search}`, auth });
      if (url.pathname.startsWith('/api/share/')) {
        const link = links.get(url.pathname.split('/').pop()!);
        return link instanceof Response
          ? link
          : link
            ? Response.json({ project: { id: link }, role: 'view', tabId: null })
            : Response.json({ error: 'not_found' }, { status: 404 });
      }
      codes.push(request.headers.get('X-Share-Code'));
      if (lockedItem) return Response.json({ error: 'password_required' }, { status: 401 });
      if (routeStatus) return new Response(null, { status: routeStatus });
      const id = decodeURIComponent(url.pathname.replace('/api/images/', ''));
      const item = url.searchParams.get('p') ?? url.searchParams.get('d');
      const picture = pictures.get(id);
      const token = auth?.replace('Bearer ', '') ?? '';
      const allowed =
        picture &&
        (picture.owner === token ||
          (item !== null && picture.on.includes(item) && readers.get(item)?.has(token)));
      if (!allowed) return Response.json({ error: 'not_found' }, { status: 404 });
      return new Response(picture.bytes, { headers: { 'Content-Type': 'image/png' } });
    },
  } as unknown as Fetcher;
}

// The apps' MCPs list no tools: view_image reads no app tool.
const quiet = {
  fetch: async (input: RequestInfo, init?: RequestInit) => {
    const { id, method } = await new Request(input, init).json<{ id: number; method: string }>();
    return Response.json({
      jsonrpc: '2.0',
      id,
      result: method === 'tools/list' ? { tools: [] } : {},
    });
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

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext;

let env: Env;

beforeEach(() => {
  forgetCatalogues();
  forgetBearers();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  pictures = new Map();
  readers = new Map([[PLAN, new Set([ADA, BOB])]]);
  reads = [];
  routeStatus = null;
  links = new Map();
  codes = [];
  lockedItem = false;
  drawn.bytesAt = () => 1000;
  drawn.edges = [];
  env = {
    ...(Object.fromEntries(APPS.map((a) => [a.binding, quiet])) as Record<Binding, Fetcher>),
    OAUTH_KV: mockKV(),
    APIS: Object.fromEntries(APPS.map((a) => [a.binding, pictureRoute(a.app)])),
  };
});
afterEach(() => vi.restoreAllMocks());

type Result = {
  content: { type: string; text?: string; data?: string; mimeType?: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

async function call(
  args: Record<string, unknown>,
  account = ADA,
): Promise<{ status: number; result?: Result }> {
  const token = (
    await issueTokens(env.OAUTH_KV, {
      aud: `https://${HOST}/mcp`,
      clientId: 'client',
      upstream: account,
    })
  ).access_token;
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
        params: { name: 'view_image', arguments: args },
      }),
    }),
    env,
    ctx,
  );
  if (response.status !== 200) return { status: response.status };
  return { status: 200, result: (await response.json<{ result: Result }>()).result };
}

const view = async (args: Record<string, unknown>, account = ADA) =>
  (await call(args, account)).result!;
const textOf = (r: Result) => r.content[0]!.text!;
const imageOf = (r: Result) => r.content.find((c) => c.type === 'image');

describe('an item named by its share link', () => {
  const at = (code: string) => `https://www.liveplanner.app/project/shared?s=${code}`;
  const locked = () => Response.json({ error: 'password_required' }, { status: 401 });

  it('is opened through the share door, and the picture read with its code', async () => {
    pictures.set('img-1', { bytes: png(800, 600), owner: ADA, on: [PLAN] });
    links.set('AB12', PLAN);
    const result = await view({ ref: at('AB12'), picture: 'img-1' }, BOB);
    expect(JSON.parse(textOf(result))).toMatchObject({ ref: `plan:${PLAN}`, picture: 'img-1' });
    expect(codes).toEqual(['AB12']);
    // Its own address needs no door.
    const own = await view(
      { ref: `https://www.liveplanner.app/project/${PLAN}`, picture: 'img-1' },
      BOB,
    );
    expect(own.isError).toBeUndefined();
    expect(codes).toEqual(['AB12', null]);
  });

  it('is refused in words when it opens nothing, and the sign-in stays', async () => {
    links.set('LOCKED', locked());
    const words = async (args: Record<string, unknown>) => {
      const result = await view({ picture: 'img-1', ...args });
      expect(result.isError).toBe(true);
      return textOf(result);
    };
    expect(await words({ ref: at('LOCKED') })).toContain('Never ask for the password');
    expect(await words({ ref: at('GONE') })).toContain('doesn’t open anything');
    for (const ref of [
      'https://example.com/project/shared?s=A',
      'https://www.liveplanner.app/explorer/home',
      'https://www.liveplanner.app/project/shared',
      'https://',
    ])
      expect(await words({ ref }), ref).toContain('isn’t an item’s');
    links.set('AB12', PLAN);
    expect(
      await words({
        ref: at('AB12'),
        picture: 'https://www.liveplanner.app/api/images/img-1?p=another',
      }),
    ).toContain('two different items');
    // The item itself behind a password, by its ref.
    lockedItem = true;
    expect(await words({ ref: `plan:${PLAN}` })).toContain('behind a share password');
  });
});

describe('who sees a picture: the app’s route decides', () => {
  it('shows the owner their picture on an item, as stored, with what it is first', async () => {
    pictures.set('img-1', { bytes: png(800, 600), owner: ADA, on: [PLAN] });
    const result = await view({ ref: `plan:${PLAN}`, picture: 'img-1' });
    expect(result.isError).toBeUndefined();
    expect(reads).toEqual([
      { app: 'liveplanner', url: `/api/images/img-1?p=${PLAN}`, auth: `Bearer ${ADA}` },
    ]);
    expect(JSON.parse(textOf(result))).toMatchObject({
      ref: `plan:${PLAN}`,
      picture: 'img-1',
      type: 'image/png',
      stored: { width: 800, height: 600 },
      sent: { type: 'image/png', width: 800, height: 600 },
      resized: false,
    });
    expect(imageOf(result)).toMatchObject({ type: 'image', mimeType: 'image/png' });
    expect(atob(imageOf(result)!.data!).length).toBe(64);
  });

  it('shows a shared Viewer a picture the plan places, from the link alone', async () => {
    pictures.set('img-1', { bytes: png(800, 600), owner: ADA, on: [PLAN] });
    const result = await view(
      { picture: `https://www.liveplanner.app/api/images/img-1?p=${PLAN}` },
      BOB,
    );
    expect(result.isError).toBeUndefined();
    expect(reads[0]).toEqual({
      app: 'liveplanner',
      url: `/api/images/img-1?p=${PLAN}`,
      auth: `Bearer ${BOB}`,
    });
    expect(imageOf(result)?.mimeType).toBe('image/png');
  });

  it('refuses someone the item is not shared with, saying nothing of whether it exists', async () => {
    pictures.set('img-1', { bytes: png(800, 600), owner: ADA, on: [PLAN] });
    const result = await view({ ref: `plan:${PLAN}`, picture: 'img-1' }, CY);
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No picture "img-1" this connection can read in plan:${PLAN}`);
    expect(imageOf(result)).toBeUndefined();
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'nope' }, CY))).toContain(
      'No picture "nope"',
    );
  });

  it('refuses a picture of a trashed item the route no longer serves, and still shows its owner theirs', async () => {
    pictures.set('img-1', { bytes: png(800, 600), owner: ADA, on: ['plan-gone'] });
    readers.set('plan-gone', new Set());
    expect((await view({ ref: 'plan:plan-gone', picture: 'img-1' }, BOB)).isError).toBe(true);
    expect((await view({ ref: 'plan:plan-gone', picture: 'img-1' }, ADA)).isError).toBeUndefined();
  });

  it('reads one of the person’s own pictures by kind alone, with no item', async () => {
    pictures.set('img-1', { bytes: png(100, 100), owner: ADA, on: [] });
    const result = await view({ kind: 'diagram', picture: 'img-1' });
    expect(reads[0]).toEqual({
      app: 'livediagram',
      url: '/api/images/img-1',
      auth: `Bearer ${ADA}`,
    });
    expect(JSON.parse(textOf(result))).toMatchObject({ kind: 'diagram', picture: 'img-1' });
  });

  it('asks the route with d for every app but a plan', async () => {
    pictures.set('img-1', { bytes: png(100, 100), owner: ADA, on: [] });
    await view({ ref: 'knowledgebase:kb-1', picture: 'img-1' });
    await view({ ref: 'doc:doc-1', picture: '/api/images/img-1' });
    expect(reads.map((r) => [r.app, r.url])).toEqual([
      ['liveknowledge', '/api/images/img-1?d=kb-1'],
      ['livedocuments', '/api/images/img-1?d=doc-1'],
    ]);
  });

  it('ends the sign-in when the route refuses the token, as every app call does', async () => {
    routeStatus = 401;
    expect((await call({ ref: `plan:${PLAN}`, picture: 'img-1' })).status).toBe(401);
  });

  it('says so when the app’s pictures are unavailable or it fails', async () => {
    routeStatus = 503;
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'img-1' }))).toContain(
      'Pictures aren’t available on liveplanner',
    );
    routeStatus = 500;
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'img-1' }))).toContain(
      'liveplanner answered 500',
    );
  });

  it('refuses an app the connection was not allowed, before any read', async () => {
    await keepGrant(env.OAUTH_KV, 'lwt_dee', ['livediagram']);
    const result = await view({ ref: `plan:${PLAN}`, picture: 'img-1' }, 'lwt_dee');
    expect(textOf(result)).toContain('may not reach plan items');
    expect(reads).toEqual([]);
  });
});

describe('what it is asked', () => {
  it('refuses a ref and a link that name different items, or different apps', async () => {
    const link = `https://www.liveplanner.app/api/images/img-1?p=${PLAN}`;
    expect(textOf(await view({ ref: 'plan:plan-b', picture: link }))).toContain(
      `The link names plan:${PLAN}, but ref is plan:plan-b`,
    );
    expect(textOf(await view({ ref: 'diagram:d-1', picture: link }))).toContain(
      'The link is a plan’s picture (liveplanner), but ref names a diagram',
    );
    expect(textOf(await view({ ref: `plan:${PLAN}`, kind: 'doc', picture: 'img-1' }))).toContain(
      'ref is a plan, but kind is "doc"',
    );
    expect(reads).toEqual([]);
  });

  it('refuses what is no picture’s address, no item, a bad ref or kind, and a stray key', async () => {
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'https://x.test/plan/1' }))).toContain(
      'picture must be a picture’s id',
    );
    expect(textOf(await view({ picture: 'img-1' }))).toContain('Say which item holds the picture');
    expect(textOf(await view({ picture: 'http://localhost:3201/api/images/img-1?p=x' }))).toContain(
      'Say which item holds the picture',
    );
    expect(textOf(await view({ ref: 'plan', picture: 'img-1' }))).toContain('ref must be');
    expect(textOf(await view({ kind: 'sheet', picture: 'img-1' }))).toContain('kind must be');
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'img-1', size: 9 }))).toContain(
      'size',
    );
    expect(reads).toEqual([]);
  });

  it('refuses a PDF, naming the CLI that saves it', async () => {
    pictures.set('bill', { bytes: pdf(), owner: ADA, on: [PLAN] });
    const text = textOf(await view({ ref: `plan:${PLAN}`, picture: 'bill' }));
    expect(text).toContain('"bill" is a PDF, not a picture');
    expect(text).toContain(`liveworkspace image get plan:${PLAN} bill`);
  });
});

describe('sized for a model', () => {
  it('draws a large picture down to 1600 px on its long edge, as a PNG', async () => {
    pictures.set('big', { bytes: png(3200, 2000, 200_000), owner: ADA, on: [PLAN] });
    const result = await view({ ref: `plan:${PLAN}`, picture: 'big' });
    expect(drawn.edges).toEqual([1600]);
    expect(JSON.parse(textOf(result))).toMatchObject({
      stored: { bytes: 200_000, width: 3200, height: 2000 },
      sent: { type: 'image/png', bytes: 1000, width: 1600, height: 1000 },
      resized: true,
    });
  });

  it('steps the edge down while the drawn PNG is past the cap', async () => {
    pictures.set('busy', { bytes: png(2800, 2800, 9000), owner: ADA, on: [PLAN] });
    drawn.bytesAt = (edge) => (edge > 800 ? VIEW_IMAGE_RESULT_MAX_BYTES + 1 : 5000);
    const result = await view({ ref: `plan:${PLAN}`, picture: 'busy' });
    expect(drawn.edges).toEqual([1600, 1200, 800]);
    const value = JSON.parse(textOf(result)) as { sent: unknown };
    expect(value.sent).toMatchObject({ width: 800, height: 800, bytes: 5000 });
  });

  it('sends a picture as stored when even the smallest drawing is past the cap and it fits', async () => {
    pictures.set('busy', { bytes: png(2800, 2800, 9000), owner: ADA, on: [PLAN] });
    drawn.bytesAt = () => VIEW_IMAGE_RESULT_MAX_BYTES + 1;
    const value = JSON.parse(textOf(await view({ ref: `plan:${PLAN}`, picture: 'busy' })));
    expect(value).toMatchObject({
      resized: false,
      note: 'Sent as stored: too large to resize here.',
    });
  });

  it('sends a large WebP as stored under the cap, and refuses one past it naming the CLI', async () => {
    pictures.set('w', { bytes: webp(3000, 2000, 50_000), owner: ADA, on: [PLAN] });
    const value = JSON.parse(textOf(await view({ ref: `plan:${PLAN}`, picture: 'w' })));
    expect(value).toMatchObject({
      type: 'image/webp',
      resized: false,
      note: 'Sent as stored: a WebP is not resized here.',
    });
    expect(drawn.edges).toEqual([]);
    pictures.set('w2', {
      bytes: webp(3000, 2000, VIEW_IMAGE_RESULT_MAX_BYTES + 10),
      owner: ADA,
      on: [PLAN],
    });
    const refused = await view({ ref: `plan:${PLAN}`, picture: 'w2' });
    expect(refused.isError).toBe(true);
    expect(textOf(refused)).toContain('3000x2000 px');
    expect(textOf(refused)).toContain(`liveworkspace image get plan:${PLAN} w2`);
  });

  it('never draws a picture past the pixels a Worker can decode', async () => {
    pictures.set('huge', { bytes: png(5000, 4000, 1000), owner: ADA, on: [PLAN] });
    const value = JSON.parse(textOf(await view({ ref: `plan:${PLAN}`, picture: 'huge' })));
    expect(drawn.edges).toEqual([]);
    expect(value).toMatchObject({ resized: false, sent: { width: 5000 } });
  });

  it('sends a picture the renderer fails on as stored', async () => {
    pictures.set('odd', { bytes: png(3200, 2000, 1000), owner: ADA, on: [PLAN] });
    drawn.bytesAt = () => {
      throw new Error('resvg: bad image');
    };
    const value = JSON.parse(textOf(await view({ ref: `plan:${PLAN}`, picture: 'odd' })));
    expect(value).toMatchObject({ resized: false });
  });

  it('sends the stored file when original is asked for, and refuses one past the cap', async () => {
    pictures.set('big', { bytes: png(3200, 2000, 200_000), owner: ADA, on: [PLAN] });
    const value = JSON.parse(
      textOf(await view({ ref: `plan:${PLAN}`, picture: 'big', original: true })),
    );
    expect(value).toMatchObject({ resized: false, sent: { width: 3200, bytes: 200_000 } });
    expect(drawn.edges).toEqual([]);
    pictures.set('huge', {
      bytes: png(3200, 2000, VIEW_IMAGE_RESULT_MAX_BYTES + 1),
      owner: ADA,
      on: [PLAN],
    });
    const text = textOf(await view({ ref: `plan:${PLAN}`, picture: 'huge', original: true }));
    expect(text).toContain('Leave original out to have it resized, or save it with');
  });

  it('refuses a body past any upload’s size without holding it', async () => {
    pictures.set('vast', { bytes: png(100, 100, 25 * 1000 * 1000 + 2048), owner: ADA, on: [PLAN] });
    expect(textOf(await view({ ref: `plan:${PLAN}`, picture: 'vast' }))).toContain(
      'larger than any upload',
    );
  });
});
