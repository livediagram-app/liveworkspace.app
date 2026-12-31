// The Trash in the order it goes (one-explorer-contracts.md "How long the Trash keeps an item", Work Tracker 2089):
// each item by its own purge date, ties by name, across every page; an old cursor pages on in its old order.
import type { SQLInputValue } from 'node:sqlite';
import type { Item } from '@liveworkspace/index-client';
import { forgetEntitlementsForTests } from '@liveworkspace/subscription';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Person } from './auth';
import { decodeCursor, decodeTrashCursor, encodeCursor } from './codec';
import { buildListQuery } from './lists';
import { body, call, h, person, useHarness } from './test-support';
import { buildShortStayQuery, trashNameSql } from './trash-list';
import { trashDaysOfScopes } from './trash-retention';

const DAY = 24 * 60 * 60 * 1000;
const fake = fakeSubscription({}, forgetEntitlementsForTests);
useHarness({ PRO_ENABLED: 'true', SUBSCRIPTION_KEY: 'platform-key', SUBSCRIPTION: fake.fetcher });

beforeEach(() => {
  forgetEntitlementsForTests();
  fake.tiers.clear();
  fake.calls.length = 0;
});

type Page = { items: Item[]; nextCursor: string | null };
const get = (auth: string, query = '') => call(`/trash${query}`, { auth });
const page = async (auth: string, query = '') => body<Page>(await get(auth, query));

/** Every page of a Trash, `limit` at a time, from `cursor` on. */
async function all(auth: string, limit: number, query = '', cursor: string | null = null) {
  const items: Item[] = [];
  let next = cursor;
  do {
    const at = next ? `&cursor=${encodeURIComponent(next)}` : '';
    const got = await page(auth, `?limit=${limit}${query}${at}`);
    items.push(...got.items);
    next = got.nextCursor;
  } while (next);
  return items;
}

