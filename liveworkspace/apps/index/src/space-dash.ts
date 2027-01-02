// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A space's dashboard"):
//
//   GET /space-dash?team=<id>   (no team: the person's own space; `all=1`: every space they are in, Home's)
//     → {items, added, changed, today, recent, activity, trash, links}
//
// One batch of bounded statements over the space's one scope: four counts that stop one row past the cap, the last
// changed items with their newest edit's actor, and the newest events of the last changed few, each walked through its
// own index (`items_live` or `items_live_app`, `items_new` or `items_new_app`, `events_item`). Only the space's scope:
// never what is archived (another scope), but for how many, which its Archive tab shows by, or anything reached
// through a link. Its Trash (Work Tracker 1687) is the one its Trash tab lists (the space's own and Archive scopes), walked through `items_trash`, and its share links
// are those of its own live items, through `share_links_item`: both bounded however large the space. A team answers only to its members,
// checked now (`inTeamNow`), so a member removed within the token's hour reads nothing.

import { isTrashExpired, trashLeavingSoon } from '@liveworkspace/api-schema/trash';
import {
  LIVE_NOW_MINUTES,
  SPACE_ACTIVITY_TYPES,
  SPACE_DASH_ACTIVITY_ITEMS,
  SPACE_DASH_ACTIVITY_MAX,
  SPACE_DASH_COUNT_CAP,
  SPACE_DASH_DAY_MS,
  SPACE_DASH_EVENTS_PER_ITEM,
  SPACE_DASH_LINK_EXPIRING_MS,
  SPACE_DASH_LINK_SCAN,
  SPACE_DASH_LINKS_MAX,
  SPACE_DASH_RECENT_MAX,
  SPACE_DASH_TRASH_MAX,
  SPACE_DASH_TRASH_SCAN,
  SPACE_DASH_USED_MAX,
  SPACE_DASH_WEEK_MS,
  isApp,
  isSpaceActivityType,
  spaceDashCount,
  type App,
  type SpaceDash,
  type SpaceDashLinkLevel,
  type SpaceDashLinks,
  type SpaceDashTrash,
  FILE_APP,
} from '@liveworkspace/index-client';
import {
  archivesOf,
  ownLiveScopes,
  ownScopes,
  scopesOf,
  spaceScopes,
  withArchives,
  type Person,
} from './auth';
import { archivedCountOf, buildArchivedCountQuery } from './archive-count';
import { isId } from './codec';
import type { PersonContext } from './context';
import { inTeamNow } from './fresh-teams';
import { buildMostUsedQuery } from './lists';
import {
  buildLiveNowQuery,
  buildPinsQuery,
  editorOf,
  liveCallsOf,
  type BuiltQuery,
  type LiveNowRow,
} from './home-dash';
import { badRequest, json, notFound } from './http';
import { decorate, ITEM_COLUMNS, LIVE_LINK, type ItemRow } from './rows';
import {
  longerStays,
  staysArg,
  trashDueSql,
  trashNameSql,
  type ShortStay,
  type TrashStays,
} from './trash-list';

const ACTIVITY_TYPES = JSON.stringify(SPACE_ACTIVITY_TYPES);

const scopeList = (s: string | readonly string[]): readonly string[] =>
  typeof s === 'string' ? [s] : s;

/** Several scopes' last changed live items (Home's "every space"): each scope's newest `limit` through its live
 *  index, then the newest `limit` of them all, as `id, updated_at`. Bounded by the scopes' count times `limit`. The
 *  scopes go in as one `json_each` parameter: a union of one arm each would pass D1's five terms at five teams, and
 *  its 100 bound parameters at a person's most teams. */
function liveScan(scopes: readonly string[], app: App | undefined, limit: number): BuiltQuery {
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  return {
    sql: `SELECT y.id, y.updated_at FROM json_each(?) s JOIN items y ON y.id IN (
          SELECT x.id FROM items x INDEXED BY ${index}
          WHERE x.scope = s.value AND x.trashed_at IS NULL${inApp}
          ORDER BY x.updated_at DESC, x.id DESC LIMIT ${limit})
        ORDER BY y.updated_at DESC, y.id DESC LIMIT ${limit}`,
    args: [JSON.stringify(scopes), ...(app ? [app] : [])],
  };
}

