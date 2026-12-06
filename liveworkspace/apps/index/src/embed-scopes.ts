// `POST /app/items/:id/embed-scopes` (liveworkspace/docs/specs/004-index/one-explorer-contracts.md, after "A shared tab
// stays in one scope"; live-embeds.md "Snapshots"): which of some items, of any app, stand in the calling app's item's
// own scope, out of the Trash. A published knowledgebase asks it to decide which embedded files' pictures its public
// pages may show. It answers ids alone: never an owner, a team or an app. Read only: one statement by primary key with
// one `json_each` parameter, whatever the number asked (at most ITEM_SCOPES_MAX), so it stays inside D1's
// bound-parameter cap and never builds a compound query.

import { ITEM_SCOPES_MAX, type App } from '@liveworkspace/index-client';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, fail, json, notFound, readObject } from './http';

// The body's ids, or null when it is not 1 to ITEM_SCOPES_MAX well-formed ones.
function readIds(body: Record<string, unknown> | null): string[] | null {
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > ITEM_SCOPES_MAX) return null;
  if (!ids.every((id) => isId(id))) return null;
  return [...new Set(ids as string[])];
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
  const host = await env.INDEX_DB.prepare('SELECT app, owner_id, team_id FROM items WHERE id = ?')
    .bind(hostId)
    .first<{ app: App; owner_id: string; team_id: string | null }>();
  if (!host) return notFound();
  if (host.app !== app) return fail(403, 'wrong_app');
  // A team's item: the same team. A personal item: a personal item of the same owner (a team's item that person made
  // is the team's, not theirs alone).
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id FROM items
      WHERE id IN (SELECT value FROM json_each(?1)) AND id <> ?2 AND trashed_at IS NULL
        AND (CASE WHEN ?3 IS NULL THEN team_id IS NULL AND owner_id = ?4 ELSE team_id = ?3 END)`,
  )
    .bind(JSON.stringify(ids), hostId, host.team_id, host.owner_id)
    .all<{ id: string }>();
  return json({ ids: results.map((r) => r.id) });
}
