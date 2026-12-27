// The sidebar's views over REST (docs/specs/030-knowledgebase/sidebar-views.md "The api"), under /api/documents/<id>/
// and answered inside the document's room:
//   GET  activity?before=&beforeId=&limit=   Recent: the activity log, newest first (every role, the whole knowledgebase)
// For You's `GET for-you` went with it (Work Tracker 1893).
// The dispatcher (knowledge-routes.ts) has already refused a link confined to one page.
import type { ActivityEntry, ActivityResponse } from '@liveknowledge/api-schema';
import { getParticipants } from '../person/profiles';
import { json, methodNotAllowed } from '../responses';
import { accountOf } from '../knowledge/knowledge-caller';
import { activityLimitOf, readActivity, type ActivityRow } from '../knowledge/page-activity';
import type { KnowledgeRoute } from './knowledge-routes';

/** The answer marks the caller's own rows, under an address the same for everyone: never kept by a browser. */
const PRIVATE = { 'Cache-Control': 'private, no-store' };
/** The most distinct people whose names and colours one read of the log looks up. */
const PEOPLE_MAX = 40;

type Person = { name: string; color?: string | undefined };

/** The people the rows name by id (each writer, and each agent's owner), their name and colour preference, in one
 *  profiles read for the page of rows, never a read per row (Work Tracker 1900). A failed read names no one. */
async function peopleOf(
  route: KnowledgeRoute,
  rows: readonly ActivityRow[],
): Promise<Map<string, Person>> {
  const ids = [...new Set(rows.map((r) => r.actorId))].slice(0, PEOPLE_MAX);
  const found = await getParticipants(route.ctx.env, ids).catch(
    () => new Map<string, { name: string; color?: string }>(),
  );
  const people = new Map<string, Person>();
  for (const [id, p] of found) people.set(id, { name: p.name.trim(), color: p.color });
  return people;
}

/** Who a row names: a person by the name the change was made under, an agent by its own with its owner's name; the
 *  colour is the person's, an agent's its owner's, where they set one. */
function actorOf(row: ActivityRow, people: ReadonlyMap<string, Person>): ActivityEntry['actor'] {
  const person = people.get(row.actorId);
  const name = row.actorName || person?.name || '';
  const color = person?.color ? { color: person.color } : {};
  if (row.agent)
    return { name: row.agent, agent: true, ...(name ? { owner: name } : {}), ...color };
  return { name: name || 'Someone', agent: false, ...color };
}

async function handleActivity(route: KnowledgeRoute): Promise<Response> {
  const { ctx, document } = route;
  const params = new URL(ctx.request.url).searchParams;
  const before = params.get('before');
  const { rows, more } = await readActivity(ctx.env, {
    before: before === null ? undefined : Number(before),
    beforeId: Number(params.get('beforeId') ?? 0),
    limit: activityLimitOf(params.get('limit')),
  });
  const people = await peopleOf(route, rows);
  const linked = new Map(document.tabs.map((t) => [t.id, t.name] as const));
  const me = accountOf(ctx);
  const entries: ActivityEntry[] = rows.map((row) => ({
    id: String(row.id),
    tab: row.tab,
    title: linked.get(row.tab) || row.tabName,
    kind: row.kind,
    count: row.count,
    at: row.at,
    actor: actorOf(row, people),
    mine: me !== null && row.actorId === me && !row.agent,
    // A page in the Trash is out of the tab list and keeps its rows; a page deleted for good took them with it.
    trashed: !linked.has(row.tab),
  }));
  const body: ActivityResponse = { entries, more };
  return json(body, { headers: PRIVATE });
}

/** Null when the path is not the route. */
export async function handleSidebarRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { segments, request } = route.ctx;
  if (segments.length !== 4) return null;
  if (segments[3] === 'activity')
    return request.method === 'GET' ? handleActivity(route) : methodNotAllowed();
  return null;
}