/** The live items of `scope` (in `app` when asked) counted one past the cap, optionally only those changed or made
 *  since `since`: one range of the live index (or the newest index, for `made`) that stops at the cap. */
export function buildSpaceCountQuery(
  scopeOrScopes: string | readonly string[],
  app: App | undefined,
  since: { column: 'updated_at' | 'created_at'; at: number } | null,
): BuiltQuery {
  const scopes = scopeList(scopeOrScopes);
  const made = since?.column === 'created_at';
  const index = made
    ? app
      ? 'items_new_app'
      : 'items_new'
    : app
      ? 'items_live_app'
      : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  const after = since ? ` AND x.${since.column} >= ?` : '';
  const capped = (scope: string) => `SELECT COUNT(*) FROM (SELECT 1 FROM items x INDEXED BY ${index}
    WHERE x.scope = ${scope} AND x.trashed_at IS NULL${inApp}${after} LIMIT ${SPACE_DASH_COUNT_CAP + 1})`;
  const rest = [...(app ? [app] : []), ...(since ? [since.at] : [])];
  if (scopes.length === 1)
    return { sql: `SELECT (${capped('?')}) AS n`, args: [scopes[0]!, ...rest] };
  // Every space the person is in (Home): each scope's own capped range, added up (the answer caps the whole).
  return {
    sql: `SELECT COALESCE(SUM((${capped('s.value')})), 0) AS n FROM json_each(?) s`,
    args: [...rest, JSON.stringify(scopes)],
  };
}

/** The space's last changed live items, with the actor of each one's newest `edited` event as `[id, name, agent]`. */
export function buildSpaceRecentQuery(
  scopeOrScopes: string | readonly string[],
  app: App | undefined,
): BuiltQuery {
  const scopes = scopeList(scopeOrScopes);
  if (scopes.length !== 1) {
    const scan = liveScan(scopes, app, SPACE_DASH_RECENT_MAX);
    const sql = `SELECT ${ITEM_COLUMNS}, (SELECT json_array(e.actor_id, e.actor_name, CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.agent') END) FROM events e INDEXED BY events_item
        WHERE e.item_id = i.id AND e.type = 'edited' ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) AS editor
    FROM (${scan.sql}) r JOIN items i ON i.id = r.id
    ORDER BY i.updated_at DESC, i.id DESC LIMIT ${SPACE_DASH_RECENT_MAX}`;
    return { sql, args: scan.args };
  }
  const scope = scopes[0]!;
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND i.app = ?' : '';
  const sql = `SELECT ${ITEM_COLUMNS}, (SELECT json_array(e.actor_id, e.actor_name, CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.agent') END) FROM events e INDEXED BY events_item
        WHERE e.item_id = i.id AND e.type = 'edited' ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) AS editor
    FROM items i INDEXED BY ${index}
    WHERE i.scope = ? AND i.trashed_at IS NULL${inApp}
    ORDER BY i.updated_at DESC, i.id DESC LIMIT ${SPACE_DASH_RECENT_MAX}`;
  return { sql, args: [scope, ...(app ? [app] : [])] };
}

/** The newest events every member may read on the space's last changed few items: a few per item through
 *  `events_item`, the newest first, at most SPACE_DASH_ACTIVITY_MAX. */
