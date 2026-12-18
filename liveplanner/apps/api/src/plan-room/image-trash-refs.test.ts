import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { recordImageGrant } from './image-grants';
import {
  LEFT_BEHIND_AGE_MS,
  LEFT_BEHIND_KEY,
  forgetImageRefs,
  noteLeftBehindImages,
  heldIdOf,
} from './image-refs';
import { IMAGE_RELEASE_GRACE_MS, releaseDueImages } from './image-release';
import { migratePlanSchema } from './plan-schema';
import { planNamespace } from './test-plan-namespace';

// What a card deleted for good leaves behind (docs/specs/026-plan/items.md "The Trash and deleting for good", "Images
// in use", Work Tracker 1904). The media service is a small working fake behind `fetch`: it keeps each id's
// references, each picture's claim (the plan it was uploaded for) and its bytes, releases a picture only when the
// claiming plan asks and no reference names it, and names a use only for an id the index knows (the plan, never
// its held id), as the Assets page's Used In does.

const PLAN = 'plan-1';
const MEDIA_URL = 'https://media.test/api/media';

let refs: Map<string, string[]>;
let stored: Map<string, string>;
let syncs: { document: string; images: string[] }[][];

beforeEach(() => {
  refs = new Map();
  stored = new Map();
  syncs = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(String(url));
      if (u.pathname.endsWith('/app/refs')) {
        const { documents: sent } = JSON.parse(init?.body as string) as {
          documents: { document: string; images: string[] }[];
        };
        syncs.push(sent);
        for (const d of sent) refs.set(d.document, d.images);
        return Response.json({ ok: true });
      }
      if (u.pathname.endsWith('/release')) {
        const id = decodeURIComponent(u.pathname.split('/').at(-2)!);
        const named = [...refs.values()].some((images) => images.includes(id));
        if (stored.get(id) === u.searchParams.get('document') && !named) {
          stored.delete(id);
          return Response.json({ released: true });
        }
        return Response.json({ released: false, reason: 'referenced' });
      }
      return Response.json({ error: 'not_found' }, { status: 404 });
    }),
  );
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pic = (id: string) => ({ id, name: `${id}.png`, size: 100, type: 'image/png' });

// The plans the Assets page names for a picture: only ids the index holds (the plan itself).
const usedIn = (id: string) =>
  [...refs.entries()]
    .filter(([doc, images]) => doc === PLAN && images.includes(id))
    .map(([d]) => d);

function plan() {
  const db: SqliteD1 = sqliteD1({ MEDIA_KEY: 'k', MEDIA_URL });
  db.sql.prepare('INSERT INTO plan (id, saved_at, created_at) VALUES (?, 1, 1)').run(PLAN);
  let key = 0;
  const card = (id: string, fields: Record<string, unknown>) => {
    key += 1;
    db.sql
      .prepare(
        `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
         VALUES (?, ?, 'task', ?, 'a', ?, 1, 1, 1, '{}', '{}')`,
      )
      .run(PLAN, id, key, JSON.stringify(fields));
  };
  const edit = (id: string, fields: Record<string, unknown>) =>
    db.sql
      .prepare('UPDATE items SET fields = ? WHERE plan_id = ? AND id = ?')
      .run(JSON.stringify(fields), PLAN, id);
  const remove = (id: string) =>
    db.sql.prepare('DELETE FROM items WHERE plan_id = ? AND id = ?').run(PLAN, id);
  // An upload for the plan: the service stores and claims it at once, and the plan records its grant.
  const upload = (id: string, at = 1) => {
    stored.set(id, PLAN);
    refs.set(PLAN, [...new Set([...(refs.get(PLAN) ?? []), id])]);
    recordImageGrant(nodeItemSql(db.sql), PLAN, id, at);
  };
  // The releases' grace runs out, and the room's alarm asks.
  const afterGrace = () => releaseDueImages(db.env, PLAN, Date.now() + IMAGE_RELEASE_GRACE_MS + 1);
  return { ...db, card, edit, remove, upload, afterGrace };
}

