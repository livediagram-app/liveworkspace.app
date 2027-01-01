// A space's Dashboard (`GET /space-dash`, space-dash.ts): the counts, Recently Changed with the last editor, Activity
// from the events every member may read, only the space's own scope (never the Trash, Archived, a link's or another
// person's), a team answering only to its members, and the bound: each statement walks its own index, never the table.
import {
  SPACE_DASH_ACTIVITY_MAX,
  SPACE_DASH_COUNT_CAP,
  SPACE_DASH_LINKS_MAX,
  SPACE_DASH_RECENT_MAX,
  SPACE_DASH_TRASH_MAX,
  spaceDashCount,
  type SpaceDash,
} from '@liveworkspace/index-client';
import type { SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildLinkCountQuery,
  buildLinkItemsQuery,
  buildSpaceActivityQuery,
  buildSpaceCountQuery,
  buildSpaceRecentQuery,
  buildStoredFilesQuery,
  buildTrashCountQuery,
  buildTrashDueQuery,
  buildTrashNextQuery,
  linksOf,
} from './space-dash';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const dash = async (auth: string, team?: string) =>
  call(`/space-dash${team === undefined ? '' : `?team=${encodeURIComponent(team)}`}`, { auth });
const read = async (auth: string, team?: string) => body<SpaceDash>(await dash(auth, team));
const setTimes = (id: string, updated: number, created = updated) =>
  h.db.sql
    .prepare('UPDATE items SET updated_at = ?, created_at = ? WHERE id = ?')
    .run(updated, created, id);
let eventN = 0;
const event = (
  itemId: string,
  type: string,
  actorId: string,
  at: number,
  extra: { name?: string | null; detail?: string | null } = {},
) =>
  h.db.sql
    .prepare(
      `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
       VALUES (?, 'liveplanner', ?, ?, ?, ?, 't', ?, ?)`,
    )
    .run(`sd-${eventN++}`, itemId, actorId, extra.name ?? null, type, extra.detail ?? null, at);
// Making an item records its `created` event: dropped where a test sets the events itself.
const dropCreated = () => h.db.sql.prepare("DELETE FROM events WHERE type = 'created'").run();

