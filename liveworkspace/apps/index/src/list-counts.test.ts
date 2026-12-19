// A space root's counts beside its first page (`counts=1`, lists.ts `buildListCountsQuery`, Work Tracker 1899): how
// many items the whole root holds (All), and how many the space holds in each app at every depth (what an app chip's
// Opens in lists), not only the page, in the same reach as the lists, and bounded however large the space.
import type { Item, ListCounts } from '@liveworkspace/index-client';
import { LIST_COUNT_CAP } from '@liveworkspace/index-client';
import type { SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { Person } from './auth';
import { buildListCountsQuery, listCountsOf } from './lists';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

type Page = { items: Item[]; nextCursor: string | null; counts?: ListCounts };
const list = async (auth: string, query: string) =>
  body<Page>(await call(`/items?${query}`, { auth }));

/** Every item the list holds, paged through as the Explorer would, counted by app. */
async function pagedThrough(auth: string, query: string) {
  const apps: Record<string, number> = {};
  let cursor: string | null = null;
  do {
    const page: Page = await list(auth, `${query}&limit=2${cursor ? `&cursor=${cursor}` : ''}`);
    for (const item of page.items) apps[item.app] = (apps[item.app] ?? 0) + 1;
    cursor = page.nextCursor;
  } while (cursor);
  return apps;
}

describe("a space root's counts", () => {
  it('count the whole root past one page, and each app team-wide, as paging through each list would', async () => {
    const ada = await person('user_lc_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_lc_b', { teams: [{ id: 'team1' }] });
    for (let i = 0; i < 3; i++) await makeItem(ada.auth, { teamId: 'team1', title: `Plan ${i}` });
    await makeItem(bob.auth, { teamId: 'team1', app: 'livediagram', title: 'Canvas' });
    await makeItem(bob.auth, { teamId: 'team1', app: 'livediagram', title: 'Canvas 2' });
    // Not the root's: one in a folder (an app chip counts it, All doesn't); and counted nowhere: one in the Trash, one of
    // Ada's own, one in another team.
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', {
        method: 'POST',
        auth: ada.auth,
        body: { name: 'F', teamId: 'team1' },
      }),
    );
    await makeItem(ada.auth, { teamId: 'team1', folderId: folder.folder.id });
    const binned = await makeItem(ada.auth, { teamId: 'team1' });
    await call(`/items/${binned.id}`, { method: 'DELETE', auth: ada.auth });
    await makeItem(ada.auth, { title: 'My own' });
    const carl = await person('user_lc_c', { teams: [{ id: 'team2' }] });
    await makeItem(carl.auth, { teamId: 'team2' });

    const first = await list(ada.auth, 'view=unsorted&team=team1&limit=2&counts=1');
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    expect(first.counts).toEqual({
      apps: { liveplanner: 4, livediagram: 2 },
      appsMore: false,
      total: 5,
      more: false,
    });
    // All counts the root's list; each app the list its chip's Opens in reads (the team at every depth).
    const root = await pagedThrough(ada.auth, 'view=unsorted&team=team1');
    expect(first.counts!.total).toBe(Object.values(root).reduce((a, b) => a + b, 0));
    expect(first.counts!.apps).toEqual(await pagedThrough(ada.auth, 'view=all&team=team1'));
    // Another member counts the same; one outside the team is refused, as the list is.
    expect((await list(bob.auth, 'view=unsorted&team=team1&counts=1')).counts).toEqual(
      first.counts,
    );
    expect(
      (await call('/items?view=unsorted&team=team1&counts=1', { auth: carl.auth })).status,
    ).toBe(403);
    // My Work's root: Ada's own alone.
    expect((await list(ada.auth, 'view=unsorted&team=personal&counts=1')).counts).toEqual({
      apps: { liveplanner: 1 },
      appsMore: false,
      total: 1,
      more: false,
    });
    // The app asked narrows them, as it narrows the list.
    expect(
      (await list(ada.auth, 'view=unsorted&team=team1&app=livediagram&counts=1')).counts,
    ).toEqual({ apps: { livediagram: 2 }, appsMore: false, total: 2, more: false });
  });

  it("count a chip's plans as its lens lists them, folders' plans included", async () => {
    const ada = await person('user_lc_f', { teams: [{ id: 'team1' }] });
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', {
        method: 'POST',
        auth: ada.auth,
        body: { name: 'F', teamId: 'team1' },
      }),
    );
    const sub = await body<{ folder: { id: string } }>(
      await call('/folders', {
        method: 'POST',
        auth: ada.auth,
        body: { name: 'G', teamId: 'team1', parentId: folder.folder.id },
      }),
    );
    await makeItem(ada.auth, { teamId: 'team1' });
    await makeItem(ada.auth, { teamId: 'team1', app: 'livediagram' });
    for (let i = 0; i < 3; i++)
      await makeItem(ada.auth, { teamId: 'team1', folderId: folder.folder.id });
    await makeItem(ada.auth, { teamId: 'team1', folderId: sub.folder.id });
    const counts = (await list(ada.auth, 'view=unsorted&team=team1&counts=1')).counts!;
    // What pressing Plans lists: the plan lens (`apps=liveplanner`) over the whole team.
    const plans = await list(ada.auth, 'view=all&team=team1&apps=liveplanner&limit=200');
    expect(counts.apps.liveplanner).toBe(plans.items.length);
    expect(counts.apps.liveplanner).toBe(5);
    // All lists the root: its two items (and its folder, counted by the Explorer from its folder tree).
    expect(counts.total).toBe(2);
  });

  it('stay right after a delete and an add', async () => {
    const ada = await person('user_lc_d', { teams: [{ id: 'team1' }] });
    const one = await makeItem(ada.auth, { teamId: 'team1' });
    await makeItem(ada.auth, { teamId: 'team1', app: 'livediagram' });
    const counts = async () => (await list(ada.auth, 'view=unsorted&team=team1&counts=1')).counts;
    expect(await counts()).toEqual({
      apps: { liveplanner: 1, livediagram: 1 },
      appsMore: false,
      total: 2,
      more: false,
    });
    await call(`/items/${one.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await counts()).toEqual({
      apps: { livediagram: 1 },
      appsMore: false,
      total: 1,
      more: false,
    });
    await makeItem(ada.auth, { teamId: 'team1', app: 'livedocuments' });
    expect(await counts()).toEqual({
      apps: { livediagram: 1, livedocuments: 1 },
      appsMore: false,
      total: 2,
      more: false,
    });
  });

  it('answer only on a first page, and refuse a bad ask', async () => {
    const ada = await person('user_lc_e');
    await makeItem(ada.auth);
    await makeItem(ada.auth);
    const mine = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
    );
    const plain = await list(ada.auth, 'view=unsorted&team=personal');
    expect(plain.counts).toBeUndefined();
    const first = await list(ada.auth, 'view=all&limit=1&counts=1');
    expect(first.counts).toEqual({
      apps: { liveplanner: 2 },
      appsMore: false,
      total: 2,
      more: false,
    });
    const next = await list(ada.auth, `view=all&limit=1&counts=1&cursor=${first.nextCursor}`);
    expect(next.items).toHaveLength(1);
    expect(next.counts).toBeUndefined();
    for (const q of [
      'view=all&counts=0',
      'view=all&counts=true',
      'view=recent&counts=1',
      'view=trash&counts=1',
      // A folder's list is no space root.
      `view=all&folder=${mine.folder.id}&counts=1`,
    ]) {
      expect((await call(`/items?${q}`, { auth: ada.auth })).status, q).toBe(400);
    }
    expect((await call('/trash?counts=1', { auth: ada.auth })).status).toBe(400);
  });

  it('say there are more past the cap', () => {
    expect(listCountsOf(0, [])).toEqual({ apps: {}, appsMore: false, total: 0, more: false });
    expect(
      listCountsOf(12, [
        { app: 'liveplanner', n: LIST_COUNT_CAP },
        { app: 'livediagram', n: 1 },
      ]),
    ).toEqual({
      apps: { liveplanner: LIST_COUNT_CAP, livediagram: 1 },
      appsMore: true,
      total: 12,
      more: false,
    });
    expect(listCountsOf(LIST_COUNT_CAP + 1, [])).toMatchObject({
      total: LIST_COUNT_CAP,
      more: true,
    });
  });
});

describe('the bound', () => {
  const ada: Person = { id: 'user_lc_big', kind: 'account', teams: ['teambig'] };
  const plan = (sql: string, args: unknown[]) =>
    h.db.sql
      .prepare(`EXPLAIN QUERY PLAN ${sql}`)
      .all(...(args as SQLInputValue[]))
      .map((r) => String((r as { detail: string }).detail));

  it("walks the space's own index range and never scans the items table", () => {
    for (const spec of [
      { view: 'unsorted' as const, scopes: ['t:teambig'], limit: 200 },
      { view: 'all' as const, scopes: ['p:user_lc_big'], limit: 200, app: 'liveplanner' as const },
    ]) {
      const counts = buildListCountsQuery(ada, spec);
      for (const { sql, args } of [counts.total, counts.apps]) {
        const lines = plan(sql, args);
        expect(
          lines.filter((l) => /\bSCAN (i|items)\b(?! USING)/.test(l)),
          lines.join('\n'),
        ).toEqual([]);
      }
    }
  });

  it('stops at the cap in a team root of more items than it', async () => {
    const db = h.db.sql;
    const insert = db.prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, summary, created_at, updated_at)
       VALUES (?, ?, ?, 'user_lc_big', 'teambig', 't:teambig', NULL, ?, '{}', 1, ?)`,
    );
    db.exec('BEGIN');
    for (let i = 0; i < LIST_COUNT_CAP + 50; i++) {
      const diagram = i % 4 === 0;
      insert.run(
        `lc-${String(i).padStart(6, '0')}`,
        diagram ? 'livediagram' : 'liveplanner',
        diagram ? 'canvas' : 'plan',
        `Item ${i}`,
        i,
      );
    }
    db.exec('COMMIT');
    const big = await person('user_lc_big', { teams: [{ id: 'teambig' }] });
    const first = await list(big.auth, 'view=unsorted&team=teambig&counts=1');
    expect(first.items).toHaveLength(50);
    expect(first.counts).toMatchObject({
      total: LIST_COUNT_CAP,
      more: true,
      appsMore: true,
    });
    expect(Object.keys(first.counts!.apps).sort()).toEqual(['livediagram', 'liveplanner']);
  }, 30_000);
});