describe('a card in the Trash', () => {
  it('keeps its pictures for a restore, but is not a use', async () => {
    const p = plan();
    p.upload('one');
    p.card('a', { title: 'Shots', attachments: [pic('one')] });
    await p.flush();
    expect(usedIn('one')).toEqual([PLAN]);
    // Trashed: the report moves it to the plan's held id, so the service keeps it and the Assets page names
    // no use.
    p.edit('a', {
      title: 'Shots',
      attachments: [pic('one')],
      status: 'trash',
      trashedFrom: 'todo',
    });
    await p.flush();
    expect(syncs.at(-1)).toEqual([
      { document: PLAN, images: [] },
      { document: heldIdOf(PLAN), images: ['one'] },
    ]);
    expect(usedIn('one')).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 0 });
    expect(stored.has('one')).toBe(true);
    // Restored, the picture is still there and a use again.
    p.edit('a', { title: 'Shots', attachments: [pic('one')], status: 'todo' });
    await p.flush();
    expect(syncs.at(-1)).toEqual([
      { document: PLAN, images: ['one'] },
      { document: heldIdOf(PLAN), images: [] },
    ]);
    expect(usedIn('one')).toEqual([PLAN]);
    expect(stored.has('one')).toBe(true);
  });

  it('never names a picture a live card also holds under the held id', async () => {
    const p = plan();
    p.upload('shared');
    p.card('a', { attachments: [pic('shared')], status: 'trash' });
    p.card('b', { attachments: [pic('shared')] });
    await p.flush();
    expect(syncs.at(-1)).toEqual([{ document: PLAN, images: ['shared'] }]);
  });
});

describe('a card deleted for good', () => {
  it('takes its picture out of the Assets page and storage once nothing else holds it', async () => {
    const p = plan();
    p.upload('one');
    p.card('a', { attachments: [pic('one')] });
    await p.flush();
    p.edit('a', { attachments: [pic('one')], status: 'trash' });
    await p.flush();
    p.remove('a');
    await p.flush();
    expect(usedIn('one')).toEqual([]);
    expect(refs.get(heldIdOf(PLAN))).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 1 });
    expect(stored.has('one')).toBe(false);
  });

  // The owner's report: added, trashed and deleted before the plan's first report landed, the upload's claim stayed,
  // so the picture read "used in" the plan for good and its release was refused.
  it('leaves no claim behind when it all happened before the plan first reported', async () => {
    const p = plan();
    p.upload('one');
    p.card('a', { attachments: [pic('one')] });
    p.edit('a', { attachments: [pic('one')], status: 'trash' });
    p.remove('a');
    await p.flush();
    expect(syncs).toEqual([[{ document: PLAN, images: [] }]]);
    expect(usedIn('one')).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 1 });
    expect(stored.has('one')).toBe(false);
  });

  // The verifier's case (PR 2823): on a plan that already reported, a card made, given a picture, trashed and deleted
  // within seconds leaves the plan's set as it was; the upload's claim still owes a report.
  it('clears the upload’s claim on a plan that already reported, though its set is unchanged', async () => {
    const p = plan();
    p.upload('first');
    p.card('a', { attachments: [pic('first')] });
    await p.flush();
    const before = syncs.length;
    p.upload('quick');
    p.card('b', { attachments: [pic('quick')] });
    p.edit('b', { attachments: [pic('quick')], status: 'trash' });
    p.remove('b');
    await p.flush();
    expect(syncs.slice(before)).toEqual([[{ document: PLAN, images: ['first'] }]]);
    expect(usedIn('quick')).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 1 });
    expect(stored.has('quick')).toBe(false);
    // Reported, it owes nothing more: the next drain sends nothing.
    p.edit('a', { attachments: [pic('first')], title: 'Renamed' });
    await p.flush();
    expect(syncs.length).toBe(before + 1);
  });

  it('asks again after the next report when a release is kept for a reference the plan no longer holds', async () => {
    const p = plan();
    p.upload('first');
    p.card('a', { attachments: [pic('first')] });
    await p.flush();
    p.upload('quick');
    p.card('b', { attachments: [pic('quick')] });
    p.remove('b');
    // As before the owed report: the drain that started the grace sent nothing, so the claim stands.
    p.sql.exec('UPDATE media_refs SET owed = 0');
    p.sql.exec('DELETE FROM outbox');
    p.sql.exec(`UPDATE image_releases SET due_at = ${Date.now()}`);
    expect(await p.afterGrace()).toMatchObject({ released: 0, rechecked: 1 });
    expect(p.sql.prepare('SELECT image_id, due_at, attempts FROM image_releases').all()).toEqual([
      { image_id: 'quick', due_at: null, attempts: 1 },
    ]);
    // The report it owed clears the claim, and the release asked a grace later lands.
    await p.flush();
    expect(usedIn('quick')).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 1 });
    expect(stored.has('quick')).toBe(false);
  });

  it('keeps a picture another card holds, used once', async () => {
    const p = plan();
    p.upload('shared');
    p.card('a', { attachments: [pic('shared')] });
    p.card('b', { attachments: [pic('shared')] });
    await p.flush();
    p.edit('a', { attachments: [pic('shared')], status: 'trash' });
    await p.flush();
    p.remove('a');
    await p.flush();
    expect(usedIn('shared')).toEqual([PLAN]);
    expect(await p.afterGrace()).toMatchObject({ released: 0, held: 1 });
    expect(stored.has('shared')).toBe(true);
  });

  it('keeps a picture another plan places', async () => {
    const p = plan();
    p.upload('one');
    refs.set('plan-2', ['one']);
    p.card('a', { attachments: [pic('one')] });
    await p.flush();
    p.remove('a');
    await p.flush();
    // Kept for the other plan's reference: asked again after the next report, and kept again.
    expect(await p.afterGrace()).toMatchObject({ released: 0, rechecked: 1 });
    await p.flush();
    expect(await p.afterGrace()).toMatchObject({ released: 0, rechecked: 1 });
    expect(stored.has('one')).toBe(true);
  });

  it('keeps an Image field picture a Form tab shows', async () => {
    const p = plan();
    p.upload('cover');
    p.card('a', { photo: 'cover' });
    p.sql.exec(
      `INSERT INTO tabs (id, name, data, updated_at) VALUES ('form', 'Form', '{"form":{"cover":{"imageId":"cover"}}}', 1)`,
    );
    p.sql.exec(
      `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('${PLAN}', 'form', 0, 1)`,
    );
    await p.flush();
    p.remove('a');
    await p.flush();
    expect(usedIn('cover')).toEqual([PLAN]);
    expect(await p.afterGrace()).toMatchObject({ released: 0, held: 1 });
  });
});

