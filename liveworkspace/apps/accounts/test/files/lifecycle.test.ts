// An uploaded file's bytes follow its item through everything (liveworkspace/docs/specs/006-media/files.md "Following the
// item"), over the real accounts, index and media services: after each, whose File Storage it counts against, that its
// bytes are there while its item is and gone once it is, and that nothing is left behind.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { continuePurges } from '../../../index/src/account-purge';
import { sweepDeletedTeams } from '../../../index/src/deleted-teams';
import { drainTombstones, sweep } from '../../../index/src/purge';
import media from '../../../media/src/index';
import { filesDaily } from '../../../media/src/files/follow';
import { sweepUnusedImages } from '../../../media/src/retention';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import { indexPurgeConfig, retryPendingPurges } from '../../src/index-purge.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { tellWaitingOwnSpaces } from '../../src/own-spaces/tell.ts';
import { ADA, BEA, ownSpaceStack, PEOPLE, SPACE, type Stack, type Who } from '../own-space/kit.ts';

const BASE = 'https://liveworkspace.app';
const DAY = 24 * 60 * 60 * 1000;
const OWN = `team:${SPACE}`;

let s: Stack;
beforeEach(async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
  s = await ownSpaceStack({ files: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const text = (value: string) => new TextEncoder().encode(value);
const put = async (
  who: Who,
  id: string,
  bytes: Uint8Array<ArrayBuffer>,
  query: Record<string, string>,
  door = '',
) => {
  const res = await media.fetch(
    new Request(`${BASE}/api/previews/files/${id}${door}?${new URLSearchParams(query)}`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${await s.token(who)}`,
        'content-length': String(bytes.byteLength),
      },
      body: bytes,
    }),
    s.pics.env,
  );
  await s.settle();
  return { status: res.status, body: (await res.json()) as Record<string, never> };
};
let n = 0;
const uploads = async (who: Who, place: Record<string, string> = {}, name = `f${++n}.txt`) => {
  const id = crypto.randomUUID();
  const res = await put(who, id, text(`bytes of ${name}`), { name, ...place });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return id;
};
/** What reading its bytes answers: them, or the refusal's status. */
const bytesFor = async (who: Who, id: string): Promise<string | number> => {
  const res = await media.fetch(
    new Request(`${BASE}/api/previews/files/${id}/content`, {
      headers: { authorization: `Bearer ${await s.token(who)}` },
    }),
    s.pics.env,
  );
  return res.ok ? res.text() : res.status;
};
type FileRow = { id: string; owner: string; state: string; storage_key: string };
const files = () =>
  s.pics.sql
    .prepare('SELECT id, owner, state, storage_key FROM files ORDER BY created_at, id')
    .all() as FileRow[];
const ownerOf = (id: string) => files().find((f) => f.id === id)?.owner;
/** Every file's row has its bytes, every byte a row, and each row an item. */
const whole = () => {
  const keys = files().map((f) => f.storage_key);
  expect([...s.pics.objects.keys()].filter((k) => !k.endsWith('.thumb')).sort()).toEqual(
    keys.sort(),
  );
  const items = (
    s.idx.sql.prepare("SELECT id FROM items WHERE kind = 'file' ORDER BY id").all() as {
      id: string;
    }[]
  ).map((i) => i.id);
  expect(
    files()
      .map((f) => f.id)
      .sort(),
  ).toEqual(items);
  expect(s.pics.sql.prepare('SELECT COUNT(*) AS n FROM file_drops').get()).toEqual({ n: 0 });
};
const team = async (who: Who, name: string) =>
  String((await s.asks(who, 'POST', '/teams', { name, onItsOwn: true })).body['id']);
const does = async (who: Who, method: string, path: string, body?: unknown) =>
  s.opens(await s.token(who), method, path, body);
const cronsRun = async () => {
  for (let i = 0; i < 3; i++) {
    await tellWaitingOwnSpaces(s.db, callOwnSpace(s.accounts));
    await sweepDeletedTeams(s.idx.env, s.now());
    await drainTombstones(s.idx.env, {}, s.now());
    s.later(15 * 60_000);
  }
};

describe('a file’s bytes', () => {
  it('count against the space it is put in, and go to the one it is moved to', async () => {
    const works = await team('ada', 'Works');
    const id = await uploads('ada');
    expect(ownerOf(id)).toBe(OWN);
    whole();
    expect((await does('ada', 'PATCH', `/items/${id}`, { teamId: works })).status).toBe(200);
    expect(ownerOf(id)).toBe(`team:${works}`);
    // And home again.
    expect((await does('ada', 'PATCH', `/items/${id}`, { teamId: null })).status).toBe(200);
    expect(ownerOf(id)).toBe(OWN);
    expect(await bytesFor('ada', id)).toMatch(/^bytes of/);
    whole();
  });

  it('go with a folder moved to another space', async () => {
    const works = await team('ada', 'Works');
    const folder = (await does('ada', 'POST', '/folders', { name: 'Site', teamId: null })).body
      .folder;
    const id = await uploads('ada', { folderId: folder.id });
    const moved = await does('ada', 'PATCH', `/folders/${folder.id}`, { teamId: works });
    expect(moved.status, JSON.stringify(moved.body)).toBe(200);
    expect(ownerOf(id)).toBe(`team:${works}`);
    whole();
  });

  it('are put right by the daily run when the word of a move never came', async () => {
    const works = await team('ada', 'Works');
    const id = await uploads('ada');
    s.pics.sql.prepare('UPDATE files SET owner = ?').run('team:elsewhere');
    s.idx.sql.prepare('UPDATE items SET team_id = ?, scope = ?').run(works, `t:${works}`);
    await filesDaily(s.pics.env, s.now());
    expect(ownerOf(id)).toBe(`team:${works}`);
  });

  it('are copied for a copy, which outlives the original', async () => {
    const id = await uploads('ada', {}, 'Plan.txt');
    const copied = await does('ada', 'POST', `/items/${id}/copy`, {});
    expect(copied.status, JSON.stringify(copied.body)).toBe(201);
    expect(copied.body.item.title).toBe('Plan (1).txt');
    whole();
    expect((await does('ada', 'DELETE', `/items/${id}?permanent=true`)).status).toBe(204);
    whole();
    expect(await bytesFor('ada', copied.body.item.id)).toBe('bytes of Plan.txt');
    expect(await bytesFor('ada', id)).toBe(404);
  });

  it('stay through the Trash, come back restored, and go when it is purged', async () => {
    const id = await uploads('ada');
    expect((await does('ada', 'DELETE', `/items/${id}`)).status).toBe(204);
    whole();
    expect((await does('ada', 'POST', `/items/${id}/restore`, {})).status).toBe(200);
    expect(await bytesFor('ada', id)).toMatch(/^bytes of/);
    await does('ada', 'DELETE', `/items/${id}`);
    s.later(31 * DAY);
    await sweep(s.idx.env, s.now());
    expect(files()).toEqual([]);
    whole();
  });

  it('wait for a purge media could not take, and go at the next', async () => {
    const id = await uploads('ada');
    const bucket = s.pics.env.MEDIA;
    s.pics.env.MEDIA = undefined;
    await does('ada', 'DELETE', `/items/${id}?permanent=true`);
    expect(files()).toHaveLength(1);
    s.pics.env.MEDIA = bucket;
    await drainTombstones(s.idx.env, {}, s.now());
    expect(files()).toEqual([]);
    whole();
  });

  it('wait for the bucket, when its delete fails', async () => {
    const id = await uploads('ada');
    const bucket = s.pics.env.MEDIA!;
    const fails = vi.spyOn(bucket, 'delete').mockRejectedValueOnce(new Error('R2'));
    await does('ada', 'DELETE', `/items/${id}?permanent=true`);
    expect(fails).toHaveBeenCalled();
    expect(files()).toEqual([]);
    expect(s.pics.objects.size).toBe(1);
    s.later(DAY);
    await filesDaily(s.pics.env, s.now());
    expect(s.pics.objects.size).toBe(0);
    whole();
  });
});

describe('a My Work', () => {
  it('keeps its files and their storage converted, and put back', async () => {
    const id = await uploads('ada');
    await s.converts();
    expect(ownerOf(id)).toBe(OWN);
    const after = await uploads('ada');
    expect(ownerOf(after)).toBe(OWN);
    for (const file of [id, after]) expect(await bytesFor('ada', file)).toMatch(/^bytes of/);
    s.queue('put_back');
    await s.run();
    await filesDaily(s.pics.env, s.now());
    for (const file of [id, after]) {
      expect(ownerOf(file)).toBe(OWN);
      expect(await bytesFor('ada', file)).toMatch(/^bytes of/);
    }
    whole();
  });

  it('ended with its files moved sends them on, and ended for good drops only its person’s', async () => {
    await s.converts();
    await s.joins('bea', SPACE, 'ada', 'admin');
    const hers = await uploads('ada');
    const beas = await uploads('bea', { teamId: SPACE });
    const works = await team('ada', 'Works');
    expect(
      (await s.asks('ada', 'DELETE', `/teams/${SPACE}`, { files: 'move', to: works })).status,
    ).toBe(200);
    await cronsRun();
    expect(ownerOf(hers)).toBe(`team:${works}`);
    expect(ownerOf(beas)).not.toBe(OWN);
    expect(await bytesFor('bea', beas)).toMatch(/^bytes of/);
    expect(await bytesFor('bea', hers)).toBe(404);
    whole();
  });

  it('ended with its files deleted for good leaves none of them', async () => {
    await s.converts();
    await s.joins('bea', SPACE, 'ada', 'admin');
    const hers = await uploads('ada');
    const beas = await uploads('bea', { teamId: SPACE });
    await team('ada', 'Works');
    const ended = await s.asks('ada', 'DELETE', `/teams/${SPACE}`, { files: 'delete', count: 1 });
    expect(ended.status, JSON.stringify(ended.body)).toBe(200);
    await cronsRun();
    expect(files().map((f) => f.id)).toEqual([beas]);
    expect(await bytesFor('ada', hers)).toBe(404);
    expect(await bytesFor('bea', beas)).toMatch(/^bytes of/);
    whole();
  });
});

describe('an account that closes', () => {
  it('takes its own files, and leaves those in a space that lives on', async () => {
    const works = await team('bea', 'Works');
    await s.joins('ada', works, 'bea');
    const own = await uploads('ada');
    const shared = await uploads('ada', { teamId: works });
    await storeDeletionCode(s.db, PEOPLE.ada.id, '123456');
    expect((await s.asks('ada', 'POST', '/close', { code: '123456' })).status).toBe(200);
    await retryPendingPurges(s.db, indexPurgeConfig(s.accounts));
    for (let i = 0; i < 3; i++) {
      await continuePurges(s.idx.env, s.now());
      await drainTombstones(s.idx.env, {}, s.now());
      s.later(61 * 60_000);
    }
    expect(files().map((f) => f.id)).toEqual([shared]);
    expect(own).not.toBe(shared);
    expect(await bytesFor('bea', shared)).toMatch(/^bytes of/);
    whole();
  });
});

describe('the daily runs', () => {
  it('never touch a file, whether or not anything places it, however old', async () => {
    // Every app has said what it places, and none of it is this file: what the unused-image sweep deletes a picture for.
    s.pics.sql.exec(
      'INSERT INTO ref_sync (app, completed_at) SELECT value, 1 FROM json_each(\'["livediagram.app","livedesign.app"]\')',
    );
    s.picture('unplaced');
    s.pics.objects.set('unplaced', { bytes: text('x') });
    const id = await uploads('ada', {}, 'Photo.png');
    s.later(400 * DAY);
    await media.scheduled!({} as ScheduledController, s.pics.env, {} as ExecutionContext);
    expect(await sweepUnusedImages(s.pics.env, s.now())).toBe(0);
    // The picture went, so the sweep ran; the file is as it was.
    expect(s.pics.objects.has('unplaced')).toBe(false);
    expect(await bytesFor('ada', id)).toBe('bytes of Photo.png');
    whole();
  });

  it('clear an upload whose item was never made, and keep one whose answer was lost', async () => {
    const kept = await uploads('ada');
    s.pics.sql.prepare("UPDATE files SET state = 'stored' WHERE id = ?").run(kept);
    const index = s.pics.env.INDEX;
    const lost = crypto.randomUUID();
    s.pics.env.INDEX = {
      fetch: async (url: string, init?: RequestInit) => {
        if (String(url).endsWith('/internal/files')) throw new Error('lost');
        return index!.fetch(url, init);
      },
    } as unknown as Fetcher;
    expect((await put('ada', lost, text('abc'), { name: 'a.txt' })).status).toBe(503);
    s.pics.env.INDEX = index;
    expect(files()).toHaveLength(2);
    // Not yet: a tab still open may send it again.
    await filesDaily(s.pics.env, s.now());
    expect(files()).toHaveLength(2);
    s.later(2 * DAY);
    await filesDaily(s.pics.env, s.now());
    expect(files()).toMatchObject([{ id: kept, state: 'kept' }]);
    whole();
  });

  it('change nothing while the index does not answer', async () => {
    const id = await uploads('ada');
    s.pics.sql.prepare("UPDATE files SET state = 'stored'").run();
    s.pics.env.INDEX = {
      fetch: async () => new Response(null, { status: 503 }),
    } as unknown as Fetcher;
    s.later(3 * DAY);
    await filesDaily(s.pics.env, s.now());
    expect(files()).toMatchObject([{ id, owner: OWN, state: 'stored' }]);
  });
});

describe('the same upload sent again', () => {
  it('makes one file, whether the last try was whole, lost or broken off', async () => {
    const id = crypto.randomUUID();
    const first = await put('ada', id, text('abc'), { name: 'a.txt' });
    const again = await put('ada', id, text('abc'), { name: 'a.txt' });
    expect([first.status, again.status]).toEqual([201, 201]);
    expect((again.body as { item: { id: string } }).item.id).toBe(id);
    // Somebody else's id is nobody's to send to.
    expect((await put('bea', id, text('abc'), { name: 'a.txt' })).status).toBe(409);
    expect(files()).toHaveLength(1);
    whole();
  });

  it('keeps two of one name sent at one moment apart', async () => {
    const ids = [1, 2, 3].map(() => crypto.randomUUID());
    const sent = await Promise.all(
      ids.map((id) => put('ada', id, text('x'), { name: 'Same.pdf' })),
    );
    expect(sent.map((r) => (r.body as { item: { title: string } }).item.title).sort()).toEqual([
      'Same (1).pdf',
      'Same (2).pdf',
      'Same.pdf',
    ]);
    whole();
  });
});

describe('who reads the bytes', () => {
  it('is checked at every read of an address, and stops with their access', async () => {
    const works = await team('ada', 'Works');
    await s.joins('bea', works, 'ada');
    const id = await uploads('ada', { teamId: works });
    const ticket = async (who: Who, headers: Record<string, string> = {}) => {
      const res = await media.fetch(
        new Request(`${BASE}/api/previews/files/${id}/ticket`, {
          method: 'POST',
          headers: { authorization: `Bearer ${await s.token(who)}`, ...headers },
        }),
        s.pics.env,
      );
      return ((await res.json()) as { url: string }).url;
    };
    const opens = async (url: string) =>
      (await media.fetch(new Request(`${BASE}${url}`), s.pics.env)).status;
    const beas = await ticket('bea');
    expect(await opens(beas)).toBe(200);
    expect(
      (await s.asks('ada', 'DELETE', `/teams/${works}/members/${s.memberId('bea', works)}`)).status,
    ).toBe(200);
    s.later(60_000);
    expect(await opens(beas)).toBe(404);
    // Through a link: while the link lives, and no longer.
    const link = (await does('ada', 'POST', `/items/${id}/share`, { level: 'view' })).body.link;
    const through = await ticket('bea', { 'x-share-code': link.code });
    expect(await opens(through)).toBe(200);
    expect(
      (await does('ada', 'PUT', `/items/${id}/share-password`, { password: 'open sesame' })).status,
    ).toBeLessThan(300);
    expect(await opens(through)).toBe(404);
    const behind = await ticket('bea', {
      'x-share-code': link.code,
      'x-share-password': 'open sesame',
    });
    expect(await opens(behind)).toBe(200);
    await does('ada', 'DELETE', `/share/${link.code}`);
    expect(await opens(behind)).toBe(404);
    // And never one file's address for another's.
    const other = await uploads('ada', { teamId: works });
    expect(await opens((await ticket('ada')).replace(id, other))).toBe(403);
    expect([ADA, BEA]).toHaveLength(2);
  });
});
