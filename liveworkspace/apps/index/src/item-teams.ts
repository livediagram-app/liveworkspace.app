// Pictures follow their file (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file"): the media service
// asks here, with INDEX_KEY_MEDIA, whose each item placing a picture is.
// POST /internal/item-teams { items: [{ app, id }] } answers { items: [{ app, id, team, owner }] } for the items the
// index holds, in the Trash or not; `team` is null for a person's own. An item it doesn't hold is left out.

import { isItemApp } from '@liveworkspace/index-client';
import { isMediaCaller } from './auth';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, json, notFound, readObject, unauthorized } from './http';

// The items one call may ask about: the media service asks in chunks of this.
export const ITEM_TEAMS_MAX = 100;

type Asked = { app: string; id: string };

const isAsked = (value: unknown): value is Asked =>
  typeof value === 'object' &&
  value !== null &&
  isItemApp((value as Asked).app) &&
  isId((value as Asked).id);

export async function handleItemTeams(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const items = (await readObject(request))?.items;
  if (!Array.isArray(items) || items.length > ITEM_TEAMS_MAX || !items.every(isAsked)) {
    return badRequest();
  }
  if (items.length === 0) return json({ items: [] });
  const ids = [...new Set(items.map((item) => item.id))];
  // One primary-key probe per id.
  const { results } = await env.INDEX_DB.prepare(
    `SELECT i.id AS id, i.app AS app, i.team_id AS team, i.owner_id AS owner
       FROM json_each(?) AS asked CROSS JOIN items AS i ON i.id = asked.value`,
  )
    .bind(JSON.stringify(ids))
    .all<{ id: string; app: string; team: string | null; owner: string }>();
  const held = new Map(results.map((row) => [row.id, row]));
  const answered = items.flatMap((item) => {
    const row = held.get(item.id);
    // An id the index holds under another app is not the item asked about.
    return row && row.app === item.app
      ? [{ app: item.app, id: item.id, team: row.team, owner: row.owner }]
      : [];
  });
  return json({ items: answered });
}
