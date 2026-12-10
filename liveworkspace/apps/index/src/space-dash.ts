// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A space's dashboard"):
//
//   GET /space-dash?team=<id>   (no team: the person's own space)   → {items, added, changed, today, recent, activity}
//
// One batch of bounded statements over the space's one scope: four counts that stop one row past the cap, the last
// changed items with their newest edit's actor, and the newest events of the last changed few, each walked through its
// own index (`items_live` or `items_live_app`, `items_new` or `items_new_app`, `events_item`). Only the space's scope:
// never the Trash, Archived (another scope) or anything reached through a link. A team answers only to its members,
// checked now (`inTeamNow`), so a member removed within the token's hour reads nothing.

import {
  SPACE_ACTIVITY_TYPES,
  SPACE_DASH_ACTIVITY_ITEMS,
  SPACE_DASH_ACTIVITY_MAX,
  SPACE_DASH_COUNT_CAP,
  SPACE_DASH_DAY_MS,
  SPACE_DASH_EVENTS_PER_ITEM,
  SPACE_DASH_RECENT_MAX,
  SPACE_DASH_WEEK_MS,
  isSpaceActivityType,
  spaceDashCount,
  type App,
  type SpaceDash,
} from '@liveworkspace/index-client';
import { personalScope, teamScope, type Person } from './auth';
import { isId } from './codec';
import type { PersonContext } from './context';
import { inTeamNow } from './fresh-teams';
import { editorOf, type BuiltQuery } from './home-dash';
import { badRequest, json, notFound } from './http';
import { decorate, ITEM_COLUMNS, type ItemRow } from './rows';

const ACTIVITY_TYPES = JSON.stringify(SPACE_ACTIVITY_TYPES);

/** The live items of `scope` (in `app` when asked) counted one past the cap, optionally only those changed or made
 *  since `since`: one range of the live index (or the newest index, for `made`) that stops at the cap. */
export function buildSpaceCountQuery(
  scope: string,
  app: App | undefined,
  since: { column: 'updated_at' | 'created_at'; at: number } | null,
): BuiltQuery {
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
  const sql = `SELECT COUNT(*) AS n FROM (SELECT 1 FROM items x INDEXED BY ${index}
    WHERE x.scope = ? AND x.trashed_at IS NULL${inApp}${after} LIMIT ${SPACE_DASH_COUNT_CAP + 1})`;
  return { sql, args: [scope, ...(app ? [app] : []), ...(since ? [since.at] : [])] };
}

/** The space's last changed live items, with the actor of each one's newest `edited` event as `[id, name, agent]`. */
export function buildSpaceRecentQuery(scope: string, app: App | undefined): BuiltQuery {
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
export function buildSpaceActivityQuery(scope: string, app: App | undefined): BuiltQuery {
  const index = app ? 'items_live_app' : 'items_live';
  const inApp = app ? ' AND x.app = ?' : '';
  const sql = `SELECT ${ITEM_COLUMNS}, e.id AS event_id, e.type AS event_type, e.occurred_at AS event_at,
      json_array(e.actor_id, e.actor_name, CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.agent') END) AS editor
    FROM (SELECT x.id FROM items x INDEXED BY ${index}
        WHERE x.scope = ? AND x.trashed_at IS NULL${inApp}
        ORDER BY x.updated_at DESC, x.id DESC LIMIT ${SPACE_DASH_ACTIVITY_ITEMS}) r
    JOIN items i ON i.id = r.id
    JOIN events e ON e.id IN (SELECT y.id FROM events y INDEXED BY events_item
        WHERE y.item_id = r.id AND y.type IN (SELECT value FROM json_each(?))
        ORDER BY y.occurred_at DESC, y.id DESC LIMIT ${SPACE_DASH_EVENTS_PER_ITEM})
    ORDER BY e.occurred_at DESC, e.id DESC LIMIT ${SPACE_DASH_ACTIVITY_MAX}`;
  return { sql, args: [scope, ...(app ? [app] : []), ACTIVITY_TYPES] };
}

type RecentRow = ItemRow & { editor: string | null };
type ActivityRow = ItemRow & {
  event_id: string;
  event_type: string;
  event_at: number;
  editor: string | null;
};

/** The space a request names: the person's own scope, a team's they are in now, or why not. */
async function scopeOfRequest(
  ctx: PersonContext,
): Promise<{ scope: string } | { refused: Response }> {
  const { person, url, env } = ctx;
  // The Drive mirror and the data export read no dashboards; a grant-only caller never gets this far.
  if (person.drive || person.export) return { refused: notFound() };
  const team = url.searchParams.get('team');
  if (team === null || team === '') return { scope: personalScope(person.id) };
  if (!isId(team)) return { refused: badRequest('invalid_team') };
  if (!(await inTeamNow(env, person, team))) return { refused: notFound() };
  return { scope: teamScope(team) };
}

/** GET /space-dash. */
export async function handleSpaceDash(ctx: PersonContext): Promise<Response> {
  if (ctx.request.method !== 'GET' || ctx.segments.length !== 1) return notFound();
  const at = await scopeOfRequest(ctx);
  if ('refused' in at) return at.refused;
  return json(await readSpaceDash(ctx, ctx.person, at.scope, Date.now()));
}

/** The dashboard of one scope the person reaches, in one batch. */
export async function readSpaceDash(
  ctx: Pick<PersonContext, 'env'>,
  person: Person,
  scope: string,
  now: number,
): Promise<SpaceDash> {
  const db = ctx.env.INDEX_DB;
  const app = person.app;
  const week = now - SPACE_DASH_WEEK_MS;
  const queries = [
    buildSpaceCountQuery(scope, app, null),
    buildSpaceCountQuery(scope, app, { column: 'created_at', at: week }),
    buildSpaceCountQuery(scope, app, { column: 'updated_at', at: week }),
    buildSpaceCountQuery(scope, app, { column: 'updated_at', at: now - SPACE_DASH_DAY_MS }),
    buildSpaceRecentQuery(scope, app),
    buildSpaceActivityQuery(scope, app),
  ];
  const answers = await db.batch(queries.map((q) => db.prepare(q.sql).bind(...q.args)));
  const count = (i: number) =>
    spaceDashCount((answers[i] as D1Result<{ n: number }>).results[0]?.n ?? 0);
  const recentRows = (answers[4] as D1Result<RecentRow>).results;
  const activityRows = (answers[5] as D1Result<ActivityRow>).results.filter((r) =>
    isSpaceActivityType(r.event_type),
  );
  // Each item once, decorated as the lists' are: a row the person cannot reach is dropped.
  const rows = new Map<string, ItemRow>();
  for (const r of [...recentRows, ...activityRows]) if (!rows.has(r.id)) rows.set(r.id, r);
  const items = new Map(
    (await decorate(ctx.env, person, [...rows.values()])).map((i) => [i.id, i]),
  );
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
  };
}
