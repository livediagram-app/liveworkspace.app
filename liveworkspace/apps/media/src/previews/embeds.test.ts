// An embedded file's picture (liveworkspace/docs/specs/006-media/previews.md "An embedded file's picture"): asked by
// the app whose item embeds the file, with its key; drawn only when the index says the file stands in that item's
// scope, from the same store and export door as every preview.
import { EXPORT_DRAWING_RULES, EXPORT_RULES_HEADER } from '@liveworkspace/index-app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import type { Env } from '../env';
import { testDb, type TestDb } from '../test-sqlite-d1';

let db: TestDb;
// What the index answers for each embedded id (null: outside the host's scope), and the calls it got.
let scope: Map<string, { app: string; updatedAt: number; empty?: boolean }>;
let indexStatus: number;
let indexCalls: { auth: string | null; body: unknown }[];
let doorCalls: URL[];
const pending: Promise<unknown>[] = [];

const svg = (label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><text>${label}</text></svg>`;

// The drawing rules its app says it drew by.
let rules: Record<string, string>;

beforeEach(() => {
  scope = new Map();
  indexStatus = 200;
  indexCalls = [];
  doorCalls = [];
  const index = {
    fetch: async (input: string, init?: RequestInit) => {
      const request = new Request(input, init);
      const body = (await request.json()) as { app: string; host: string; id: string };
      indexCalls.push({ auth: request.headers.get('Authorization'), body });
      expect(new URL(request.url).pathname).toBe('/api/index/internal/embed-items');
      if (indexStatus !== 200) return Response.json({}, { status: indexStatus });
      const found = body.host === 'KB1' && body.app === 'liveknowledge' && scope.get(body.id);
      return found
        ? Response.json({ item: { id: body.id, title: 'x', empty: false, ...found } })
        : Response.json({ error: 'not_found' }, { status: 404 });
    },
  };
  db = testDb({
    INDEX: index as unknown as Fetcher,
    INDEX_URL: 'https://liveworkspace.app/api/index',
    INDEX_KEY_MEDIA: 'index-media-key',
    APP_ORIGIN_LIVEDIAGRAM: 'https://livediagram.test',
    MEDIA_KEY_LIVEDIAGRAM: 'ld-key',
    MEDIA_KEY_LIVEKNOWLEDGE: 'lk-key',
  } as Partial<Env>);
  rules = { [EXPORT_RULES_HEADER]: EXPORT_DRAWING_RULES };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(new Request(input, init).url);
      doorCalls.push(url);
      return new Response(svg(url.searchParams.get('appearance') ?? 'stored'), {
        headers: { ETag: '"150"', 'Content-Type': 'image/svg+xml', ...rules },
      });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ctx = {
  waitUntil: (p: Promise<unknown>) => void pending.push(p),
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

async function get(path: string, key = 'lk-key', app = 'liveknowledge.app', method = 'GET') {
  const res = await worker.fetch(
    new Request(`https://liveworkspace.app/api/media/app/embeds${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'X-Media-App': app },
    }),
    db.env,
    ctx,
  );
  await Promise.all(pending.splice(0));
  return res;
}

describe("an embedded file's picture", () => {
  it("draws a file in the host's scope, in the asked appearance, with the version it is fresh for", async () => {
    scope.set('D1', { app: 'livediagram', updatedAt: 120 });
    const res = await get('/KB1/D1?appearance=dark');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
    expect(res.headers.get('X-Preview-Version')).toBe('120');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.text()).toBe(svg('dark'));
    expect(indexCalls[0]).toEqual({
      auth: 'Bearer index-media-key',
      body: { app: 'liveknowledge', host: 'KB1', id: 'D1' },
    });
    // Drawn by the file's own app, and kept with the Explorer's previews: a fresh one is not drawn again.
    expect(doorCalls[0]!.origin).toBe('https://livediagram.test');
    expect(db.objects.has('previews/livediagram/D1/full-first-dark.svg')).toBe(true);
    await get('/KB1/D1?appearance=dark');
    expect(doorCalls).toHaveLength(1);
  });

  it('waits for an app that does not say the rules it drew by, as the asker keeps what it is given', async () => {
    scope.set('D1', { app: 'livediagram', updatedAt: 100 });
    rules = {};
    expect((await get('/KB1/D1')).status).toBe(503);
    rules = { [EXPORT_RULES_HEADER]: EXPORT_DRAWING_RULES };
    expect((await get('/KB1/D1')).status).toBe(200);
  });

  it('answers a file outside the scope, and one with nothing to draw, as missing, without drawing it', async () => {
    scope.set('E1', { app: 'livediagram', updatedAt: 1, empty: true });
    expect((await get('/KB1/OTHER?appearance=light')).status).toBe(404);
    expect((await get('/KB1/E1?appearance=light')).status).toBe(404);
    expect(doorCalls).toHaveLength(0);
  });

  it('is unavailable when the index cannot answer, and refuses a bad appearance, another key and method', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    scope.set('D1', { app: 'livediagram', updatedAt: 120 });
    indexStatus = 500;
    expect((await get('/KB1/D1?appearance=light')).status).toBe(503);
    indexStatus = 200;
    expect((await get('/KB1/D1?appearance=sepia')).status).toBe(400);
    expect((await get('/KB1/D1', 'wrong')).status).toBe(401);
    expect((await get('/KB1/D1', 'lk-key', 'liveknowledge.app', 'DELETE')).status).toBe(404);
    expect(doorCalls).toHaveLength(0);
  });
});
