// The runs that make pictures follow their files (liveworkspace/docs/specs/006-media/media.md "Pictures follow their
// file"): one when the index says files moved (`POST /app/moves`), and the daily one, which reads the same list, walks the
// pictures placed before there was one, and drops what galleries let go. One run at a time, so a file moved and moved
// back is settled in that order; its place is kept in `picture_moves`.

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { MEDIA_APP_HEADER } from '@liveworkspace/media';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import { json, unavailable } from '../http';
import { doorsOf, movesAfter, type Cursor, type Doors } from './ask';
import { filesDaily, placeFiles } from '../files/follow';
import { dropLeft } from './place';
import {
  personOf,
  PICTURES_PAGE,
  settleMoves,
  settlePictures,
  usedPictures,
  type Budget,
} from './settle';

// The most copies one run stores: each is two bucket calls and a few of the database's.
export const COPIES_PER_RUN = 100;
// The walk's pages a day.
export const WALK_PAGES = 10;
const LEASE_MS = 60_000;
// How long a page with a picture that keeps failing is tried again before the list moves on without it.
export const RETRY_MS = 2 * 24 * 60 * 60 * 1000;

/** What the index names itself in X-Media-App. */
export const INDEX_CALLER = 'index';

/** Whether a request is the index's, with the key the two share (INDEX_KEY_MEDIA). */
export const isIndexCaller = async (request: Request, env: Env): Promise<boolean> =>
  request.headers.get(MEDIA_APP_HEADER) === INDEX_CALLER && (await isIndexKey(request, env));

/** The key alone, for a route only the index has. */
export async function isIndexKey(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  return matchesServiceKey(token, serviceKeys(env, 'INDEX_KEY_MEDIA'));
}

/** Whether a request is the index's word that files moved. */
export const isMovesCaller = async (request: Request, env: Env, path: string): Promise<boolean> =>
  request.method === 'POST' && path === '/moves' && (await isIndexCaller(request, env));

type State = {
  after_at: number;
  after_id: string;
  kicks: number;
  walk_started_at: number | null;
  walk_cursor: string;
  walk_finished_at: number | null;
  // The run let go of its lease itself: another may hold it by now.
  freed?: boolean;
};

// Counts a call, and takes the lease when nobody holds it. Null when somebody does: that run reads the list again
// before it lets go, as `kicks` has moved on.
async function takeLease(env: Env, now: number): Promise<State | null> {
  const db = env.MEDIA_DB;
  const [, , taken] = await db.batch<State>([
    db.prepare('INSERT OR IGNORE INTO picture_moves (id) VALUES (1)'),
    db.prepare('UPDATE picture_moves SET kicks = kicks + 1 WHERE id = 1'),
    db
      .prepare(
        'UPDATE picture_moves SET lease_until = ?1 WHERE id = 1 AND lease_until < ?2 RETURNING *',
      )
      .bind(now + LEASE_MS, now),
  ]);
  return taken!.results[0] ?? null;
}

// Lets go only when nobody called since `kicks` was read; the count now, when somebody did.
async function release(env: Env, kicks: number): Promise<number | null> {
  const db = env.MEDIA_DB;
  const freed = await db
    .prepare('UPDATE picture_moves SET lease_until = 0 WHERE id = 1 AND kicks = ?')
    .bind(kicks)
    .run();
  if (freed.meta?.changes) return null;
  const row = await db
    .prepare('SELECT kicks FROM picture_moves WHERE id = 1')
    .first<{ kicks: number }>();
  return row?.kicks ?? null;
}

const freeLease = (env: Env) =>
  env.MEDIA_DB.prepare('UPDATE picture_moves SET lease_until = 0 WHERE id = 1').run();

export type MovesOutcome = { moved: number; copied: number; more: boolean };

// Every move since `after`, page by page, until there are none, an answer is missing or the copies run out.
async function followMoves(
  env: Env,
  bucket: R2Bucket,
  doors: Doors,
  state: State,
  budget: Budget,
): Promise<MovesOutcome> {
  const out: MovesOutcome = { moved: 0, copied: 0, more: false };
  let after: Cursor = { at: state.after_at, id: state.after_id };
  let kept = after;
  let kicks: number | null = state.kicks;
  // A page with a picture that failed lately: what follows it is settled all the same, but the place kept stays before
  // it, so the next run tries it again.
  let retry = false;
  while (kicks !== null) {
    for (;;) {
      const page = await movesAfter(doors, after);
      if (!page) return out;
      if (!(await placeFiles(env, doors, page.files))) return out;
      const done = await settleMoves(env, bucket, doors, page.moves, budget);
      out.moved += done.moved;
      out.copied += done.copied;
      if (done.more) return { ...out, more: true };
      if (done.stopped) return out;
      const newest = page.moves.at(-1)?.at ?? 0;
      retry ||= done.failed > 0 && newest > Date.now() - RETRY_MS;
      after = page.next;
      if (!retry) kept = after;
      await env.MEDIA_DB.prepare(
        'UPDATE picture_moves SET after_at = ?, after_id = ?, lease_until = ? WHERE id = 1',
      )
        .bind(kept.at, kept.id, Date.now() + LEASE_MS)
        .run();
      if (!page.more) break;
    }
    kicks = await release(env, kicks);
    state.freed = kicks === null;
  }
  return out;
}