/** A row in the Trash: `days` its stored stay (null: none stored, 30 days), `updated` its last change. */
function trashed(
  id: string,
  scope: string,
  trashedAt: number,
  days: number | null,
  { title = id, updated = trashedAt }: { title?: string; updated?: number } = {},
): void {
  const [kind, owner] = scope.split(':') as [string, string];
  h.db.sql
    .prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, summary, created_at, updated_at, trashed_at, trash_reason, purge_at)
       VALUES (?, 'liveplanner', 'plan', ?, ?, ?, ?, '{}', 1, ?, ?, 'deleted', ?)`,
    )
    .run(
      id,
      kind === 't' ? 'user_maker' : owner,
      kind === 't' ? owner : null,
      scope,
      title,
      updated,
      trashedAt,
      days === null ? null : trashedAt + days * DAY,
    );
}
const dueOf = (i: Item) => i.purgeAt!;
const ids = (items: readonly Item[]) => items.map((i) => i.id);

describe('GET /trash: what goes soonest first', () => {
  it('orders by each item’s own purge date, whatever went in last', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    // On Pro until lately: 30 days each. On Free since: 7.
    trashed('pro-old', 'p:user_tl', now - 28 * DAY, 30);
    trashed('pro-new', 'p:user_tl', now - 10 * DAY, 30);
    trashed('before-dates', 'p:user_tl', now - 27 * DAY, null);
    trashed('free-old', 'p:user_tl', now - 6 * DAY, 7);
    trashed('free-new', 'p:user_tl', now - DAY, 7);
    trashed('archived', 'a:user_tl', now - 25 * DAY, 30);
    expect(ids((await page(ada.auth, '?team=personal')).items)).toEqual([
      'free-old',
      'pro-old',
      'before-dates',
      'archived',
      'free-new',
      'pro-new',
    ]);
  });

  it('keeps what was archived, then deleted, by its space’s own tier, a team’s or a My Work’s', async () => {
    fake.tiers.set('t:team_tl', 'pro');
    fake.tiers.set('t:my_user_tl', 'pro');
    const scopes = ['t:team_tl', 'a:t:team_tl', 'p:user_tl', 'a:p:user_tl', 'a:user_tl'];
    const kept = await trashDaysOfScopes(h.db.env, scopes);
    expect(Object.fromEntries(kept)).toEqual(
      Object.fromEntries(scopes.map((scope) => [scope, 30 * DAY])),
    );
  });

  it('puts items due at the same moment in name order, ignoring case', async () => {
    const ada = await person('user_tl');
    const at = Date.now() - DAY;
    trashed('1', 'p:user_tl', at, 7, { title: 'cherry' });
    trashed('2', 'p:user_tl', at, 7, { title: 'Banana' });
    trashed('4', 'p:user_tl', at, 7, { title: 'apple' });
    trashed('3', 'p:user_tl', at, 7, { title: 'Apple' });
    expect(ids(await all(ada.auth, 1))).toEqual(['3', '4', '2', '1']);
  });

  it('holds over more than 100 items, page by page, each once', async () => {
    const ada = await person('user_tl', { teams: [{ id: 'team_tl' }] });
    const now = Date.now();
    for (let i = 0; i < 230; i++) {
      // Mixed stays and many ties; the last change runs against the due order.
      const trashedAt = now - ((i * 7) % 6) * DAY;
      trashed(`i-${i}`, 't:team_tl', trashedAt, i % 3 ? 7 : 30, {
        title: `Näme 😀 ${'long '.repeat(i % 40)}${i % 5}`,
        updated: i,
      });
    }
    const got = await all(ada.auth, 50, '&team=team_tl');
    expect(new Set(ids(got)).size).toBe(230);
    expect(got).toHaveLength(230);
    const dues = got.map(dueOf);
    expect(dues).toEqual([...dues].sort((a, b) => a - b));
    // The same list whatever the page size.
    expect(ids(await all(ada.auth, 7, '&team=team_tl'))).toEqual(ids(got));
  });

  it('keeps the rest in place when one is restored or deleted between pages', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    for (let i = 0; i < 6; i++) trashed(`i-${i}`, 'p:user_tl', now - (6 - i) * 60_000, 7);
    const first = await page(ada.auth, '?limit=3');
    expect(ids(first.items)).toEqual(['i-0', 'i-1', 'i-2']);
    // The cursor's own item goes.
    await call('/items/i-2/restore', { method: 'POST', auth: ada.auth });
    await call('/items/i-0?permanent=true', { method: 'DELETE', auth: ada.auth });
    expect(ids(await all(ada.auth, 3, '', first.nextCursor))).toEqual(['i-3', 'i-4', 'i-5']);
  });

  it('narrows to a folder, and to its subfolders with deep, in the same order', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    const folder = async (name: string, parentId: string | null) =>
      (
        await body<{ folder: { id: string } }>(
          await call('/folders', { method: 'POST', auth: ada.auth, body: { name, parentId } }),
        )
      ).folder.id;
    const top = await folder('Top', null);
    const under = await folder('Under', top);
    trashed('late', 'p:user_tl', now, 30);
    trashed('soon', 'p:user_tl', now, 7);
    trashed('outside', 'p:user_tl', now, 7);
    const file = h.db.sql.prepare('UPDATE items SET folder_id = ? WHERE id = ?');
    file.run(top, 'late');
    file.run(under, 'soon');
    expect(ids(await all(ada.auth, 1, `&folder=${top}`))).toEqual(['late']);
    expect(ids(await all(ada.auth, 1, `&folder=${top}&deep=1`))).toEqual(['soon', 'late']);
  });

  it('narrows to one app and to a search in the same order', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    trashed('late', 'p:user_tl', now, 30, { title: 'Road late' });
    trashed('soon', 'p:user_tl', now, 7, { title: 'Road soon' });
    trashed('other', 'p:user_tl', now, 7, { title: 'Other' });
    expect(ids(await all(ada.auth, 1, '&app=liveplanner&q=road'))).toEqual(['soon', 'late']);
    expect(ids(await all(ada.auth, 1, '&app=livediagram'))).toEqual([]);
  });
});

describe('after an upgrade', () => {
  it('orders every page by the later dates the rows show, skipping and repeating none', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    // Trashed on Free, some past their 7 days; one trashed on an older Pro is due in 3 days.
    for (let i = 0; i < 7; i++) trashed(`free-${i}`, 'p:user_tl', now - (9 - i) * DAY, 7);
    trashed('pro', 'p:user_tl', now - 27 * DAY, 30);
    fake.tiers.set('t:my_user_tl', 'pro');
    const got = await all(ada.auth, 2);
    expect(ids(got)).toEqual(['pro', ...Array.from({ length: 7 }, (_, i) => `free-${i}`)]);
    expect(got.slice(1).map((i) => dueOf(i) - i.trashedAt!)).toEqual(Array(7).fill(30 * DAY));
  });

  it('asks for no tier while every stay is 30 days', async () => {
    const ada = await person('user_tl');
    trashed('a', 'p:user_tl', Date.now(), 30);
    trashed('b', 'p:user_tl', Date.now(), null);
    await page(ada.auth);
    expect(fake.to('entitlement')).toEqual([]);
  });

  it('leaves the date of an item no page listed as it was', async () => {
    const ada = await person('user_tl');
    trashed('a', 'p:user_tl', Date.now() - 2 * DAY, 7);
    trashed('b', 'p:user_tl', Date.now() - DAY, 7);
    fake.tiers.set('t:my_user_tl', 'pro');
    await page(ada.auth, '?limit=1');
    const stay = (id: string) =>
      (
        h.db.sql.prepare('SELECT purge_at - trashed_at AS n FROM items WHERE id = ?').get(id) as {
          n: number;
        }
      ).n;
    expect([stay('a'), stay('b')]).toEqual([30 * DAY, 7 * DAY]);
  });
});

describe('the cursor', () => {
  it('goes on in the last changed order from one sent before the deploy, to its end', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    // The last changed order is the due order's opposite here: mixing them would skip or repeat.
    for (let i = 0; i < 9; i++)
      trashed(`i-${i}`, 'p:user_tl', now - 1000 + i, 7, { updated: 1000 + i });
    // What the older index gave after its first page of three (i-8, i-7, i-6).
    const old = encodeCursor({ at: 1006, id: 'i-6' });
    expect(ids(await all(ada.auth, 2, '', old))).toEqual([
      'i-5',
      'i-4',
      'i-3',
      'i-2',
      'i-1',
      'i-0',
    ]);
  });

  it('carries the due date, the name and the id, and is refused by any other list', async () => {
    const ada = await person('user_tl');
    const now = Date.now();
    trashed('a', 'p:user_tl', now, 7, { title: 'Alpha' });
    trashed('b', 'p:user_tl', now, 7, { title: 'Beta' });
    const { nextCursor } = await page(ada.auth, '?limit=1');
    expect(decodeTrashCursor(nextCursor)).toEqual({ at: now + 7 * DAY, id: 'a', name: 'alpha' });
    expect(decodeCursor(nextCursor)).toBeNull();
    const other = await call(`/items?cursor=${encodeURIComponent(nextCursor!)}`, {
      auth: ada.auth,
    });
    expect(other.status).toBe(400);
    expect((await get(ada.auth, '?cursor=nonsense')).status).toBe(400);
  });

  it('holds the longest name and id', () => {
    const cursor = { at: 1_800_000_000_000, id: 'x'.repeat(128), name: '"😀'.repeat(30) };
    expect(decodeTrashCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(decodeTrashCursor(encodeCursor({ ...cursor, name: 'n'.repeat(500) }))).toBeNull();
  });
});

describe('query plans', () => {
  const ada: Person = { id: 'user_a', kind: 'account', teams: ['team1'] };
  const plan = (q: { sql: string; args: unknown[] }) =>
    h.db.sql
      .prepare(`EXPLAIN QUERY PLAN ${q.sql}`)
      .all(...(q.args as SQLInputValue[]))
      .map((r) => String((r as { detail: string }).detail));

  it('reads only the asked spaces’ trashed items, through items_trash', () => {
    for (const cursor of [undefined, { at: 1, id: 'a', name: 'a' }]) {
      const lines = plan(
        buildListQuery(ada, { view: 'trash', scopes: ['t:team1'], limit: 100, cursor }),
      );
      const text = lines.join('\n');
      expect(text).toContain('SEARCH i USING INDEX items_trash (scope=?)');
      expect(text).not.toMatch(/\bSCAN (i|x|items)\b/);
    }
    const stay = plan(buildShortStayQuery(['t:team1'])).join('\n');
    expect(stay).toContain('USING INDEX items_trash (scope=?)');
  });

  it('would walk every space’s Trash through items_purge_due, which has no scope', () => {
    const lines = plan({
      sql: `SELECT i.id FROM items i INDEXED BY items_purge_due WHERE i.scope = ? AND i.trashed_at IS NOT NULL
        ORDER BY COALESCE(i.purge_at, i.trashed_at + 2592000000), ${trashNameSql('i')}, i.id LIMIT 101`,
      args: ['t:team1'],
    });
    expect(lines.join('\n')).toContain('SCAN i USING INDEX items_purge_due');
  });
});