export function buildSpaceActivityQuery(
  scopeOrScopes: string | readonly string[],
  app: App | undefined,
): BuiltQuery {
  const scopes = scopeList(scopeOrScopes);
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  const scan =
    scopes.length === 1
      ? {
          sql: `SELECT x.id FROM items x INDEXED BY ${index}
        WHERE x.scope = ? AND x.trashed_at IS NULL${inApp}
        ORDER BY x.updated_at DESC, x.id DESC LIMIT ${SPACE_DASH_ACTIVITY_ITEMS}`,
          args: [scopes[0]!, ...(app ? [app] : [])],
        }
      : liveScan(scopes, app, SPACE_DASH_ACTIVITY_ITEMS);
  const sql = `SELECT ${ITEM_COLUMNS}, e.id AS event_id, e.type AS event_type, e.occurred_at AS event_at,
      json_array(e.actor_id, e.actor_name, CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.agent') END) AS editor
    FROM (${scan.sql}) r
    JOIN items i ON i.id = r.id
    JOIN events e ON e.id IN (SELECT y.id FROM events y INDEXED BY events_item
        WHERE y.item_id = r.id AND y.type IN (SELECT value FROM json_each(?))
        ORDER BY y.occurred_at DESC, y.id DESC LIMIT ${SPACE_DASH_EVENTS_PER_ITEM})
    ORDER BY e.occurred_at DESC, e.id DESC LIMIT ${SPACE_DASH_ACTIVITY_MAX}`;
  return { sql, args: [...scan.args, ACTIVITY_TYPES] };
}

/** The files the scopes hold and their bytes, for the File Storage card: whichever app is picked, since the storage is
 *  the space's. Files alone are walked, live through `items_live_app` and trashed through `items_trash`. */
export function buildStoredFilesQuery(scopes: readonly string[]): BuiltQuery {
  const held = (
    index: string,
    trashed: string,
  ) => `SELECT x.summary FROM items x INDEXED BY ${index}
    WHERE x.scope IN (SELECT value FROM json_each(?)) AND x.app = '${FILE_APP}' AND x.trashed_at IS ${trashed}`;
  const sql = `SELECT COUNT(*) AS n, COALESCE(SUM(json_extract(summary, '$.file.size')), 0) AS bytes FROM (
    ${held('items_live_app', 'NULL')} UNION ALL ${held('items_trash', 'NOT NULL')})`;
  const list = JSON.stringify(scopes);
  return { sql, args: [list, list] };
}

/** The Trash's scopes (its Trash tab's: a person's own and Archived, a team's) counted one past the cap through
 *  `items_trash`. */
export function buildTrashCountQuery(scopes: readonly string[], app: App | undefined): BuiltQuery {
  const inApp = app ? ' AND x.app = ?' : '';
  const sql = `SELECT COUNT(*) AS n FROM (SELECT 1 FROM items x INDEXED BY items_trash
    WHERE x.scope IN (SELECT value FROM json_each(?)) AND x.trashed_at IS NOT NULL${inApp} LIMIT ${SPACE_DASH_COUNT_CAP + 1})`;
  return { sql, args: [JSON.stringify(scopes), ...(app ? [app] : [])] };
}

/** Each scope's trashed items, at most `limit` of each through `items_trash`, as `cols` with their due date (`due`, the
 *  one the Trash shows: trash-list.ts). One bounded walk a scope, so a vast Trash costs the same; the scopes are one
 *  parameter (`liveScan`). */
function trashScan(
  scopes: readonly string[],
  app: App | undefined,
  cols: string,
  limit: number,
  stays?: TrashStays,
) {
  const inApp = app ? ' AND y.app = ?' : '';
  return {
    sql: `SELECT ${cols}, ${trashDueSql('x')} AS due
      FROM json_each(?) s JOIN items x ON x.id IN (
        SELECT y.id FROM items y INDEXED BY items_trash
        WHERE y.scope = s.key AND y.trashed_at IS NOT NULL${inApp}
        ORDER BY y.updated_at ASC, y.id ASC LIMIT ${limit})`,
    args: [staysArg(scopes, stays), ...(app ? [app] : [])],
  };
}

/** Every walked trashed item's dates, for the next date and how many go at the next clean-up or are leaving soon: one
 *  row a scope past the walk, which says there are more. */
