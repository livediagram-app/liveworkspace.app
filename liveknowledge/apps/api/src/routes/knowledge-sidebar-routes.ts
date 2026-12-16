// The sidebar's views over REST (docs/specs/030-knowledgebase/sidebar-views.md "The api"), under /api/documents/<id>/
// and answered inside the document's room:
//   GET  activity?before=&limit=   Recent: the activity log, newest first (every role, the whole knowledgebase)
// For You's `GET for-you` went with it (Work Tracker 1893).
// The dispatcher (knowledge-routes.ts) has already refused a link confined to one page.
import type { ActivityEntry, ActivityResponse } from '@liveknowledge/api-schema';
import { getParticipant } from '../person/profiles';
import { json, methodNotAllowed } from '../responses';
import { accountOf } from '../knowledge/knowledge-caller';
import { activityLimitOf, readActivity, type ActivityRow } from '../knowledge/page-activity';
import type { KnowledgeRoute } from './knowledge-routes';

/** The answer marks the caller's own rows, under an address the same for everyone: never kept by a browser. */
const PRIVATE = { 'Cache-Control': 'private, no-store' };
/** The most distinct people whose names one read of the log looks up. */
const NAMES_MAX = 40;

/** The names of the people the rows name by id alone, looked up once each. */
async function namesOf(
  route: KnowledgeRoute,
  rows: readonly ActivityRow[],
): Promise<Map<string, string>> {
  const ids = [...new Set(rows.filter((r) => !r.agent && !r.actorName).map((r) => r.actorId))];
  const found = await Promise.all(
    ids.slice(0, NAMES_MAX).map(async (id) => {
      const person = await getParticipant(route.ctx.env, id).catch(() => null);
      return [id, person?.name ?? ''] as const;
    }),
  );
  return new Map(found.filter(([, name]) => name !== ''));
}

async function handleActivity(route: KnowledgeRoute): Promise<Response> {
  const { ctx, document } = route;
  const params = new URL(ctx.request.url).searchParams;
  const before = params.get('before');
  const { rows, more } = await readActivity(ctx.env, {
    before: before === null ? undefined : Number(before),
    limit: activityLimitOf(params.get('limit')),
  });
  const names = await namesOf(route, rows);
  const linked = new Map(document.tabs.map((t) => [t.id, t.name] as const));
  const me = accountOf(ctx);
  const entries: ActivityEntry[] = rows.map((row) => ({
    id: String(row.id),
    tab: row.tab,
    title: linked.get(row.tab) || row.tabName,
    kind: row.kind,
    count: row.count,
    at: row.at,
    actor: row.agent
      ? { name: row.agent, agent: true }
      : { name: row.actorName || names.get(row.actorId) || 'Someone', agent: false },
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
