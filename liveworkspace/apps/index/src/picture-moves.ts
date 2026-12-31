// Pictures follow their file (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file"): after a move
// between spaces the index tells the media service there is something to read, and the service reads the moves here, from
// the `moved` events, which outlast a call that never arrived.

import { isMediaCaller } from './auth';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, json, notFound, readObject, unauthorized } from './http';

// The service's door, reached through the MEDIA binding (the host is never looked up).
const MOVES_URL = 'https://media/api/media/app/moves';
const TIMEOUT_MS = 60_000;
// The service answers `more` when it stopped at the copies one call may store: it is called again this often.
const CALLS_MAX = 20;

export const ITEM_MOVES_PAGE = 100;
// A page's end never passes this long ago: an event is dated before its batch lands, so one written now may be older
// than one already read.
const SETTLING_MS = 60_000;

/** Tells the media service that files changed space, off the request's path. Never throws: the service's daily run reads
 *  the same moves. Without the binding or key nothing is sent. */
export async function tellPictures(env: Env): Promise<void> {
  const key = env.INDEX_KEY_MEDIA?.trim();
  if (!env.MEDIA || !key) return;
  try {
    for (let i = 0; i < CALLS_MAX; i++) {
      const res = await env.MEDIA.fetch(MOVES_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'x-media-app': 'index' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        await res.body?.cancel();
        console.warn('[index] picture moves not taken', { status: res.status });
        return;
      }
      const body = (await res.json().catch(() => null)) as { more?: unknown } | null;
      if (body?.more !== true) return;
    }
  } catch (error) {
    console.warn('[index] picture moves not taken', { error: String(error) });
  }
}

type MovedRow = {
  id: string;
  at: number;
  app: string;
  item: string;
  team: string | null;
  owner: string | null;
};

/** `POST /internal/item-moves { after: { at, id } }`: the moves between spaces since then, oldest first. A move into a
 *  team that names no other owner was out of the mover's own My Work (item-moves.ts placedAfterMove). */
export async function handleItemMoves(
  request: Request,
  env: Env,
  now = Date.now(),
): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const after = (await readObject(request))?.after as { at?: unknown; id?: unknown } | undefined;
  if (!after || typeof after.at !== 'number' || !Number.isFinite(after.at)) return badRequest();
  if (after.id !== '' && !isId(after.id)) return badRequest();
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id, occurred_at AS at, app, item_id AS item, json_extract(detail, '$.fromTeamId') AS team,
            COALESCE(json_extract(detail, '$.fromOwnerId'), actor_id) AS owner
       FROM events
      WHERE occurred_at >= ?1 AND (occurred_at > ?1 OR id > ?2) AND type = 'moved'
        AND (json_type(detail, '$.fromTeamId') IS NOT NULL OR json_type(detail, '$.fromOwnerId') IS NOT NULL)
      ORDER BY occurred_at, id LIMIT ?3`,
  )
    .bind(after.at, after.id, ITEM_MOVES_PAGE)
    .all<MovedRow>();
  const more = results.length === ITEM_MOVES_PAGE;
  const last = results.at(-1);
  // Past the last move, the list is read up to a moment ago, so the next read starts from there.
  const next =
    more && last
      ? { at: last.at, id: last.id }
      : { at: Math.max(after.at, now - SETTLING_MS), id: '' };
  return json({
    moves: results.map(({ team, owner, ...move }) => ({ ...move, from: { team, owner } })),
    next,
    more,
  });
}