export function buildTrashDueQuery(
  scopes: readonly string[],
  app: App | undefined,
  stays?: TrashStays,
): BuiltQuery {
  return trashScan(
    scopes,
    app,
    'x.scope, x.trashed_at, x.purge_at',
    SPACE_DASH_TRASH_SCAN + 1,
    stays,
  );
}

/** The next SPACE_DASH_TRASH_MAX to go, whole, in the Trash's own order. */
export function buildTrashNextQuery(
  scopes: readonly string[],
  app: App | undefined,
  stays?: TrashStays,
): BuiltQuery {
  const cols = `x.id, ${trashNameSql('x')} AS name`;
  const scan = trashScan(scopes, app, cols, SPACE_DASH_TRASH_SCAN, stays);
  const sql = `SELECT ${ITEM_COLUMNS} FROM (SELECT id, name, due FROM (${scan.sql}) ORDER BY due, name, id LIMIT ${SPACE_DASH_TRASH_MAX}) t
    JOIN items i ON i.id = t.id ORDER BY t.due, t.name, t.id`;
  return { sql, args: scan.args };
}

/** The space's live items with a live share link, each once by its most open link: the last changed
 *  SPACE_DASH_LINK_SCAN of them through `items_live`, each item's links through `share_links_item`. */
function linkedItems(scopeOrScopes: string | readonly string[], app: App | undefined, now: number) {
  const scopes = scopeList(scopeOrScopes);
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  const scan =
    scopes.length === 1
      ? {
          sql: `SELECT x.id, x.updated_at FROM items x INDEXED BY ${index}
        WHERE x.scope = ? AND x.trashed_at IS NULL${inApp}
        ORDER BY x.updated_at DESC, x.id DESC LIMIT ${SPACE_DASH_LINK_SCAN}`,
          args: [scopes[0]!, ...(app ? [app] : [])],
        }
      : liveScan(scopes, app, SPACE_DASH_LINK_SCAN);
  const sql = `SELECT r.id, r.updated_at, MAX(sl.public) AS pub,
      MAX(CASE sl.level WHEN 'edit' THEN 3 WHEN 'participate' THEN 2 ELSE 1 END) AS rank,
      MIN(sl.expires_at) AS expires_at
    FROM (${scan.sql}) r
    JOIN share_links sl INDEXED BY share_links_item ON sl.item_id = r.id
    WHERE ${LIVE_LINK('sl')}
    GROUP BY r.id`;
  return { sql, args: [...scan.args, now] };
}

/** How many of the space's items are open by link, by each one's most open link. */
export function buildLinkCountQuery(
  scope: string | readonly string[],
  app: App | undefined,
  now: number,
): BuiltQuery {
  const linked = linkedItems(scope, app, now);
  const sql = `SELECT CASE WHEN pub = 1 THEN 'public' WHEN rank = 3 THEN 'edit' WHEN rank = 2 THEN 'participate' ELSE 'view' END AS k,
      COUNT(*) AS n FROM (${linked.sql}) GROUP BY k`;
  return { sql, args: linked.args };
}

/** The items open by link to look at first (an Editor or public link, or one expiring within the week), then the last
 *  changed, whole. */
export function buildLinkItemsQuery(
  scope: string | readonly string[],
  app: App | undefined,
  now: number,
): BuiltQuery {
  const linked = linkedItems(scope, app, now);
  const sql = `SELECT ${ITEM_COLUMNS}, l.pub AS link_public, l.rank AS link_rank, l.expires_at AS link_expires_at
    FROM (${linked.sql}) l JOIN items i ON i.id = l.id
    ORDER BY (l.pub = 1 OR l.rank = 3 OR (l.expires_at IS NOT NULL AND l.expires_at < ?)) DESC,
      l.updated_at DESC, l.id DESC
    LIMIT ${SPACE_DASH_LINKS_MAX}`;
  return { sql, args: [...linked.args, now + SPACE_DASH_LINK_EXPIRING_MS] };
}