describe('GET /space-dash', () => {
  it("counts the files a space keeps, its Trash's too, and never another space's", async () => {
    const ada = await person('user_sd_files', { teams: [{ id: 'team_sdf' }] });
    await makeItem(ada.auth, { title: 'A plan' });
    const file = (id: string, scope: string, size: number, trashed: number | null = null) =>
      h.db.sql
        .prepare(
          `INSERT INTO items (id, app, kind, title, scope, owner_id, summary, created_at, updated_at, trashed_at)
           VALUES (?, 'liveworkspace', 'file', 'Plan.pdf', ?, 'user_sd_files', ?, 1, 1, ?)`,
        )
        .run(id, scope, JSON.stringify({ file: { size } }), trashed);
    const own = (await read(ada.auth)).files;
    expect(own).toEqual({ count: 0, bytes: 0 });
    file('f1', 't:team_sdf', 1000);
    file('f2', 't:team_sdf', 24, Date.now());
    expect((await read(ada.auth, 'team_sdf')).files).toEqual({ count: 2, bytes: 1024 });
    expect((await read(ada.auth)).files).toEqual({ count: 0, bytes: 0 });
  });

  it("reads the person's own space: counts, the last changed with their editor, and its activity", async () => {
    const ada = await person('user_sd_a', { teams: [{ id: 'team_sd' }] });
    const now = Date.now();
    const fresh = await makeItem(ada.auth, { title: 'Fresh' });
    const older = await makeItem(ada.auth, { title: 'Older' });
    const ancient = await makeItem(ada.auth, { title: 'Ancient' });
    const inTeam = await makeItem(ada.auth, { title: 'In the team', teamId: 'team_sd' });
    setTimes(fresh.id, now - MINUTE);
    setTimes(older.id, now - 2 * DAY, now - 3 * DAY);
    setTimes(ancient.id, now - 30 * DAY, now - 30 * DAY);
    setTimes(inTeam.id, now);
    dropCreated();
    event(fresh.id, 'edited', 'user_sd_a', now - MINUTE, {
      detail: JSON.stringify({ agent: 'Claude Code' }),
    });
    event(older.id, 'commented', 'user_sd_b', now - 2 * DAY, { name: 'Bob' });

    const res = await dash(ada.auth);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    const got = (await res.json()) as SpaceDash;
    expect(got.items).toEqual({ count: 3, more: false });
    expect(got.added).toEqual({ count: 2, more: false });
    expect(got.changed).toEqual({ count: 2, more: false });
    expect(got.today).toEqual({ count: 1, more: false });
    expect(got.recent.map((r) => r.item.title)).toEqual(['Fresh', 'Older', 'Ancient']);
    expect(got.recent[0]!.editor).toEqual({ id: 'user_sd_a', name: null, agent: 'Claude Code' });
    expect(got.recent[0]!.editedAt).toBe(now - MINUTE);
    expect(got.recent[1]!.editor).toBeNull();
    expect(got.recent[0]!.item.access).toBe('edit');
    expect(got.activity.map((a) => [a.type, a.item.title, a.editor?.name ?? null])).toEqual([
      ['edited', 'Fresh', null],
      ['commented', 'Older', 'Bob'],
    ]);
  });

  it("reads a team's space for a member, everyone's items, and only what every member may read", async () => {
    const ada = await person('user_sd_ta', { teams: [{ id: 'team_sdt' }] });
    const bob = await person('user_sd_tb', { teams: [{ id: 'team_sdt' }] });
    const now = Date.now();
    const bobs = await makeItem(bob.auth, { title: 'Bob in the team', teamId: 'team_sdt' });
    const own = await makeItem(ada.auth, { title: 'Ada alone' });
    const trashed = await makeItem(bob.auth, { title: 'Trashed', teamId: 'team_sdt' });
    await call(`/items/${trashed.id}`, { method: 'DELETE', auth: bob.auth });
    setTimes(bobs.id, now - MINUTE);
    setTimes(own.id, now);
    dropCreated();
    event(bobs.id, 'edited', 'user_sd_tb', now - MINUTE);
    // A visitor's open is the owner's History alone; an account event is the audit log's.
    event(bobs.id, 'opened_by_visitor', 'guest_x', now - 2 * MINUTE);
    event(bobs.id, 'team_joined', 'user_sd_tb', now - 3 * MINUTE);

    const got = await read(ada.auth, 'team_sdt');
    expect(got.items.count).toBe(1);
    expect(got.recent.map((r) => r.item.title)).toEqual(['Bob in the team']);
    expect(got.recent[0]!.editor?.id).toBe('user_sd_tb');
    expect(got.activity.map((a) => a.type)).toEqual(['edited']);
    // The person's own space never shows the team's, nor the team's the person's own.
    const mine = await read(ada.auth);
    expect(mine.recent.map((r) => r.item.title)).toEqual(['Ada alone']);
  });

  it('answers 404 for a team the person is not in, and 400 for a team that is no id', async () => {
    const ada = await person('user_sd_out', { teams: [{ id: 'team_other' }] });
    const bob = await person('user_sd_in', { teams: [{ id: 'team_sdx' }] });
    await makeItem(bob.auth, { title: 'Secret', teamId: 'team_sdx' });
    const res = await dash(ada.auth, 'team_sdx');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
    expect((await dash(ada.auth, 'no spaces allowed')).status).toBe(400);
    // An empty `team` is the person's own space.
    expect((await dash(ada.auth, '')).status).toBe(200);
  });

  it('never lists an item reached through a link, nor anything Archived', async () => {
    const ada = await person('user_sd_la');
    const bob = await person('user_sd_lb');
    const linked = await makeItem(bob.auth, { title: 'Linked' });
    const made = await body<{ link: { code: string } }>(
      await call(`/items/${linked.id}/share`, {
        method: 'POST',
        auth: bob.auth,
        body: { level: 'view' },
      }),
    );
    await call(`/share/${made.link.code}`, { auth: ada.auth });
    const archived = await makeItem(ada.auth, { title: 'Archived' });
    await call(`/items/${archived.id}/archive`, { method: 'POST', auth: ada.auth });
    const got = await read(ada.auth);
    expect(got.items.count).toBe(0);
    expect(got.recent).toEqual([]);
    expect(got.activity).toEqual([]);
  });

  it('keeps to its limits: Recently Changed and Activity stop, counts say more past the cap', async () => {
    const ada = await person('user_sd_many');
    const now = Date.now();
    for (let k = 0; k < SPACE_DASH_RECENT_MAX + 3; k += 1) {
      const made = await makeItem(ada.auth, { title: `Item ${k}` });
      setTimes(made.id, now - k * MINUTE);
      for (let e = 0; e < 4; e += 1) event(made.id, 'edited', 'user_sd_many', now - k * MINUTE - e);
    }
    const got = await read(ada.auth);
    expect(got.recent).toHaveLength(SPACE_DASH_RECENT_MAX);
    expect(got.activity).toHaveLength(SPACE_DASH_ACTIVITY_MAX);
    // At most three of one item's events.
    const perItem = new Map<string, number>();
    for (const a of got.activity) perItem.set(a.item.id, (perItem.get(a.item.id) ?? 0) + 1);
    expect(Math.max(...perItem.values())).toBeLessThanOrEqual(3);
    expect(spaceDashCount(SPACE_DASH_COUNT_CAP + 1)).toEqual({
      count: SPACE_DASH_COUNT_CAP,
      more: true,
    });
  });

  it('reads only its own app for an app acting for a person', async () => {
    const ada = await person('user_sd_app');
    await makeItem(ada.auth, { title: 'Plan', app: 'liveplanner' });
    await makeItem(ada.auth, { title: 'Canvas', app: 'livediagram' });
    const all = await read(ada.auth);
    expect(all.items.count).toBe(2);
    const q = buildSpaceRecentQuery('p:user_sd_app', 'livediagram');
    const rows = h.db.sql.prepare(q.sql).all(...(q.args as SQLInputValue[])) as { title: string }[];
    expect(rows.map((r) => r.title)).toEqual(['Canvas']);
  });
});

