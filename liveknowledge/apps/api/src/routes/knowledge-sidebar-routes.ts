// The sidebar's views over REST (docs/specs/030-knowledgebase/sidebar-views.md "The api"), each under
// /api/documents/<id>/ and answered inside the document's room:
//   GET  activity?before=&limit=   Recent: the activity log, newest first (every role, the whole knowledgebase)
//   GET  for-you                   what only the room knows of the caller's For You (a person signed in)
// The dispatcher (knowledge-routes.ts) has already refused a link confined to one page.
import { isAccountId } from '@liveworkspace/auth-client';
import {
  FOR_YOU_QUESTIONS_MAX,
  levelAtLeast,
  FOR_YOU_WATCH_DAYS,
  type ActivityEntry,
  type ActivityResponse,
  type ForYouResponse,
  type ForYouWatched,
} from '@liveknowledge/api-schema';
import { pageParents } from '@liveknowledge/document';
import { listQuestions } from '@liveknowledge/knowledge';
import { getParticipant } from '../person/profiles';
import { json, methodNotAllowed } from '../responses';
import { accountOf, readerOf } from '../knowledge/knowledge-caller';
import { knowledgeDb, rowsOf } from '../knowledge/knowledge-db';
import { activityLimitOf, readActivity, type ActivityRow } from '../knowledge/page-activity';
import { allConfirmations, allRequirements } from '../knowledge/page-reading';
import { allWatches, coveringWatchers } from '../knowledge/page-watch';
import { countSuggestionsByPage } from '../knowledge/suggestions';
import type { KnowledgeRoute } from './knowledge-routes';

/** Both answers are the caller's own, under an address the same for everyone: never kept by a browser. */
const PRIVATE = { 'Cache-Control': 'private, no-store' };
const DAY_MS = 24 * 60 * 60 * 1000;
/** The most distinct people whose names one read of the log looks up. */
const NAMES_MAX = 40;

/** A person signed in, in person: never a guest, a link visitor without an account, or an agent's token. */
function personOf(route: KnowledgeRoute): string | null {
  const account = accountOf(route.ctx);
  return account && isAccountId(account) && readerOf(route.ctx).kind === 'person' ? account : null;
}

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

type UpdateRow = {
  tab: string;
  tab_name: string;
  kinds: string;
  actors: string;
  actor_ids: string;
  latest_at: number;
};

const parsedList = <T>(text: string): T[] => {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
};

/** The caller's watched pages that others changed in FOR_YOU_WATCH_DAYS, one a page, newest first. */
async function watchedFor(route: KnowledgeRoute, person: string, now: number) {
  const { ctx, document } = route;
  const watches = await allWatches(ctx.env);
  if (!watches.some((w) => w.person === person)) return [];
  const parents = pageParents(document.tabs);
  const linked = new Map(document.tabs.map((t) => [t.id, t.name] as const));
  const { results } = await knowledgeDb(ctx.env)
    .prepare(
      `SELECT tab, tab_name, kinds, actors, actor_ids, latest_at FROM watch_updates
         WHERE latest_at >= ? ORDER BY latest_at DESC LIMIT 500`,
    )
    .bind(now - FOR_YOU_WATCH_DAYS * DAY_MS)
    .all<UpdateRow>();
  const out = new Map<string, ForYouWatched>();
  for (const row of results ?? []) {
    if (!linked.has(row.tab)) continue;
    const covering = coveringWatchers(watches, parents, row.tab);
    if (!covering.has(person)) continue;
    const actorIds = parsedList<string>(row.actor_ids);
    // Their own changes alone are no news to them; a review that came due (nobody did it) is.
    if (actorIds.length > 0 && actorIds.every((id) => id === person)) continue;
    const actors = parsedList<{ id: string; name: string }>(row.actors).filter(
      (a) => a.id !== person,
    );
    const held = out.get(row.tab);
    const kinds = parsedList<string>(row.kinds);
    if (held) {
      for (const k of kinds) if (!held.kinds.includes(k)) held.kinds.push(k);
      for (const a of actors) if (!held.actors.includes(a.name)) held.actors.push(a.name);
      held.actorCount = held.actors.length;
      continue;
    }
    out.set(row.tab, {
      tab: row.tab,
      title: linked.get(row.tab) || row.tab_name,
      kinds,
      actors: actors.map((a) => a.name),
      actorCount: actors.length,
      latestAt: row.latest_at,
    });
  }
  return [...out.values()];
}

/** The Required Reading pages asked of the caller, the oldest request first. */
async function readingFor(route: KnowledgeRoute, person: string) {
  const { ctx, document } = route;
  const [requirements, confirmations] = await Promise.all([
    allRequirements(ctx.env),
    allConfirmations(ctx.env),
  ]);
  const linked = new Map(document.tabs.map((t) => [t.id, t.name] as const));
  const asked = requirements.filter(
    (r) => linked.has(r.tab) && (r.audience === 'everyone' || r.people.includes(person)),
  );
  // When each was confirmed: one read of the caller's own rows.
  const { results } = await knowledgeDb(ctx.env)
    .prepare('SELECT tab, at FROM page_read_confirmations WHERE person = ?')
    .bind(person)
    .all<{ tab: string; at: number }>();
  const readAt = new Map((results ?? []).map((r) => [r.tab, r.at] as const));
  return asked
    .sort((a, b) => a.askedAt - b.askedAt)
    .map((r) => {
      const at = confirmations.get(r.tab)?.has(person) ? readAt.get(r.tab) : undefined;
      return {
        tab: r.tab,
        title: linked.get(r.tab) ?? '',
        askedAt: r.askedAt,
        ...(at !== undefined ? { readAt: at } : {}),
      };
    });
}

async function handleForYou(route: KnowledgeRoute): Promise<Response> {
  const { ctx, document, grant } = route;
  const person = personOf(route);
  const empty: ForYouResponse = { reading: [], watching: [], suggestions: [], questions: [] };
  if (!person) return json(empty, { headers: PRIVATE });
  const now = Date.now();
  const editor = grant.role === 'edit';
  const writes = levelAtLeast(grant.role, 'participate');
  const linked = new Map(document.tabs.map((t) => [t.id, t.name] as const));
  const [reading, watching, counts, questions] = await Promise.all([
    readingFor(route, person),
    watchedFor(route, person, now),
    editor ? countSuggestionsByPage(ctx.env, now) : Promise.resolve(new Map<string, number>()),
    writes
      ? rowsOf<{ key: string; question: string; asked: number; lastAt: number }>(
          ctx.env,
          listQuestions(FOR_YOU_QUESTIONS_MAX),
        )
      : Promise.resolve([]),
  ]);
  const body: ForYouResponse = {
    reading,
    watching,
    suggestions: [...counts]
      .filter(([tab, count]) => linked.has(tab) && count > 0)
      .map(([tab, count]) => ({ tab, title: linked.get(tab) ?? '', count })),
    questions: questions.map((q) => ({
      key: q.key,
      question: q.question,
      asked: q.asked,
      lastAt: q.lastAt,
    })),
  };
  return json(body, { headers: PRIVATE });
}

/** Null when the path is neither route. */
export async function handleSidebarRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { segments, request } = route.ctx;
  if (segments.length !== 4) return null;
  if (segments[3] === 'activity')
    return request.method === 'GET' ? handleActivity(route) : methodNotAllowed();
  if (segments[3] === 'for-you')
    return request.method === 'GET' ? handleForYou(route) : methodNotAllowed();
  return null;
}
