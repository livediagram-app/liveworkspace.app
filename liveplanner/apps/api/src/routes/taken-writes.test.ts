import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import type { ItemResponse, ItemsResponse, SheetWriteResponse } from '@liveplanner/api-schema';
import type { Item } from '@liveplanner/items';
import { emptyLayout } from '@liveplanner/sheets';
import { readItem, readItems } from '../db';
import * as db from '../db';
import {
  TAKEN_WRITE_KEPT_MS,
  clearTakenStatements,
  sendIdOf,
  takenParts,
} from '../plan-room/taken-writes';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// A write sent twice under one `sendId` counts once (docs/specs/015-api/api.md "Storage"): a tally is not added again,
// and a value set before is not set again over what came after it.

let sql: SqliteD1;

async function call<T = unknown>(path: string, body: unknown, owner = 'owner') {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext('POST', `/api/projects/p1${path}`, {
    env: sql.env,
    owner,
    body,
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const make = async (title: string, status = 'todo') =>
  (await call<ItemResponse>('/items', { type: 'task', fields: { title }, place: { status } })).body
    .item;
const held = async (id: string) => (await readItem(sql.env, 'p1', id))!;
const titleOf = async (item: Item) => (await held(item.id)).fields['title'];

beforeEach(() => {
  sql = sqliteD1();
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Plan', 1, 1, 1)`);
  sql.sql.exec(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', '{}', 1)`);
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
});

describe('a card write sent again', () => {
  it('counts a tally once, and still counts the cards the first try missed', async () => {
    const a = await make('A');
    const b = await make('B');
    const entry = (id: string) => ({ id, votes: { p1: 2 }, sendId: 'vote-1' });
    // The first try reached card A alone.
    await call('/items/tally', { items: [entry(a.id)] });
    const again = await call<ItemsResponse>('/items/tally', { items: [entry(a.id), entry(b.id)] });
    expect(again.status).toBe(200);
    expect(again.body.items.map((i) => i.id).sort()).toEqual([a.id, b.id].sort());
    expect((await held(a.id)).fields['votes']).toEqual({ p1: 2 });
    expect((await held(b.id)).fields['votes']).toEqual({ p1: 2 });
    // The next vote is another write.
    await call('/items/tally', { items: [{ id: a.id, votes: { p1: 1 }, sendId: 'vote-2' }] });
    expect((await held(a.id)).fields['votes']).toEqual({ p1: 3 });
  });

  it('never puts an older value back over what came after it', async () => {
    const a = await make('A');
    const mine = { set: { title: 'Mine' }, sendId: 'send-1' };
    await call(`/items/${a.id}`, mine);
    await call(`/items/${a.id}`, { set: { title: 'Theirs' } });
    const again = await call<ItemResponse>(`/items/${a.id}`, mine);
    expect(again.status).toBe(200);
    expect(again.body.item.fields['title']).toBe('Theirs');
    expect(again.body.rev).toBe(-1);
    expect(await titleOf(a)).toBe('Theirs');
    // Nor as part of the many-card write a queue is sent as.
    const batch = await call<ItemsResponse>('/items/patches', {
      items: [
        { id: a.id, ...mine },
        { id: a.id, set: { description: 'New' }, sendId: 'send-2' },
      ],
    });
    expect(batch.status).toBe(200);
    expect((await held(a.id)).fields).toMatchObject({ title: 'Theirs', description: 'New' });
  });

  it('leaves a card where it was moved to since', async () => {
    const a = await make('A');
    const moved = { status: 'doing', sendId: 'send-1' };
    await call(`/items/${a.id}/move`, moved);
    await call(`/items/${a.id}/move`, { status: 'done' });
    await call(`/items/${a.id}/move`, moved);
    await call('/items/moves', { items: [{ id: a.id, ...moved }] });
    expect((await held(a.id)).fields['status']).toBe('done');
  });

  it('is taken by one of two tries that race', async () => {
    const a = await make('A');
    const body = { items: [{ id: a.id, votes: { p1: 1 }, sendId: 'vote-1' }] };
    const both = await Promise.all([call('/items/tally', body), call('/items/tally', body)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect((await held(a.id)).fields['votes']).toEqual({ p1: 1 });
  });

  it('is not noted when the card had moved on and nothing landed', async () => {
    const a = await make('A');
    const row = (await readItems(sql.env, 'p1', [a.id]))[0]!;
    const stale = await db.updateItemsAtRev(sql.env, 'p1', [
      { next: row, expectedRev: row.rev + 5, sendIds: ['send-1'] },
    ]);
    expect(stale.landed.size).toBe(0);
    expect(await db.updateItemAtRev(sql.env, 'p1', row, row.rev + 5, 'send-1')).toBeNull();
    const taken = await takenParts(sql.env, 'p1', [{ sendId: 'send-1', part: a.id }]);
    expect(taken({ sendId: 'send-1', part: a.id })).toBe(false);
  });
});

describe('a sheet write sent again', () => {
  it('leaves a cell as it was written since', async () => {
    let n = 7;
    const rand = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
    const layout = emptyLayout(rand, 4, 2);
    await call('/sheets', { id: 'sheetA00', tabId: 't1', title: 'Budget', layout });
    const [r, c] = [layout.rows[0]!, layout.cols[0]!];
    const set = (v: string, sendId?: string) =>
      call<SheetWriteResponse>('/sheets/sheetA00/writes', {
        write: { kind: 'cells', cells: [{ r, c, i: { s: v } }] },
        ...(sendId ? { sendId } : {}),
      });
    expect((await set('mine', 'send-1')).body.again).toBeUndefined();
    const theirs = await set('theirs');
    const again = await set('mine', 'send-1');
    expect(again.body).toMatchObject({ again: true, rev: theirs.body.rev, cells: [] });
    const cell = sql.sql.prepare('SELECT input FROM sheet_cells WHERE plan_id = ?').get('p1');
    expect(JSON.stringify(cell)).toContain('theirs');
  });
});

describe('the notes themselves', () => {
  it('names a write by a short text alone', () => {
    expect(sendIdOf('abc')).toBe('abc');
    for (const raw of ['', 'x'.repeat(65), 7, null, undefined])
      expect(sendIdOf(raw)).toBeUndefined();
  });

  it('clears the old ones, once a day at most', async () => {
    const now = 1_900_000_000_000;
    const add = sql.sql.prepare('INSERT INTO taken_writes VALUES (?, ?, ?, ?)');
    add.run('p9', 'old', 'c1', now - TAKEN_WRITE_KEPT_MS - 1);
    add.run('p9', 'new', 'c1', now - TAKEN_WRITE_KEPT_MS + 1);
    await sql.env.PLAN_DB.batch(clearTakenStatements(sql.env, 'p9', now));
    expect(sql.sql.prepare('SELECT send_id FROM taken_writes').all()).toEqual([{ send_id: 'new' }]);
    expect(clearTakenStatements(sql.env, 'p9', now + 1000)).toEqual([]);
  });
});
