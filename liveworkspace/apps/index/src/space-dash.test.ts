// A space's Dashboard (`GET /space-dash`, space-dash.ts): the counts, Recently Changed with the last editor, Activity
// from the events every member may read, only the space's own scope (never the Trash, Archived, a link's or another
// person's), a team answering only to its members, and the bound: each statement walks its own index, never the table.
import {
  SPACE_DASH_ACTIVITY_MAX,
  SPACE_DASH_COUNT_CAP,
  SPACE_DASH_RECENT_MAX,
  spaceDashCount,
  type SpaceDash,
} from '@liveworkspace/index-client';
import type { SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { buildSpaceActivityQuery, buildSpaceCountQuery, buildSpaceRecentQuery } from './space-dash';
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
});