const LEVEL_OF_RANK: Record<number, SpaceDashLinkLevel> = {
  3: 'edit',
  2: 'participate',
  1: 'view',
};

type RecentRow = ItemRow & { editor: string | null };
type DueRow = { scope: string; trashed_at: number; purge_at: number | null; due: number };
type LinkRow = ItemRow & {
  link_public: number;
  link_rank: number;
  link_expires_at: number | null;
};
type ActivityRow = ItemRow & {
  event_id: string;
  event_type: string;
  event_at: number;
  editor: string | null;
};

/** The space a request names: the person's own scope, a team's they are in now, or why not. */
async function scopeOfRequest(
  ctx: PersonContext,
): Promise<{ scope: string | string[]; trash: string[] } | { refused: Response }> {
  const { person, url, env } = ctx;
  // The Drive mirror and the data export read no dashboards; a grant-only caller never gets this far.
  if (person.drive || person.export) return { refused: notFound() };
  const team = url.searchParams.get('team');
  // Home's widgets (one-explorer.md "One set of widgets"): every space the person is in, their own and each team
  // their token names.
  if (url.searchParams.get('all') === '1') {
    const scope =
      person.kind === 'account' && !person.app
        ? scopesOf({ ...person, teams: person.teams.filter(isId) })
        : ownLiveScopes(person);
    return { scope, trash: withArchives(person.id, scope) };
  }
  // A space's Trash holds what was archived and then deleted too, as GET /trash lists it.
  if (team === null || team === '')
    return { scope: ownLiveScopes(person), trash: ownScopes(person) };
  if (!isId(team)) return { refused: badRequest('invalid_team') };
  if (!(await inTeamNow(env, person, team))) return { refused: notFound() };
  const scope = spaceScopes(team);
  return { scope, trash: withArchives(person.id, scope) };
}

/** GET /space-dash. */
export async function handleSpaceDash(ctx: PersonContext): Promise<Response> {
  if (ctx.request.method !== 'GET' || ctx.segments.length !== 1) return notFound();
  const at = await scopeOfRequest(ctx);
  if ('refused' in at) return at.refused;
  // `app`: one app's items only, as the Explorer's Which apps narrows to it (one-explorer.md "One set of widgets").
  // An app acting for a person is held to its own, whatever it asks.
  const asked = new URL(ctx.request.url).searchParams.get('app');
  if (asked !== null && !isApp(asked)) return badRequest('invalid_app');
  const person = ctx.person.app || !asked ? ctx.person : { ...ctx.person, app: asked };
  return json(await readSpaceDash(ctx, person, at.scope, Date.now(), at.trash));
}

