// The Library over HTTP (liveworkspace/docs/specs/006-media/libraries.md): who may save, place and tidy (Personal is its
// owner's, a team's members add, its admins tidy), kinds an app lacks, pictures copied under the team's grant, the old
// shape libraries read in place and copied on first write, and an owner's items through merge and delete.
import {
  LIBRARY_ITEMS_PER_SCOPE_MAX,
  type LibraryItemSummary,
  type LibraryListResponse,
  type LibraryPlaceResponse,
  type MediaUploadResponse,
  type MediaUsageResponse,
} from '@liveworkspace/media';
import { SHARP_MARK, SHARP_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import type { Env } from '../env';
import { testDb, type TestDb } from '../test-sqlite-d1';

const BASE = 'https://liveworkspace.app/api/media';

let db: TestDb;
beforeEach(() => {
  db = testDb();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const call = (path: string, init: RequestInit = {}, env: Env = db.env) =>
  worker.fetch(new Request(`${BASE}${path}`, init), env);

const asDiagram = (path: string, init: RequestInit = {}, env?: Env) =>
  call(
    path,
    {
      ...init,
      headers: {
        Authorization: 'Bearer ld-key',
        'X-Media-App': 'livediagram.app',
        ...init.headers,
      },
    },
    env,
  );

type Team = { id: string; name: string; role: 'admin' | 'member' };
const ADMIN: Team = { id: 'team_1', name: 'Platform', role: 'admin' };
const MEMBER: Team = { id: 'team_1', name: 'Platform', role: 'member' };
const actor = (owner: string, teams: Team[] = []) => ({ owner, teams });

const lib = (route: string, body: Record<string, unknown>, env?: Env) =>
  asDiagram(
    `/app/library/${route}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    env,
  );

const BOX = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 40, height: 20 };

const saved = async (body: Record<string, unknown>) => {
  const res = await lib('save', {
    title: 'Box',
    folder: '',
    width: 40,
    height: 20,
    elements: [BOX],
    preview: '<svg/>',
    ...body,
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { item: LibraryItemSummary }).item;
};

const listed = async (body: Record<string, unknown>) => {
  const res = await lib('list', body);
  expect(res.status).toBe(200);
  return (await res.json()) as LibraryListResponse;
};

const png = (seed: number) =>
  new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...Array.from({ length: 32 }, (_, i) => (seed + i) % 256),
  ]);

const uploaded = async (owner: string, bytes: Uint8Array) => {
  const res = await asDiagram(`/app/images?owner=${encodeURIComponent(owner)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(bytes.byteLength),
      'X-Image-Width': '40',
      'X-Image-Height': '30',
    },
    body: bytes,
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as MediaUploadResponse).image;
};

const galleryOf = (owner: string) =>
  db.sql.prepare('SELECT id FROM images WHERE owner = ?').all(owner) as { id: string }[];

// live-embeds.md "The snapshot picture": a file embedded in a saved piece keeps its link and name, never its picture.
describe('a file embedded in a saved item', () => {
  const EMBED = {
    id: 'e',
    type: 'video',
    liveItem: { app: 'liveplanner', itemId: 'p1' },
    liveName: 'Roadmap',
  };
  const team = { actor: actor('user_m', [MEMBER]) };

  it('is saved and placed without its picture', async () => {
    const item = await saved({
      ...team,
      scope: 'team',
      teamId: 'team_1',
      elements: [BOX, { ...EMBED, livePoster: SHARP_PICTURE }],
    });
    expect(item.preview).toBe('<svg/>');
    const row = db.sql.prepare('SELECT elements FROM library_items').get()!;
    expect(JSON.parse(String(row.elements))).toEqual([BOX, EMBED]);
    const placed = await lib('place', { ...team, id: item.id });
    expect(((await placed.json()) as LibraryPlaceResponse).elements).toEqual([BOX, EMBED]);
  });

  it('reads the same from an item saved before, whose drawing held the picture too', async () => {
    const item = await saved({ ...team, scope: 'team', teamId: 'team_1' });
    db.sql
      .prepare('UPDATE library_items SET elements = ?, preview = ?')
      .run(
        JSON.stringify([{ ...EMBED, livePoster: SHARP_PICTURE }]),
        `<svg><image href="${SHARP_PICTURE}"/></svg>`,
      );
    const list = await (await lib('list', team)).text();
    expect(list).toContain(item.id);
    expect(list).not.toContain(SHARP_MARK);
    expect(await (await lib('place', { ...team, id: item.id })).text()).not.toContain(SHARP_MARK);
    const renamed = await lib('rename', {
      actor: actor('user_m', [ADMIN]),
      id: item.id,
      title: 'Again',
    });
    expect(renamed.status).toBe(200);
    expect(await renamed.text()).not.toContain(SHARP_MARK);
  });
});

describe('who may do what', () => {
  it('keeps Personal its owner’s alone', async () => {
    const item = await saved({ actor: actor('user_a'), scope: 'personal' });
    expect((await listed({ actor: actor('user_a') })).items.map((i) => i.id)).toEqual([item.id]);
    expect((await listed({ actor: actor('user_b') })).items).toEqual([]);
    expect((await lib('place', { actor: actor('user_b'), id: item.id })).status).toBe(404);
    expect(
      (await lib('rename', { actor: actor('user_b'), id: item.id, title: 'Mine' })).status,
    ).toBe(404);
    expect((await lib('delete', { actor: actor('user_b'), id: item.id })).status).toBe(404);
    const renamed = await lib('rename', { actor: actor('user_a'), id: item.id, title: 'Mine' });
    expect(((await renamed.json()) as { item: LibraryItemSummary }).item.title).toBe('Mine');
  });

  it('lets every member save to and place from the team, and only its admins tidy', async () => {
    const item = await saved({
      actor: actor('user_m', [MEMBER]),
      scope: 'team',
      teamId: 'team_1',
      folder: 'Logos',
    });
    expect(item.scope).toBe('team');
    const list = await listed({ actor: actor('user_m', [MEMBER]) });
    expect(list.items.map((i) => i.id)).toEqual([item.id]);
    expect(list.teams).toEqual([MEMBER]);
    expect((await lib('place', { actor: actor('user_m', [MEMBER]), id: item.id })).status).toBe(
      200,
    );

    const member = actor('user_m', [MEMBER]);
    expect(await (await lib('rename', { actor: member, id: item.id, title: 'X' })).json()).toEqual({
      error: 'admin_only',
    });
    expect((await lib('delete', { actor: member, id: item.id })).status).toBe(403);
    const folder = { actor: member, scope: 'team', teamId: 'team_1', from: 'Logos', to: 'Marks' };
    expect((await lib('rename-folder', folder)).status).toBe(403);

    const admin = actor('user_x', [ADMIN]);
    expect((await lib('rename-folder', { ...folder, actor: admin })).status).toBe(200);
    expect((await listed({ actor: admin })).items[0]!.folder).toBe('Marks');
    expect((await lib('delete', { actor: admin, id: item.id })).status).toBe(200);
    expect((await listed({ actor: admin })).items).toEqual([]);
  });

  it('answers a team the caller is not in as missing', async () => {
    const res = await lib('save', {
      actor: actor('user_a'),
      scope: 'team',
      teamId: 'team_1',
      title: 'Box',
      folder: '',
      width: 40,
      height: 20,
      elements: [BOX],
    });
    expect(res.status).toBe(404);
    const item = await saved({ actor: actor('user_m', [MEMBER]), scope: 'team', teamId: 'team_1' });
    expect((await lib('place', { actor: actor('user_out'), id: item.id })).status).toBe(404);
  });

  it('refuses a malformed body, scope, title, folder, size or element list', async () => {
    const base = {
      actor: actor('user_a'),
      scope: 'personal',
      title: 'Box',
      folder: '',
      width: 40,
      height: 20,
      elements: [BOX],
    };
    expect((await lib('save', { ...base, actor: { owner: 'user_a' } })).status).toBe(400);
    expect(await (await lib('save', { ...base, scope: 'everyone' })).json()).toEqual({
      error: 'invalid_scope',
    });
    expect(await (await lib('save', { ...base, title: '   ' })).json()).toEqual({
      error: 'invalid_title',
    });
    expect(await (await lib('save', { ...base, folder: 'x'.repeat(81) })).json()).toEqual({
      error: 'invalid_folder',
    });
    expect(await (await lib('save', { ...base, width: -1 })).json()).toEqual({
      error: 'invalid_size',
    });
    expect(await (await lib('save', { ...base, elements: [] })).json()).toEqual({
      error: 'invalid_elements',
    });
    const big = { ...BOX, label: 'x'.repeat(300_000) };
    expect((await lib('save', { ...base, elements: [big] })).status).toBe(413);
    expect((await lib('nothing', base)).status).toBe(404);
  });
});

describe('kinds an app lacks', () => {
  it('leaves out items using a kind the caller can’t draw, and counts them', async () => {
    await saved({ actor: actor('user_a'), scope: 'personal' });
    await saved({
      actor: actor('user_a'),
      scope: 'personal',
      elements: [{ id: 'e', type: 'event-note', x: 0, y: 0, width: 10, height: 10 }],
    });
    const list = await listed({ actor: actor('user_a'), kinds: ['shape', 'arrow'] });
    expect(list.items.map((i) => i.kinds)).toEqual([['shape']]);
    expect(list.hidden).toBe(1);
    expect((await listed({ actor: actor('user_a') })).hidden).toBe(0);
  });
});

describe('pictures', () => {
  it('copies the saver’s picture into the team’s gallery, and into the placer’s on place', async () => {
    const image = await uploaded('user_m', png(1));
    const item = await saved({
      actor: actor('user_m', [MEMBER]),
      scope: 'team',
      teamId: 'team_1',
      elements: [{ id: 'i', type: 'image', imageId: image.id, x: 0, y: 0, width: 40, height: 30 }],
    });
    const team = galleryOf('team:team_1');
    expect(team).toHaveLength(1);
    expect(team[0]!.id).not.toBe(image.id);

    const placed = await lib('place', { actor: actor('user_p', [MEMBER]), id: item.id });
    const body = (await placed.json()) as LibraryPlaceResponse;
    const mine = galleryOf('user_p');
    expect(mine).toHaveLength(1);
    expect((body.elements[0] as { imageId: string }).imageId).toBe(mine[0]!.id);
    // A second place reuses the copy (deduped by its bytes).
    await lib('place', { actor: actor('user_p', [MEMBER]), id: item.id });
    expect(galleryOf('user_p')).toHaveLength(1);
  });

  it('counts a picture only a Library item holds as used, apart from the documents placing it', async () => {
    const held = await uploaded('user_u', png(3));
    const loose = await uploaded('user_u', png(4));
    const item = await saved({
      actor: actor('user_u'),
      scope: 'personal',
      elements: [{ id: 'i', type: 'image', imageId: held.id, x: 0, y: 0, width: 40, height: 30 }],
    });
    const usage = async () =>
      (await (await asDiagram('/app/usage?owner=user_u')).json()) as MediaUsageResponse;
    expect(await usage()).toEqual({ usage: {}, library: [held.id] });
    expect((await usage()).library).not.toContain(loose.id);
    // Deleting the item lets the picture go.
    await lib('delete', { actor: actor('user_u'), id: item.id });
    expect(await usage()).toEqual({ usage: {}, library: [] });
  });

  it('keeps a Personal item naming the owner’s own picture, copying nothing', async () => {
    const image = await uploaded('user_a', png(2));
    await saved({
      actor: actor('user_a'),
      scope: 'personal',
      elements: [{ id: 'i', type: 'image', imageId: image.id, x: 0, y: 0, width: 40, height: 30 }],
    });
    expect(galleryOf('user_a')).toHaveLength(1);
  });
});

describe('the old shape libraries, read in place', () => {
  const LEGACY = {
    libraries: [
      {
        id: 'L1',
        name: 'AWS',
        createdAt: 1,
        updatedAt: 2,
        items: [
          { id: 'i1', title: 'Lambda', width: 40, height: 20, elements: [BOX], preview: '<svg/>' },
          { id: 'i2', title: 'S3', width: 40, height: 20, elements: [BOX], preview: null },
        ],
      },
    ],
  };
  const withHuddle = () => ({
    ...db.env,
    MEDIA_KEY_LIVEHUDDLE: 'lh-key',
    APP_ORIGIN_LIVEHUDDLE: 'https://www.livehuddle.app',
  });

  it('lists another app’s shape libraries in Personal, and copies one whole on its first tidy', async () => {
    const env = withHuddle();
    const door = vi.fn(async () => Response.json(LEGACY));
    vi.stubGlobal('fetch', door);
    const first = (await (
      await lib('list', { actor: actor('user_a') }, env)
    ).json()) as LibraryListResponse;
    expect(first.items.map((i) => [i.title, i.folder])).toEqual([
      ['Lambda', 'AWS'],
      ['S3', 'AWS'],
    ]);
    expect(first.legacy).toEqual({ unavailable: [], copied: [], writable: true });
    expect(door).toHaveBeenCalledTimes(1);
    expect(String((door.mock.calls[0] as unknown[])[0])).toContain(
      '/api/internal/shape-libraries?owner=user_a',
    );

    const placed = await lib('place', { actor: actor('user_a'), id: first.items[0]!.id }, env);
    expect(((await placed.json()) as LibraryPlaceResponse).elements).toEqual([BOX]);

    // The first rename copies the whole library, and the copy is what lists from then on.
    const renamed = await lib(
      'rename',
      { actor: actor('user_a'), id: first.items[1]!.id, title: 'Bucket' },
      env,
    );
    expect(renamed.status).toBe(200);
    const after = (await (
      await lib('list', { actor: actor('user_a') }, env)
    ).json()) as LibraryListResponse;
    expect(after.items.map((i) => i.title).sort()).toEqual(['Bucket', 'Lambda']);
    expect(after.items.every((i) => !i.id.startsWith('legacy~'))).toBe(true);
  });

  it('copies a shape library once, whatever is sent twice or at the same moment', async () => {
    const env = withHuddle();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(LEGACY)),
    );
    const list = async () =>
      (await (await lib('list', { actor: actor('user_a') }, env)).json()) as LibraryListResponse;
    const [lambda, s3] = (await list()).items.map((i) => i.id);
    const remove = (id: string) => lib('delete', { actor: actor('user_a'), id }, env);
    const answers = await Promise.all([
      remove(lambda!),
      lib('rename', { actor: actor('user_a'), id: s3!, title: 'Bucket' }, env),
    ]);
    expect(answers.map((r) => r.status)).toEqual([200, 200]);
    expect((await list()).items.map((i) => i.title)).toEqual(['Bucket']);
    // The delete again, its first answer lost: already gone, and nothing comes back.
    expect((await remove(lambda!)).status).toBe(404);
    expect((await list()).items.map((i) => i.title)).toEqual(['Bucket']);
  });

  it('answers a rename whose item is deleted meanwhile as missing', async () => {
    const item = await saved({ actor: actor('user_a'), scope: 'personal' });
    const prepare = db.env.MEDIA_DB.prepare.bind(db.env.MEDIA_DB);
    vi.spyOn(db.env.MEDIA_DB, 'prepare').mockImplementation((sql) => {
      if (sql.startsWith('UPDATE library_items SET title')) {
        db.sql.prepare('DELETE FROM library_items').run();
      }
      return prepare(sql);
    });
    const res = await lib('rename', { actor: actor('user_a'), id: item.id, title: 'Late' });
    expect(res.status).toBe(404);
  });

  it('still lists a shape library whose copy lost its room to a save made meanwhile', async () => {
    const env = withHuddle();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(LEGACY)),
    );
    const list = async () =>
      (
        (await (await lib('list', { actor: actor('user_a') }, env)).json()) as LibraryListResponse
      ).items.map((i) => i.title);
    expect(await list()).toEqual(['Lambda', 'S3']);
    // The copy counts the scope, then another save takes the last places before its batch.
    const first = db.env.MEDIA_DB.batch.bind(db.env.MEDIA_DB);
    const batch = vi.spyOn(db.env.MEDIA_DB, 'batch').mockImplementationOnce(async (statements) => {
      await db.env.MEDIA_DB.prepare(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
         INSERT INTO library_items (id, scope, scope_id, folder, title, width, height, kinds, elements, images, app,
           created_by, created_at, updated_at)
         SELECT 'full' || i, 'personal', 'user_a', '', 'Full', 1, 1, '[]', '[]', '[]', 'livediagram.app', 'user_a', 1, 1
           FROM n`,
      )
        .bind(LIBRARY_ITEMS_PER_SCOPE_MAX - 1)
        .run();
      return first(statements);
    });
    const listed = (await (
      await lib('list', { actor: actor('user_a') }, env)
    ).json()) as LibraryListResponse;
    const renamed = await lib(
      'rename',
      { actor: actor('user_a'), id: listed.items[0]!.id, title: 'Bucket' },
      env,
    );
    expect(batch).toHaveBeenCalled();
    expect(renamed.status).toBe(409);
    expect((await list()).filter((title) => title !== 'Full').sort()).toEqual(['Lambda', 'S3']);
  });

  it('never asks the caller’s own app, and reads nothing for a guest', async () => {
    const door = vi.fn(async () => Response.json(LEGACY));
    vi.stubGlobal('fetch', door);
    const env = { ...db.env, APP_ORIGIN_LIVEDIAGRAM: 'https://www.livediagram.app' };
    await lib('list', { actor: actor('user_a') }, env);
    await lib('list', { actor: actor('guest:abc') }, withHuddle());
    expect(door).not.toHaveBeenCalled();
    const guest = (await (
      await lib('list', { actor: actor('guest:abc') }, withHuddle())
    ).json()) as LibraryListResponse;
    expect(guest.legacy.writable).toBe(false);
  });

  it('reports a door that fails, and still answers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('no', { status: 500 })),
    );
    const list = (await (
      await lib('list', { actor: actor('user_a') }, withHuddle())
    ).json()) as LibraryListResponse;
    expect(list.items).toEqual([]);
    expect(list.legacy.unavailable).toEqual(['livehuddle.app']);
  });
});

describe('an owner’s items', () => {
  it('move with a guest who signs up, and go with a deleted account', async () => {
    await saved({ actor: actor('guest:abc'), scope: 'personal' });
    const merged = await asDiagram('/app/owners/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'guest:abc', to: 'user_new' }),
    });
    expect(merged.status).toBe(200);
    expect((await listed({ actor: actor('user_new') })).items).toHaveLength(1);
    const gone = await asDiagram('/app/owners/user_new', { method: 'DELETE' });
    expect(gone.status).toBeLessThan(300);
    expect((await listed({ actor: actor('user_new') })).items).toEqual([]);
  });
});