const trashAt = (id: string, trashedAt: number, purgeAt: number | null) =>
  h.db.sql
    .prepare('UPDATE items SET trashed_at = ?, purge_at = ? WHERE id = ?')
    .run(trashedAt, purgeAt, id);
let linkN = 0;
const link = (
  itemId: string,
  level: 'view' | 'participate' | 'edit',
  extra: { public?: boolean; expiresAt?: number | null } = {},
) =>
  h.db.sql
    .prepare(
      `INSERT INTO share_links (code, item_id, level, expires_at, created_at, public) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      `sdl-${linkN++}`,
      itemId,
      level,
      extra.expiresAt ?? null,
      Date.now(),
      extra.public ? 1 : 0,
    );

describe('GET /space-dash?all=1: every space (Home, owner 2026-12-12)', () => {
  it('reads My Work and every team the person is in together, and nothing of a team they are not in', async () => {
    const ada = await person('user_sd_all', { teams: [{ id: 'team_sd_all' }] });
    const now = Date.now();
    const mine = await makeItem(ada.auth, { title: 'Mine' });
    const theirs = await makeItem(ada.auth, { title: 'The team’s', teamId: 'team_sd_all' });
    setTimes(mine.id, now - DAY, now - DAY);
    setTimes(theirs.id, now - MINUTE);
    const other = await person('user_sd_other', { teams: [{ id: 'team_sd_else' }] });
    await makeItem(other.auth, { title: 'Elsewhere', teamId: 'team_sd_else' });
    event(theirs.id, 'edited', 'user_sd_all', now - MINUTE);

    const got = await body<SpaceDash>(await call('/space-dash?all=1', { auth: ada.auth }));
    expect(got.items).toEqual({ count: 2, more: false });
    expect(got.added.count).toBeGreaterThanOrEqual(1);
    expect(got.changed).toEqual({ count: 2, more: false });
    expect(got.today).toEqual({ count: 1, more: false });
    expect(got.recent.map((r) => r.item.title)).toEqual(['The team’s', 'Mine']);
    expect(got.recent[0]!.editor?.id).toBe('user_sd_all');
    expect(got.activity.map((a) => a.item.title)).toContain('The team’s');
    expect(got.trash?.count).toEqual({ count: 0, more: false });
  });

  // D1 takes at most five terms in a compound SELECT and 100 bound parameters a statement (Home went without its
  // widgets for anyone in five teams or more); accounts caps a person at 50 teams.
  it('answers someone in the most teams an account may join, whole and by app', async () => {
    const teams = Array.from({ length: 50 }, (_, i) => ({ id: `team_sd_many_${i}` }));
    const ada = await person('user_sd_many', { teams });
    const now = Date.now();
    const mine = await makeItem(ada.auth, { title: 'Mine' });
    const last = await makeItem(ada.auth, { title: 'Last team', teamId: teams[49]!.id });
    const gone = await makeItem(ada.auth, { title: 'Gone', teamId: teams[30]!.id });
    setTimes(mine.id, now - MINUTE);
    setTimes(last.id, now);
    trashAt(gone.id, now - DAY, now + 2 * DAY);
    link(last.id, 'edit');
    for (const query of ['', '&app=liveplanner']) {
      const res = await call(`/space-dash?all=1${query}`, { auth: ada.auth });
      expect(res.status, query).toBe(200);
      const got = await body<SpaceDash>(res);
      expect(got.items).toEqual({ count: 2, more: false });
      expect(got.today).toEqual({ count: 2, more: false });
      expect(got.recent.map((r) => r.item.title)).toEqual(['Last team', 'Mine']);
      expect(got.activity.map((a) => a.item.title)).toContain('Last team');
      expect(got.trash?.items.map((i) => i.title)).toEqual(['Gone']);
      expect(got.links?.items.map((l) => l.item.title)).toEqual(['Last team']);
    }
  });

  it('takes every space as one parameter, each capped, filtered by app when an app reads it', () => {
    const scopes = ['p:a', 't:b'];
    const count = buildSpaceCountQuery(scopes, 'livediagram', { column: 'created_at', at: 1 });
    expect(count.sql).toContain('items_new_app');
    expect(count.args).toEqual(['livediagram', 1, '["p:a","t:b"]']);
    const recent = buildSpaceRecentQuery(scopes, 'livediagram');
    expect(recent.sql).toContain('items_live_app');
    expect(recent.args).toEqual(['["p:a","t:b"]', 'livediagram']);
    expect(buildSpaceRecentQuery(scopes, undefined).args).toEqual(['["p:a","t:b"]']);
    expect(buildSpaceActivityQuery(scopes, 'livediagram').args.length).toBeGreaterThan(0);
    expect(buildSpaceActivityQuery(scopes, undefined).args.length).toBeGreaterThan(0);
    expect(buildLinkCountQuery(scopes, 'livediagram', 5).sql).toContain('?');
    expect(buildLinkItemsQuery(scopes, undefined, 5).sql).toContain('?');
  });
});

describe('GET /space-dash: the Trash (Work Tracker 1687)', () => {
  it('counts the Trash, the next to go soonest first, and how many leave soon by the real dates', async () => {
    const ada = await person('user_sd_t');
    const now = Date.now();
    const titles = ['Tomorrow', 'Free soon', 'Later', 'Much later', 'Last'];
    const made = [];
    for (const title of titles) made.push(await makeItem(ada.auth, { title }));
    // Pro: 30 days; due tomorrow, in 3 days and in 19.
    trashAt(made[0]!.id, now - 29 * DAY, now - 29 * DAY + 30 * DAY);
    trashAt(made[2]!.id, now - 11 * DAY, null);
    trashAt(made[3]!.id, now - 1 * DAY, now + 29 * DAY);
    trashAt(made[4]!.id, now - 1 * MINUTE, now + 30 * DAY);
    // Free: 7 days, due in 2.
    trashAt(made[1]!.id, now - 5 * DAY, now + 2 * DAY);
    const live = await makeItem(ada.auth, { title: 'Live' });
    // With Pro on and no tier to learn, so each stored date stands (Pro off keeps everything 30 days).
    const env = { ...h.db.env, PRO_ENABLED: 'true' };
    const got = await body<SpaceDash>(await call('/space-dash', { auth: ada.auth, env }));
    expect(got.items.count).toBe(1);
    expect(got.recent.map((r) => r.item.title)).toEqual([live.title]);
    expect(got.trash!.count).toEqual({ count: 5, more: false });
    expect(got.trash!.items.map((i) => i.title)).toEqual(
      ['Tomorrow', 'Free soon', 'Later', 'Much later'].slice(0, SPACE_DASH_TRASH_MAX),
    );
    expect(got.trash!.items[0]!.purgeAt).toBe(now + DAY);
    expect(got.trash!.nextAt).toBe(now + DAY);
    // Tomorrow (the last of 30) and Free soon (the last 2 of 7) are leaving soon; Later has 19 days left.
    expect(got.trash!.soon).toBe(2);
    expect(got.trash!.soonBy).toBe(now + 2 * DAY);
  });

  it("holds what the person archived and then deleted, as their Trash does; a team's holds the team's", async () => {
    const ada = await person('user_sd_ta', { teams: [{ id: 'team_sd_t' }] });
    const bob = await person('user_sd_tb', { teams: [{ id: 'team_sd_t' }] });
    const archived = await makeItem(ada.auth, { title: 'Archived then deleted' });
    await call(`/items/${archived.id}/archive`, { method: 'POST', auth: ada.auth });
    await call(`/items/${archived.id}`, { method: 'DELETE', auth: ada.auth });
    const inTeam = await makeItem(ada.auth, { title: 'Team bin', teamId: 'team_sd_t' });
    await call(`/items/${inTeam.id}`, { method: 'DELETE', auth: ada.auth });
    const mine = await read(ada.auth);
    expect(mine.trash!.items.map((i) => i.title)).toEqual(['Archived then deleted']);
    // Every member sees the team's Trash, whoever deleted it.
    const team = await read(bob.auth, 'team_sd_t');
    expect(team.trash!.count.count).toBe(1);
    expect(team.trash!.items.map((i) => i.title)).toEqual(['Team bin']);
    expect((await read(bob.auth)).trash!.count.count).toBe(0);
  });

  it('answers an empty Trash with nothing due', async () => {
    const ada = await person('user_sd_te');
    const got = await read(ada.auth);
    expect(got.trash).toEqual({
      count: { count: 0, more: false },
      due: { count: 0, more: false },
      soon: 0,
      soonBy: null,
      nextAt: null,
      items: [],
    });
  });
});

describe('GET /space-dash: Shared by Link (Work Tracker 1687)', () => {
  it('counts each item once by its most open live link, and lists the ones to look at first', async () => {
    const ada = await person('user_sd_l', { teams: [{ id: 'team_sd_l' }] });
    const bob = await person('user_sd_lm', { teams: [{ id: 'team_sd_l' }] });
    const now = Date.now();
    const viewer = await makeItem(ada.auth, { title: 'Viewer', teamId: 'team_sd_l' });
    const editor = await makeItem(ada.auth, { title: 'Editor', teamId: 'team_sd_l' });
    const pub = await makeItem(ada.auth, { title: 'Public', teamId: 'team_sd_l' });
    const expiring = await makeItem(ada.auth, { title: 'Expiring', teamId: 'team_sd_l' });
    const expired = await makeItem(ada.auth, { title: 'Expired', teamId: 'team_sd_l' });
    const both = await makeItem(ada.auth, { title: 'Both', teamId: 'team_sd_l' });
    const trashed = await makeItem(ada.auth, { title: 'Trashed', teamId: 'team_sd_l' });
    const own = await makeItem(ada.auth, { title: 'Ada own' });
    setTimes(viewer.id, now);
    setTimes(editor.id, now - 5 * MINUTE);
    setTimes(pub.id, now - 6 * MINUTE);
    setTimes(expiring.id, now - 7 * MINUTE);
    setTimes(both.id, now - 2 * MINUTE);
    link(viewer.id, 'view');
    link(editor.id, 'edit');
    link(pub.id, 'view', { public: true });
    link(expiring.id, 'view', { expiresAt: now + 3 * DAY });
    link(expired.id, 'edit', { expiresAt: now - DAY });
    link(both.id, 'view');
    link(both.id, 'participate');
    link(trashed.id, 'edit');
    link(own.id, 'edit');
    await call(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth });

    // Any member sees the team's links, as each item's Share does.
    const got = (await read(bob.auth, 'team_sd_l')).links!;
    expect([got.files, got.edit, got.participate, got.view, got.public]).toEqual([5, 1, 1, 2, 1]);
    expect(got.items.map((l) => [l.item.title, l.level, l.public])).toEqual([
      ['Editor', 'edit', false],
      ['Public', 'view', true],
      ['Expiring', 'view', false],
      ['Viewer', 'view', false],
      ['Both', 'participate', false],
    ]);
    expect(got.items[2]!.expiresAt).toBe(now + 3 * DAY);
    // A person's own space counts only their own items' links.
    const mine = (await read(ada.auth)).links!;
    expect(mine.files).toBe(1);
    expect(mine.items.map((l) => l.item.title)).toEqual(['Ada own']);
  });

  it('keeps to its limit, and drops a row the read could not decorate', () => {
    expect(SPACE_DASH_LINKS_MAX).toBe(20);
    const got = linksOf(
      [
        { k: 'view', n: 2 },
        { k: 'files' as never, n: 9 },
      ],
      [{ id: 'gone', link_public: 0, link_rank: 9, link_expires_at: null } as never],
      new Map(),
    );
    expect(got).toEqual({ files: 2, edit: 0, participate: 0, view: 2, public: 0, items: [] });
  });
});

describe('the bound', () => {
  const plan = (sql: string, args: unknown[]) =>
    h.db.sql
      .prepare(`EXPLAIN QUERY PLAN ${sql}`)
      .all(...(args as SQLInputValue[]))
      .map((r) => String((r as { detail: string }).detail));
  const noScan = (lines: string[]) =>
    expect(lines.filter((l) => /\bSCAN (i|x|y|e|items|events)\b(?! USING)/.test(l))).toEqual([]);

  it('walks the live and newest indexes for the counts, and events_item for the editors and Activity', () => {
    for (const app of ['liveplanner', undefined] as const) {
      for (const since of [
        null,
        { column: 'updated_at', at: 1 },
        { column: 'created_at', at: 1 },
      ] as const) {
        const q = buildSpaceCountQuery('t:team', app, since);
        const lines = plan(q.sql, q.args);
        noScan(lines);
        const index =
          since?.column === 'created_at'
            ? app
              ? 'items_new_app'
              : 'items_new'
            : app
              ? 'items_live_app'
              : 'items_live';
        expect(lines.join('\n')).toContain(index);
      }
      for (const q of [
        buildSpaceCountQuery(['p:a', 't:team'], app, null),
        buildSpaceRecentQuery(['p:a', 't:team'], app),
        buildSpaceActivityQuery(['p:a', 't:team'], app),
      ]) {
        const every = plan(q.sql, q.args);
        noScan(every);
        expect(every.join('\n')).toContain(app ? 'items_live_app' : 'items_live');
      }
      const r = buildSpaceRecentQuery('t:team', app);
      const recent = plan(r.sql, r.args);
      noScan(recent);
      expect(recent.join('\n')).toContain('events_item');
      const a = buildSpaceActivityQuery('t:team', app);
      const activity = plan(a.sql, a.args);
      noScan(activity);
      expect(activity.join('\n')).toContain('events_item');
    }
  });

  it("walks the files alone for the space's File Storage", () => {
    const q = buildStoredFilesQuery(['p:a', 'a:a']);
    const lines = plan(q.sql, q.args);
    noScan(lines);
    expect(lines.join('\n')).toContain('items_live_app (scope=? AND app=?)');
    expect(lines.join('\n')).toContain('items_trash');
  });

  it('walks items_trash for the Trash and items_live with share_links_item for the links', () => {
    for (const app of ['liveplanner', undefined] as const) {
      for (const q of [
        buildTrashCountQuery(['p:a', 'a:a'], app),
        buildTrashDueQuery(['p:a', 'a:a'], app),
        buildTrashNextQuery(['t:team'], app),
      ]) {
        const lines = plan(q.sql, q.args);
        noScan(lines);
        expect(lines.join('\n')).toContain('items_trash');
      }
      for (const q of [
        buildLinkCountQuery('t:team', app, 1),
        buildLinkItemsQuery('t:team', app, 1),
        buildLinkCountQuery(['p:a', 't:team'], app, 1),
      ]) {
        const lines = plan(q.sql, q.args);
        noScan(lines);
        expect(lines.filter((l) => /\bSCAN sl\b/.test(l))).toEqual([]);
        expect(lines.join('\n')).toContain('share_links_item');
      }
    }
  });
});