/** The dashboard of one scope the person reaches, in one batch. */
export async function readSpaceDash(
  ctx: Pick<PersonContext, 'env'>,
  person: Person,
  scope: string | readonly string[],
  now: number,
  trashScopes: readonly string[] = typeof scope === 'string' ? [scope] : scope,
): Promise<SpaceDash> {
  const db = ctx.env.INDEX_DB;
  const app = person.app;
  const week = now - SPACE_DASH_WEEK_MS;
  const scopeList = typeof scope === 'string' ? [scope] : scope;
  const queries = [
    buildSpaceCountQuery(scope, app, null),
    buildSpaceCountQuery(scope, app, { column: 'created_at', at: week }),
    buildSpaceCountQuery(scope, app, { column: 'updated_at', at: week }),
    buildSpaceCountQuery(scope, app, { column: 'updated_at', at: now - SPACE_DASH_DAY_MS }),
    buildSpaceRecentQuery(scope, app),
    buildSpaceActivityQuery(scope, app),
    buildTrashCountQuery(trashScopes, app),
    buildTrashDueQuery(trashScopes, app),
    buildTrashNextQuery(trashScopes, app),
    buildLinkCountQuery(scope, app, now),
    buildLinkItemsQuery(scope, app, now),
    // Live Now, offered on a space's Dashboard too (owner, 2026-12-13): this space's items changed in the past hour.
    buildLiveNowQuery(scopeList, app, LIVE_NOW_MINUTES, now),
    // Pinned and Most Used on a space's Dashboard (owner, 2026-12-13): the person's own, in this space's scopes.
    buildPinsQuery(person, now, app, scopeList),
    buildMostUsedQuery(person, { app, scopes: [...scopeList], limit: SPACE_DASH_USED_MAX }, now),
    buildArchivedCountQuery(archivesOf(person.id, scopeList), app),
    buildStoredFilesQuery(trashScopes),
  ];
  const answers = await db.batch(queries.map((q) => db.prepare(q.sql).bind(...q.args)));
  const count = (i: number) =>
    spaceDashCount((answers[i] as D1Result<{ n: number }>).results[0]?.n ?? 0);
  const recentRows = (answers[4] as D1Result<RecentRow>).results;
  const activityRows = (answers[5] as D1Result<ActivityRow>).results.filter((r) =>
    isSpaceActivityType(r.event_type),
  );
  let dueRows = (answers[7] as D1Result<DueRow>).results;
  let nextRows = (answers[8] as D1Result<ItemRow>).results;
  // A space whose tier now keeps longer than its stored dates (an upgrade): the Trash shows the later ones, so its
  // figures and next few are read again by those. Nothing is stored here (trash-retention.ts).
  const stays = await longerStays(ctx.env, shortestStays(dueRows));
  if (stays) {
    const again = [
      buildTrashDueQuery(trashScopes, app, stays),
      buildTrashNextQuery(trashScopes, app, stays),
    ];
    const read = await db.batch(again.map((q) => db.prepare(q.sql).bind(...q.args)));
    dueRows = (read[0] as D1Result<DueRow>).results;
    nextRows = (read[1] as D1Result<ItemRow>).results;
  }
  const linkCounts = (answers[9] as D1Result<{ k: keyof SpaceDashLinks; n: number }>).results;
  const linkRows = (answers[10] as D1Result<LinkRow>).results;
  const liveRows = (answers[11] as D1Result<LiveNowRow>).results;
  const pinRows = (answers[12] as D1Result<ItemRow>).results;
  const stored = (answers[15] as D1Result<{ n: number; bytes: number }>).results[0];
  const usedRows = (answers[13] as D1Result<ItemRow & { use_opens: number }>).results;
  // Each item once, decorated as the lists' are: a row the person cannot reach is dropped.
  const rows = new Map<string, ItemRow>();
  for (const r of [
    ...recentRows,
    ...activityRows,
    ...nextRows,
    ...linkRows,
    ...liveRows,
    ...pinRows,
    ...usedRows,
  ])
    if (!rows.has(r.id)) rows.set(r.id, r);
  const items = new Map(
    (await decorate(ctx.env, person, [...rows.values()])).map((i) => [i.id, i]),
  );
  for (const r of stays ? nextRows : []) {
    const item = items.get(r.id);
    if (item?.trashedAt && item.purgeAt)
      item.purgeAt = Math.max(item.purgeAt, item.trashedAt + (stays![r.scope] ?? 0));
  }
  return {
    items: count(0),
    added: count(1),
    changed: count(2),
    today: count(3),
    recent: recentRows.flatMap((r) => {
      const item = items.get(r.id);
      return item ? [{ item, editedAt: r.updated_at, editor: editorOf(r.editor) }] : [];
    }),
    activity: activityRows.flatMap((r) => {
      const item = items.get(r.id);
      return item && isSpaceActivityType(r.event_type)
        ? [{ id: r.event_id, type: r.event_type, at: r.event_at, editor: editorOf(r.editor), item }]
        : [];
    }),
    trash: trashOf(count(6), dueRows, nextRows, items, now),
    archived: archivedCountOf(answers[14]),
    links: linksOf(linkCounts, linkRows, items),
    live: await liveOf(ctx, liveRows, items, now),
    pins: pinRows.flatMap((r) => items.get(r.id) ?? []),
    used: usedRows.flatMap((r) => {
      const item = items.get(r.id);
      return item ? [{ item, opens: r.use_opens }] : [];
    }),
    // Calls (owner, 2026-12-13): the live calls on the items this answer holds, one bounded statement.
    calls: await liveCallsOf(ctx.env, [...items.keys()], now),
    files: { count: stored?.n ?? 0, bytes: stored?.bytes ?? 0 },
  };
}

