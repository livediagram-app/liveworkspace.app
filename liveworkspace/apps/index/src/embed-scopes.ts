// A published knowledgebase's embeds (liveworkspace/docs/specs/004-index/one-explorer-contracts.md, after "A shared
// tab stays in one scope"; live-embeds.md "Snapshots"): which items, of any app, stand in a host item's own scope, out
// of the Trash and of Archived (an archived file keeps its owner and loses its team, so it would otherwise pass as theirs). Two doors ask it:
//
//   POST /app/items/:id/embed-scopes { ids }          the host's app (the knowledgebase), deciding which embeds'
//                                                     pictures its public pages may show: { items: [{ id, updatedAt }] }
//   POST /internal/embed-items { app, host, id }      the media service, before it draws one of those pictures for the
//                                                     host's app: { item: { id, app, title, updatedAt, empty } }
//
// Neither answers an owner or a team. Read only: one statement by primary key with one `json_each` parameter, whatever
// the number asked (at most ITEM_SCOPES_MAX), so it stays inside D1's bound-parameter cap and never builds a compound
// query.

import { isApp, ITEM_SCOPES_MAX, type App } from '@liveworkspace/index-client';
import { isMediaCaller } from './auth';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, fail, json, notFound, readObject, unauthorized } from './http';

// The body's ids, or null when it is not 1 to ITEM_SCOPES_MAX well-formed ones.
function readIds(body: Record<string, unknown> | null): string[] | null {
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > ITEM_SCOPES_MAX) return null;
  if (!ids.every((id) => isId(id))) return null;
  return [...new Set(ids as string[])];
}

type InScope = { id: string; app: App; title: string; updated_at: number; summary: string };

// The items of `ids` in `hostId`'s scope, or 'missing' / 'wrong_app' for a host the index doesn't hold as `app`'s.
async function inHostScope(
  env: Env,
  app: App,
  hostId: string,
  ids: readonly string[],
): Promise<InScope[] | 'missing' | 'wrong_app'> {
  const host = await env.INDEX_DB.prepare('SELECT app, owner_id, team_id FROM items WHERE id = ?')
    .bind(hostId)
    .first<{ app: App; owner_id: string; team_id: string | null }>();
  if (!host) return 'missing';
  if (host.app !== app) return 'wrong_app';
  // A team's item: the same team. A personal item: a personal item of the same owner (a team's item that person made
  // is the team's, not theirs alone).
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id, app, title, updated_at, summary FROM items
      WHERE id IN (SELECT value FROM json_each(?1)) AND id <> ?2 AND trashed_at IS NULL AND archived_at IS NULL
        AND (CASE WHEN ?3 IS NULL THEN team_id IS NULL AND owner_id = ?4 ELSE team_id = ?3 END)`,
  )
    .bind(JSON.stringify(ids), hostId, host.team_id, host.owner_id)
    .all<InScope>();
  return results;
}

export async function handleEmbedScopes(
  request: Request,
  env: Env,
  app: App,
  hostId: string,
): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  const ids = readIds(await readObject(request));
  if (!ids) return badRequest();
  const found = await inHostScope(env, app, hostId, ids);
  if (found === 'missing') return notFound();
  if (found === 'wrong_app') return fail(403, 'wrong_app');
  return json({ items: found.map((r) => ({ id: r.id, updatedAt: r.updated_at })) });
}

// Whether an item's summary says its first tab has nothing to draw.
const emptyOf = (summary: string): boolean => {
  try {
    return (JSON.parse(summary) as { empty?: unknown } | null)?.empty === true;
  } catch {
    return false;
  }
};

/** POST /internal/embed-items, the media service's (its INDEX_KEY_MEDIA). An item outside the host's scope, or a host
 *  the index doesn't hold as `app`'s, is a 404: the same as no such item. */
export async function handleEmbedItems(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  const app = body?.app;
  const host = body?.host;
  const id = body?.id;
  if (!isApp(app) || !isId(host) || !isId(id)) return badRequest();
  const found = await inHostScope(env, app, host, [id]);
  const row = Array.isArray(found) ? found[0] : undefined;
  if (!row) return notFound();
  return json({
    item: {
      id: row.id,
      app: row.app,
      title: row.title,
      updatedAt: row.updated_at,
      empty: emptyOf(row.summary),
    },
  });
}