/** Settles the moves not settled yet. Never throws. `more`: call again. */
export async function runMoves(
  env: Env,
  budget: Budget = { copies: COPIES_PER_RUN },
): Promise<MovesOutcome> {
  const none: MovesOutcome = { moved: 0, copied: 0, more: false };
  const doors = doorsOf(env);
  if (!doors || !env.MEDIA) {
    console.info('[media] picture moves skipped: no INDEX/ACCOUNTS binding or key');
    return none;
  }
  try {
    const state = await takeLease(env, Date.now());
    if (!state) return none;
    try {
      const out = await followMoves(env, env.MEDIA, doors, state, budget);
      if (out.moved + out.copied > 0) console.info('[media] pictures followed their files', out);
      return out;
    } finally {
      if (!state.freed) await freeLease(env);
    }
  } catch (error) {
    console.error('[media] picture moves failed', error);
    return none;
  }
}

/** `POST /app/moves`: the index's word that files moved. */
export async function handleMoves(
  env: Env,
  defer: (work: Promise<unknown>) => void,
): Promise<Response> {
  if (!env.MEDIA) return unavailable();
  const work = runMoves(env);
  // It finishes even if the index stops waiting for it.
  defer(work);
  return json({ more: (await work).more });
}

export type WalkOutcome =
  | { skipped: true }
  | {
      skipped: false;
      done: boolean;
      looked: number;
      moved: number;
      copied: number;
      stopped: boolean;
    };

/** The one-time walk of the pictures people had uploaded by the day it first ran, in id order: those a team's items
 *  place go to that team, or are copied to it. Never throws. */
export async function walkPictures(
  env: Env,
  budget: Budget = { copies: COPIES_PER_RUN },
): Promise<WalkOutcome> {
  const doors = doorsOf(env);
  const bucket = env.MEDIA;
  if (!doors || !bucket) {
    console.info('[media] picture walk skipped: no INDEX/ACCOUNTS binding or key');
    return { skipped: true };
  }
  const out = {
    skipped: false as const,
    done: false,
    looked: 0,
    moved: 0,
    copied: 0,
    stopped: false,
  };
  const db = env.MEDIA_DB;
  try {
    const now = Date.now();
    const [, , , states] = await db.batch<State>([
      db.prepare('INSERT OR IGNORE INTO picture_moves (id) VALUES (1)'),
      db
        .prepare(
          'UPDATE picture_moves SET walk_started_at = COALESCE(walk_started_at, ?) WHERE id = 1',
        )
        .bind(now),
      // Since when a gallery's pictures are known to be placed or not (images.ts deleteUnplacedRows).
      db
        .prepare('INSERT OR IGNORE INTO team_gallery_backfill (id, started_at) VALUES (1, ?)')
        .bind(now),
      db.prepare('SELECT * FROM picture_moves WHERE id = 1'),
    ]);
    const state = states!.results[0]!;
    if (state.walk_finished_at !== null) return { ...out, done: true };
    let cursor = state.walk_cursor;
    for (let page = 0; page < WALK_PAGES && !out.done; page += 1) {
      const { results } = await db
        .prepare(
          `SELECT id FROM images
            WHERE id > ? AND created_at < ?
              AND (private_to IS NOT NULL OR NOT (owner >= 'team:' AND owner < 'team;'))
              AND NOT (owner >= 'guest:' AND owner < 'guest;')
              AND NOT (owner >= 'left:' AND owner < 'left;')
            ORDER BY id LIMIT ?`,
        )
        .bind(cursor, state.walk_started_at, PICTURES_PAGE)
        .all<{ id: string }>();
      const ids = results.map((r) => r.id);
      const settled = await settlePictures(
        env,
        bucket,
        doors,
        (await usedPictures(env, ids)).filter((u) => personOf(u.image) !== null),
        // Into a team alone, as ever: somebody's own space, named or not, is no team it went to.
        (_doc, place) => place.team !== null && myWorkOwner(place.team) === null,
        () => true,
        // Someone who left the team keeps their picture; an item still theirs gets the team its own copy.
        ({ image }, _docs, place, joined) => ({
          copy: joined || place.owner === personOf(image),
          leave: joined,
        }),
        budget,
      );
      out.moved += settled.moved;
      out.copied += settled.copied;
      if (settled.stopped || settled.more) {
        out.stopped = true;
        break;
      }
      out.looked += ids.length;
      cursor = ids.at(-1) ?? cursor;
      out.done = ids.length < PICTURES_PAGE;
      await db
        .prepare('UPDATE picture_moves SET walk_cursor = ?, walk_finished_at = ? WHERE id = 1')
        .bind(cursor, out.done ? Date.now() : null)
        .run();
    }
  } catch (error) {
    console.error('[media] picture walk failed', error);
  }
  if (out.moved + out.copied > 0 || out.done) console.info('[media] picture walk', out);
  return out;
}

/** The daily run's step: the moves a call missed, the walk, and what galleries let go. Never throws. */
export async function followFilesDaily(env: Env): Promise<void> {
  await runMoves(env);
  await filesDaily(env);
  await walkPictures(env);
  try {
    const left = await dropLeft(env, Date.now());
    if (left.back + left.dropped > 0) console.info('[media] pictures let go', left);
  } catch (error) {
    console.error('[media] pictures let go failed', error);
  }
}