describe('pictures left behind before this', () => {
  it('notes only the old grants no card, Trash or Form tab holds', async () => {
    const p = plan();
    const now = 10 * LEFT_BEHIND_AGE_MS;
    const old = now - LEFT_BEHIND_AGE_MS - 1;
    for (const id of ['gone', 'live', 'trashed']) p.upload(id, old);
    p.upload('young', now - 1000);
    p.card('a', { attachments: [pic('live')] });
    p.card('b', { photo: 'trashed', status: 'trash' });
    expect(await noteLeftBehindImages(p.env, PLAN, now)).toBe(1);
    expect(p.sql.prepare('SELECT image_id FROM image_releases').all()).toEqual([
      { image_id: 'gone' },
    ]);
    // Noted twice, still once.
    expect(await noteLeftBehindImages(p.env, PLAN, now)).toBe(0);
  });

  it('are reported afresh and released on the first wake after step 51', async () => {
    const p = plan();
    p.upload('gone', 1);
    // The plan's old report still names it, as the claim did; the card that held it is long gone.
    p.sql.prepare('INSERT INTO media_refs (plan_id, images) VALUES (?, ?)').run(PLAN, '["gone"]');
    p.sql.exec('DELETE FROM outbox');
    p.sql.exec('UPDATE _plan_schema SET version = 50');
    migratePlanSchema((q) => nodeItemSql(p.sql).exec(q));
    expect(p.sql.prepare("SELECT key FROM outbox WHERE kind = 'images'").all()).toEqual([
      { key: LEFT_BEHIND_KEY },
    ]);
    await p.flush();
    expect(usedIn('gone')).toEqual([]);
    expect(await p.afterGrace()).toMatchObject({ released: 1 });
    expect(stored.has('gone')).toBe(false);
  });

  it('step 51 queues nothing for a plan that never held a grant, and runs again harmlessly', () => {
    const db = new DatabaseSync(':memory:');
    const sql = nodeItemSql(db);
    migratePlanSchema((q) => sql.exec(q));
    expect(db.prepare("SELECT 1 FROM outbox WHERE kind = 'images'").all()).toEqual([]);
    db.exec('UPDATE _plan_schema SET version = 50');
    migratePlanSchema((q) => sql.exec(q));
    const columns = db.prepare('PRAGMA table_info(media_refs)').all() as { name: string }[];
    expect(columns.map((c) => c.name)).toContain('held');
  });
});

describe('a purged plan', () => {
  it('empties its held id once it held a picture', async () => {
    await forgetImageRefs({ MEDIA_KEY: 'k', MEDIA_URL }, PLAN, '[]', [], '[]');
    expect(syncs).toEqual([]);
    await forgetImageRefs({ MEDIA_KEY: 'k', MEDIA_URL }, PLAN, '[]', [], '["a"]');
    expect(syncs).toEqual([[{ document: heldIdOf(PLAN), images: [] }]]);
  });

  it('that never reported tells the service it holds none when an upload claimed for it', async () => {
    const { open } = planNamespace(() => ({ MEDIA_KEY: 'k', MEDIA_URL }) as Env);
    const room = open(PLAN);
    await room.room.grantImage(PLAN, 'x');
    await room.room.purge(PLAN);
    expect(syncs).toEqual([[{ document: PLAN, images: [] }]]);
  });
});