/** The shortest stay stored in each scope the due walk read. */
function shortestStays(rows: readonly DueRow[]): ShortStay[] {
  const shortest = new Map<string, number>();
  for (const { scope, trashed_at, purge_at } of rows) {
    if (purge_at === null) continue;
    shortest.set(scope, Math.min(shortest.get(scope) ?? Infinity, purge_at - trashed_at));
  }
  return [...shortest].map(([scope, stay]) => ({ scope, stay }));
}

/** The Trash's figures from its rows: when the next goes, how many go at the next clean-up (`isTrashExpired`, the rule
 *  the Trash's own words follow), and how many are leaving soon and by when. */
export function trashOf(
  count: SpaceDash['items'],
  due: readonly DueRow[],
  next: readonly ItemRow[],
  items: ReadonlyMap<string, SpaceDashTrash['items'][number]>,
  now: number,
): SpaceDashTrash {
  let soon = 0;
  let soonBy: number | null = null;
  let nextAt: number | null = null;
  let going = 0;
  let more = false;
  const walked = new Map<string, number>();
  for (const row of due) {
    const n = (walked.get(row.scope) ?? 0) + 1;
    walked.set(row.scope, n);
    // The row past the walk only says there are more.
    if (n > SPACE_DASH_TRASH_SCAN) {
      more = true;
      continue;
    }
    nextAt = Math.min(nextAt ?? row.due, row.due);
    if (isTrashExpired(row.trashed_at, now, row.due)) going += 1;
    if (!trashLeavingSoon(row.trashed_at, now, row.due)) continue;
    soon += 1;
    soonBy = Math.max(soonBy ?? 0, row.due);
  }
  return {
    count,
    due: { count: going, more },
    soon,
    soonBy,
    nextAt,
    items: next.flatMap((r) => {
      const item = items.get(r.id);
      return item ? [item] : [];
    }),
  };
}

/** The share links' figures and rows. */
export function linksOf(
  counts: readonly { k: keyof SpaceDashLinks; n: number }[],
  rows: readonly LinkRow[],
  items: ReadonlyMap<string, SpaceDashTrash['items'][number]>,
): SpaceDashLinks {
  const links: SpaceDashLinks = {
    files: 0,
    edit: 0,
    participate: 0,
    view: 0,
    public: 0,
    items: [],
  };
  for (const { k, n } of counts) {
    if (k === 'edit' || k === 'participate' || k === 'view' || k === 'public') {
      links[k] = n;
      links.files += n;
    }
  }
  links.items = rows.flatMap((r) => {
    const item = items.get(r.id);
    return item
      ? [
          {
            item,
            level: LEVEL_OF_RANK[r.link_rank] ?? 'view',
            public: r.link_public === 1,
            expiresAt: r.link_expires_at ?? null,
          },
        ]
      : [];
  });
  return links;
}

/** Live Now's rows, each with its live call: one statement, asked only when there is a row. */
async function liveOf(
  ctx: Pick<PersonContext, 'env'>,
  rows: readonly LiveNowRow[],
  items: ReadonlyMap<string, SpaceDash['recent'][number]['item']>,
  now: number,
): Promise<NonNullable<SpaceDash['live']>> {
  const shown = rows.filter((r) => items.has(r.id));
  if (shown.length === 0) return [];
  const calls = await liveCallsOf(
    ctx.env,
    shown.map((r) => r.id),
    now,
  );
  return shown.map((r) => ({
    item: items.get(r.id)!,
    editedAt: r.updated_at,
    editor: editorOf(r.editor),
    call: calls[r.id] ?? null,
  }));
}
