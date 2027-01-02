// A file's routes (liveworkspace/docs/specs/006-media/files.md), over the real database and a stand-in index: what an
// upload is refused for, what its bytes are served as whatever it says it is, and who may read them. What happens to a file
// as its item moves, is copied and goes is the real services' together: accounts' test/files/lifecycle.test.ts.
import { FILE_BYTES_MAX, FILE_TICKET_MS } from '@liveworkspace/files';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { filesDaily } from './follow';
import { clearDrops, fileBytesOf, markStored, reserve, UPLOAD_HOLD_MS } from './store';
import { galleryNamed } from '../own-space/gallery';

const BASE = 'https://www.livediagram.app';
const KEY = 'index-media-key';
const ID = '0b5c2f0e-3f0a-4c55-9d6a-0d2f4f1f3a10';
const OTHER = '1b5c2f0e-3f0a-4c55-9d6a-0d2f4f1f3a11';
const SPACE = 'team_works';

// The index as the routes meet it: who the token names, what they may do, and what it was told.
type Asked = { path: string; method: string; headers: Headers; body: Record<string, unknown> };
let db: TestDb;
let asked: Asked[];
let level: 'view' | 'edit' | null;
let index: (ask: Asked) => Response | null;
let title: string;

beforeEach(() => {
  for (const say of ['info', 'warn', 'error'] as const) vi.spyOn(console, say).mockReturnValue();
  asked = [];
  level = 'edit';
  title = 'Photo.png';
  index = () => null;
  db = testDb({
    INDEX_KEY_MEDIA: KEY,
    INDEX_URL: 'https://www.liveworkspace.app/api/index',
    INDEX: {
      fetch: async (url: string, init: RequestInit = {}) => {
        const ask: Asked = {
          path: new URL(url).pathname.replace('/api/index', ''),
          method: init.method ?? 'GET',
          headers: new Headers(init.headers),
          body: JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>,
        };
        asked.push(ask);
        const own = index(ask);
        if (own) return own;
        const missing = Response.json({ error: 'not_found' }, { status: 404 });
        if (ask.path === '/files/place')
          return Response.json({ personId: 'user_ada', space: SPACE, folderId: ask.body.folderId });
        if (ask.path === '/internal/files')
          return Response.json({ item: { id: ask.body.id, title: ask.body.name }, renamed: false });
        if (ask.path.startsWith('/internal/files/')) return Response.json({ ok: true });
        const file = { id: ID, title, updatedAt: 1, level };
        if (ask.path === '/internal/file-read') return level ? Response.json({ file }) : missing;
        if (ask.path === `/items/${ID}/file`)
          return level
            ? Response.json({ file, pass: { person: 'user_ada', code: null, mark: null } })
            : missing;
        if (ask.path === `/items/${ID}`)
          return Response.json({
            item: { id: ID, app: 'liveworkspace', kind: 'file', title, updatedAt: 1, summary: {} },
            tabId: null,
            publicCode: null,
          });
        return missing;
      },
    } as unknown as Fetcher,
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const text = (value: string) => new TextEncoder().encode(value);
const send = (path: string, init: RequestInit = {}) =>
  worker.fetch(
    new Request(`${BASE}/api/previews/files/${path}`, {
      ...init,
      headers: { authorization: 'Bearer token', ...(init.headers as Record<string, string>) },
    }),
    db.env,
  );
const put = (
  bytes: Uint8Array<ArrayBuffer> | ReadableStream,
  {
    id = ID,
    name = 'Photo.png',
    length,
    query = '',
  }: { id?: string; name?: string; length?: number | null; query?: string } = {},
) =>
  send(`${id}?name=${encodeURIComponent(name)}${query}`, {
    method: 'PUT',
    body: bytes,
    headers:
      length === null
        ? {}
        : { 'content-length': String(length ?? (bytes as Uint8Array).byteLength) },
    duplex: 'half',
  } as RequestInit);
const rows = () => db.sql.prepare('SELECT * FROM files').all() as Record<string, unknown>[];
const row = () => rows()[0]!;
const error = async (res: Response) => ({
  status: res.status,
  ...((await res.json()) as Record<string, unknown>),
});
const url = async () =>
  ((await (await send(`${ID}/ticket`, { method: 'POST' })).json()) as { url: string }).url;
const read = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
  worker.fetch(new Request(`${BASE}${path}`, { headers, method }), db.env);

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const GIF = text('GIF89a/*<script>alert(1)</script>*/=1;alert(1)//');
const MP4 = new Uint8Array([0, 0, 0, 24, ...text('ftypisom'), ...text('0123456789abcdef')]);

describe('an upload', () => {
  it('is stored as it was sent, and becomes an item', async () => {
    const res = await put(PNG, { query: '&folderId=f1&width=10' });
    expect(res.status).toBe(201);
    expect(row()).toMatchObject({
      id: ID,
      owner: `team:${SPACE}`,
      uploader: 'user_ada',
      state: 'kept',
      byte_size: PNG.length,
      content_type: 'image/png',
      file_group: 'image',
    });
    // Byte for byte: nothing of the original is cleaned or changed.
    expect([...db.objects.values()].map((o) => o.bytes)).toEqual([PNG]);
    // Its place is never its id, nor anything that could be worked out from it.
    const [key] = [...db.objects.keys()];
    expect(key).toMatch(/^files\/[0-9a-f]{64}$/);
    expect(key).not.toContain(ID.replaceAll('-', ''));
    expect(asked.map((a) => a.path)).toEqual(['/files/place', '/internal/files']);
    expect(asked[0]!.headers.get('authorization')).toBe('Bearer token');
    expect(asked[1]!.headers.get('authorization')).toBe(`Bearer ${KEY}`);
    expect(asked[1]!.body).toMatchObject({
      id: ID,
      personId: 'user_ada',
      space: SPACE,
      folderId: 'f1',
      name: 'Photo.png',
      file: { size: PNG.length, group: 'image' },
    });
  });

  it('of no bytes is a file', async () => {
    const res = await put(new Uint8Array(0), { name: 'Empty.txt' });
    expect(res.status).toBe(201);
    expect(row()).toMatchObject({ byte_size: 0, file_group: 'text', state: 'kept' });
    title = 'Empty.txt';
    const back = await read(await url());
    expect([back.status, await back.text()]).toEqual([200, '']);
  });

  it('of exactly the cap is taken, and one byte more is not, before a byte is read or anyone is asked', async () => {
    // Its size is declared and its room held: the bytes themselves are not needed to see that.
    const exact = await put(text('short'), { length: FILE_BYTES_MAX });
    expect(await error(exact)).toEqual({ status: 400, error: 'upload_incomplete' });
    asked = [];
    let pulled = false;
    const body = new ReadableStream(
      {
        pull(c) {
          pulled = true;
          c.close();
        },
      },
      { highWaterMark: 0 },
    );
    const over = await put(body, { length: FILE_BYTES_MAX + 1 });
    expect(await error(over)).toEqual({
      status: 413,
      error: 'file_too_large',
      limit: FILE_BYTES_MAX,
      limitBytes: FILE_BYTES_MAX,
      current: FILE_BYTES_MAX + 1,
    });
    expect(pulled).toBe(false);
    expect(asked).toEqual([]);
  });

  it('that says no size, or not a size, is refused', async () => {
    for (const length of [null, Number.NaN, -1])
      expect((await put(PNG, { length })).status).toBe(411);
    expect(rows()).toEqual([]);
  });

  it('that breaks off, or holds more than it said, leaves nothing', async () => {
    const broken = new ReadableStream({
      start(c) {
        c.enqueue(PNG);
        c.error(new Error('gone'));
      },
    });
    expect((await put(broken, { length: 500 })).status).toBe(400);
    expect((await put(PNG, { length: 3 })).status).toBe(400);
    expect(rows()).toEqual([]);
    expect(db.objects.size).toBe(0);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM file_drops').get()).toEqual({ n: 0 });
    // And its room is free again.
    expect(await fileBytesOf(db.env, await galleryNamed(db.env, `team:${SPACE}`))).toBe(0);
  });

  it('with no room is refused before it is read, pictures and files and uploads on their way counted together', async () => {
    db.env.IMAGE_MAX_BYTES_PER_OWNER = '100';
    db.sql
      .prepare(
        `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES ('p', ?, 'livediagram.app', 'image/png', 60, 1, 1, 'x', 1)`,
      )
      .run(`team:${SPACE}`);
    db.sql
      .prepare(
        `INSERT INTO files (id, storage_key, owner, uploader, state, byte_size, name, created_at)
         VALUES ('q', 'files/q', ?, 'user_bea', 'uploading', 35, 'q', ?)`,
      )
      .run(`team:${SPACE}`, Date.now());
    expect(await error(await put(PNG))).toEqual({
      status: 403,
      error: 'gallery_full',
      reason: 'bytes',
      limit: 100,
      current: 95,
    });
    expect(db.objects.size).toBe(0);
    // One left behind an hour ago holds no room.
    db.sql.prepare("UPDATE files SET created_at = 1 WHERE id = 'q'").run();
    expect((await put(PNG)).status).toBe(201);
  });

  it('is refused as the index refuses its place, in its words', async () => {
    for (const [status, code] of [
      [401, 'unauthorized'],
      [403, 'account_required'],
      [403, 'not_team_member'],
      [404, 'folder_not_found'],
    ] as const) {
      index = (a) =>
        a.path === '/files/place' ? Response.json({ error: code }, { status }) : null;
      expect(await error(await put(PNG))).toEqual({ status, error: code });
    }
    index = () => new Response('<html>', { status: 500 });
    expect(await error(await put(PNG))).toEqual({ status: 503, error: 'files_unavailable' });
    expect(rows()).toEqual([]);
  });

  it('whose item could not be made waits, and is made by the next try without being sent again', async () => {
    index = (a) => (a.path === '/internal/files' ? new Response(null, { status: 500 }) : null);
    expect((await put(PNG)).status).toBe(503);
    expect(row()).toMatchObject({ state: 'stored' });
    index = () => null;
    const puts = vi.spyOn(db.env.MEDIA!, 'put');
    expect((await put(PNG)).status).toBe(201);
    expect(puts).not.toHaveBeenCalled();
    expect(row()).toMatchObject({ state: 'kept' });
    // Another file under the same id is not that file.
    expect((await put(MP4)).status).toBe(409);
  });

  it('sent again while the last try still runs takes over from it, and that one leaves nothing', async () => {
    let finish!: () => void;
    const slow = new ReadableStream({
      start(c) {
        c.enqueue(PNG);
        finish = () => c.close();
      },
    });
    const first = put(slow, { length: PNG.length });
    await vi.waitFor(() => expect(rows()).toHaveLength(1));
    expect((await put(PNG)).status).toBe(201);
    const kept = row().storage_key;
    finish();
    expect((await first).status).toBe(409);
    expect([...db.objects.keys()]).toEqual([kept]);
    await clearDrops(db.env, Date.now() + FILE_TICKET_MS);
    expect([...db.objects.keys()]).toEqual([kept]);
    expect(row()).toMatchObject({ storage_key: kept, state: 'kept' });
  });

  it('goes only to an id of its own making', async () => {
    for (const id of ['x', 'my_user_ada', `${ID}x`, ID.toUpperCase()])
      expect((await put(PNG, { id })).status).toBe(404);
    db.env.MEDIA = undefined;
    expect((await put(PNG)).status).toBe(503);
  });
});

describe('what a file is served as', () => {
  const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
  const HTML = '<!doctype html><script>alert(document.domain)</script>';
  const cases: [string, Uint8Array<ArrayBuffer>, string, 'inline' | 'attachment'][] = [
    ['Photo.png', PNG, 'image/png', 'inline'],
    ['Walk.mp4', MP4, 'video/mp4', 'inline'],
    // Says it is a picture, and is a page.
    ['Photo.png', text(HTML), 'application/octet-stream', 'attachment'],
    ['Drawing.svg', text(SVG), 'application/octet-stream', 'attachment'],
    ['Page.html', text(HTML), 'application/octet-stream', 'attachment'],
    ['Feed.xml', text(`<?xml version="1.0"?>${SVG}`), 'application/octet-stream', 'attachment'],
    ['Contract.pdf', text('%PDF-1.7 <script>'), 'application/pdf', 'attachment'],
    // A picture that is a script too: a picture, and told never to be anything else.
    ['Both.gif', GIF, 'image/gif', 'inline'],
  ];
  it.each(cases)('%s', async (name, bytes, type, kind) => {
    title = name;
    expect((await put(bytes, { name })).status).toBe(201);
    const at = await url();
    const res = await read(at);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(type);
    expect(res.headers.get('content-disposition')).toMatch(new RegExp(`^${kind}; `));
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'");
    expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
    const saved = await read(`${at}&download=1`);
    expect(saved.headers.get('content-disposition')).toMatch(/^attachment; /);
  });

  it('by a name that can’t leave its header', async () => {
    await put(PNG);
    title = 'a"; filename=b.html\r\nSet-Cookie: x=1\u202egnp.exe é.png';
    const said = (await read(await url())).headers.get('content-disposition')!;
    expect(said).not.toMatch(/[\r\n\u202e]/);
    expect(said.match(/filename="([^"]*)"/)![1]).not.toContain(';');
    expect(said).toContain("filename*=UTF-8''");
    expect(decodeURIComponent(said.split("UTF-8''")[1]!)).toContain('é.png');
  });
});

describe('a range', () => {
  beforeEach(async () => {
    title = 'Walk.mp4';
    await put(MP4, { name: 'Walk.mp4' });
  });
  const part = async (range: string, method = 'GET') => {
    const res = await read(await url(), { range }, method);
    return {
      status: res.status,
      range: res.headers.get('content-range'),
      length: res.headers.get('content-length'),
      bytes: [...new Uint8Array(await res.arrayBuffer())],
    };
  };
  const all = [...MP4];

  it('is answered as asked, held to the file’s end', async () => {
    const size = MP4.length;
    expect(await part('bytes=0-3')).toEqual({
      status: 206,
      range: `bytes 0-3/${size}`,
      length: '4',
      bytes: all.slice(0, 4),
    });
    expect(await part('bytes=20-')).toMatchObject({ status: 206, bytes: all.slice(20) });
    expect(await part('bytes=20-9999')).toMatchObject({ status: 206, bytes: all.slice(20) });
  });
  it('past the end is refused, and one that isn’t one is the whole file', async () => {
    expect(await part('bytes=9999-')).toMatchObject({
      status: 416,
      range: `bytes */${MP4.length}`,
      bytes: [],
    });
    expect(await part('lines=1-2')).toMatchObject({ status: 200, bytes: all });
  });
  it('asked for without its bytes says what they would be', async () => {
    expect(await part('bytes=0-3', 'HEAD')).toMatchObject({ status: 206, length: '4', bytes: [] });
  });
});

describe('who reads a file', () => {
  beforeEach(async () => {
    await put(PNG);
  });

  it('is asked of the index every time, whichever way they come', async () => {
    const at = await url();
    asked = [];
    await read(at);
    await read(at);
    expect(asked.map((a) => a.path)).toEqual(['/internal/file-read', '/internal/file-read']);
    expect(asked[0]!.body).toEqual({
      id: ID,
      pass: { person: 'user_ada', code: null, mark: null },
    });
    expect((await send(`${ID}/content`)).status).toBe(200);
    level = null;
    expect((await read(at)).status).toBe(404);
    expect((await send(`${ID}/content`)).status).toBe(404);
    expect((await send(`${ID}/ticket`, { method: 'POST' })).status).toBe(404);
  });

  it('by an address nobody changed, for the file it was made for, while it lasts', async () => {
    const at = await url();
    const [path, ticket] = at.split('?t=') as [string, string];
    const [said, mark] = ticket.split('.') as [string, string];
    const forged = btoa(
      JSON.stringify({ person: 'user_bea', code: null, mark: null, file: ID, until: 9e15 }),
    );
    asked = [];
    for (const bad of [
      '',
      'x',
      `${said}.`,
      `${forged}.${mark}`,
      `${said}.${mark}.x`,
      `${said}.!!`,
      'x'.repeat(3_000),
    ])
      expect((await read(`${path}?t=${bad}`)).status).toBe(403);
    expect((await read(at.replace(ID, OTHER))).status).toBe(403);
    vi.useFakeTimers({ now: Date.now() + FILE_TICKET_MS + 1, toFake: ['Date'] });
    expect((await read(at)).status).toBe(403);
    expect(asked).toEqual([]);
  });

  it('carries a link’s code and password to the index, and a service’s own word', async () => {
    asked = [];
    await send(`${ID}/content`, {
      headers: {
        'x-share-code': 'ABC',
        'x-share-password': 'pw',
        'x-index-app': 'drive',
        'x-other': 'no',
      },
    });
    const sent = asked[0]!.headers;
    expect(sent.get('x-share-code')).toBe('ABC');
    expect(sent.get('x-share-password')).toBe('pw');
    expect(sent.get('x-index-app')).toBe('drive');
    expect(sent.get('x-other')).toBeNull();
  });

  it('gets nothing of one whose bytes are gone, or still on their way', async () => {
    const at = await url();
    db.objects.clear();
    expect((await read(at)).status).toBe(404);
    db.sql.exec("UPDATE files SET state = 'uploading'");
    expect((await read(at)).status).toBe(404);
  });
});

describe('a thumbnail', () => {
  const thumb = (bytes: Uint8Array<ArrayBuffer>, query = '') =>
    send(`${ID}/thumb?${query}`, {
      method: 'PUT',
      body: bytes,
      headers: { 'content-length': String(bytes.byteLength) },
    });
  const WEBP = new Uint8Array([...text('RIFF'), 4, 0, 0, 0, ...text('WEBP')]);
  const card = () => read(`/api/previews/items/${ID}?v=1`, { authorization: 'Bearer token' });
  beforeEach(async () => {
    await put(PNG);
    asked = [];
  });

  it('is shown on the file’s card, as a picture and nothing else', async () => {
    expect((await card()).status).toBe(404);
    const res = await thumb(WEBP, 'width=40&height=30&pages=3&durationMs=oops');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { file: unknown }).file).toMatchObject({
      size: PNG.length,
      group: 'image',
      width: 40,
      height: 30,
      pages: 3,
      thumb: expect.any(Number),
    });
    expect(asked.at(-1)).toMatchObject({
      path: `/internal/files/${ID}`,
      body: { file: { width: 40 } },
    });
    const shown = await card();
    expect(shown.headers.get('content-type')).toBe('image/webp');
    expect(shown.headers.get('x-content-type-options')).toBe('nosniff');
    expect(shown.headers.get('content-security-policy')).toContain('sandbox');
    // The file is as it was.
    expect(new Uint8Array(await (await read(await url())).arrayBuffer())).toEqual(PNG);
  });

  it('is taken only from an Editor, only as a small picture', async () => {
    expect((await thumb(text('<svg onload=alert(1)>'))).status).toBe(415);
    expect((await thumb(GIF)).status).toBe(415);
    expect((await thumb(new Uint8Array(600 * 1024))).status).toBe(413);
    level = 'view';
    expect((await thumb(WEBP)).status).toBe(403);
    level = null;
    expect((await thumb(WEBP)).status).toBe(404);
    expect(db.objects.size).toBe(1);
  });

  it('may be left out, what was measured kept all the same', async () => {
    const res = await thumb(new Uint8Array(0), 'durationMs=61000');
    expect(((await res.json()) as { file: object }).file).toEqual({
      size: PNG.length,
      group: 'image',
      durationMs: 61_000,
    });
  });
});

describe('the index’s own calls', () => {
  const internal = (method: string, path: string, key = KEY, body?: unknown) =>
    worker.fetch(
      new Request(`https://media/api/media/internal/files/${path}`, {
        method,
        headers: { authorization: `Bearer ${key}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      db.env,
    );
  const to = { space: 'team_b', uploader: 'user_bea', name: 'Copy.png' };
  beforeEach(async () => {
    await put(PNG);
  });

  it('are refused without the key', async () => {
    expect((await internal('DELETE', ID, 'wrong')).status).toBe(401);
    expect((await internal('POST', `${ID}/copy-to/${OTHER}`, 'wrong', to)).status).toBe(401);
    expect(rows()).toHaveLength(1);
  });

  it('copy a file to another space, where there is room', async () => {
    expect((await internal('POST', `${ID}/copy-to/${OTHER}`, KEY, to)).status).toBe(200);
    expect(rows()).toHaveLength(2);
    expect(rows().find((r) => r.id === OTHER)).toMatchObject({
      owner: 'team:team_b',
      uploader: 'user_bea',
      state: 'stored',
      content_type: 'image/png',
      byte_size: PNG.length,
    });
    expect(db.objects.size).toBe(2);
    db.env.IMAGE_MAX_BYTES_PER_OWNER = String(PNG.length);
    const full = await internal('POST', `${ID}/copy-to/${ID.replace('0', '2')}`, KEY, to);
    expect(await error(full)).toMatchObject({ status: 403, error: 'gallery_full' });
  });

  it('leave nothing of a copy that fails', async () => {
    db.objects.clear();
    expect((await internal('POST', `${ID}/copy-to/${OTHER}`, KEY, to)).status).toBe(502);
    expect(rows()).toHaveLength(1);
    expect((await internal('POST', `${OTHER}/copy-to/${ID}`, KEY, to)).status).toBe(404);
    expect((await internal('POST', `${ID}/copy-to/${OTHER}`, KEY, { space: 'a b' })).status).toBe(
      400,
    );
  });

  it('drop a file once, and again', async () => {
    expect((await internal('DELETE', ID)).status).toBe(200);
    expect(db.objects.size).toBe(0);
    expect((await internal('DELETE', ID)).status).toBe(200);
  });
});

describe('at one moment', () => {
  const DAY = 24 * 60 * 60 * 1000;

  it('the daily run never clears a file whose item is being made again', async () => {
    // The daily run needs accounts' door too.
    Object.assign(db.env, {
      ACCOUNTS_KEY_MEDIA: 'a',
      MEDIA_KEY_ACCOUNTS: 'a',
      ACCOUNTS: { fetch: async () => Response.json({}) },
    });
    index = (ask) => (ask.path === '/internal/files' ? new Response('{}', { status: 503 }) : null);
    expect((await put(PNG)).status).toBe(503);
    db.sql.prepare('UPDATE files SET created_at = created_at - ?').run(2 * DAY);
    // The index is asked and has no such item; the upload is sent again before the run goes on.
    let again: Response | null = null;
    let asking = false;
    const plain = db.env.INDEX!.fetch.bind(db.env.INDEX);
    db.env.INDEX = {
      fetch: async (url: string, init: RequestInit) => {
        if (url.endsWith('/internal/item-teams') && !asking) {
          asking = true;
          index = () => null;
          const claimed = put(PNG);
          again = await claimed;
          db.sql.prepare("UPDATE files SET state = 'stored'").run();
          return Response.json({ items: [] });
        }
        return plain(url, init);
      },
    } as unknown as Fetcher;
    await filesDaily(db.env);
    expect(asking).toBe(true);
    expect(again!.status).toBe(201);
    expect(rows()).toHaveLength(1);
    expect(db.objects.size).toBe(1);
  });

  it('uploads too slow to keep their room are refused it when others have it', async () => {
    const gallery = await galleryNamed(db.env, `team:${SPACE}`);
    const file = (id: string) => ({
      id,
      uploader: 'user_ada',
      byte_size: 50,
      name: 'a',
      folder_id: null,
      meta: {},
    });
    const now = Date.now();
    const slow = await reserve(db.env, file('slow'), gallery, 50, now - UPLOAD_HOLD_MS - 1);
    const quick = await reserve(db.env, file('quick'), gallery, 50, now);
    const as = { contentType: 'application/pdf', group: 'pdf' as const, size: 50 };
    expect(await markStored(db.env, 'quick', quick!, as, gallery, 50)).toBe('stored');
    expect(await markStored(db.env, 'slow', slow!, as, gallery, 50)).toBe('full');
    expect(await markStored(db.env, 'quick', quick!, as, gallery, 50)).toBe('replaced');
    expect(await fileBytesOf(db.env, gallery)).toBe(50);
    // Where there is room still, slow is no matter.
    expect(await markStored(db.env, 'slow', slow!, as, gallery, 100)).toBe('stored');
  });
});
