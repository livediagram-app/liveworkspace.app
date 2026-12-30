// Spaces made by Call (liveworkspace/docs/specs/004-index/item-calls.md "When a call ends", Work Tracker 1445): a Space
// the index made for one call goes to the Trash once that call has been live and stood empty past
// ITEM_CALL_START_GRACE_MS. The gate is the call row's `made` mark alone, never a Space's name or template: only
// startCall sets it, and every way its owner makes the Space their own clears it (keepMadeSpace).

import {
  ITEM_CALL_APP,
  ITEM_CALL_START_GRACE_MS,
  ITEM_CALL_SWEEP_MAX,
} from '@liveworkspace/index-client';
import { sendDriveSignals, type DriveTouched } from './drive';
import type { Env } from './env';
import { eventStatements } from './events';
import { afterTrashed } from './items/trash';
import { trashDaysOfHeads } from './trash-retention';
import { TRASH_DAYS_MAX } from '@liveworkspace/api-schema/trash';
import { DAY_MS } from '@liveworkspace/api-schema/within-reach';
import { trashKeyOf } from '@liveworkspace/subscription';

/** The statement that takes the made-by-Call mark off every call row of these Spaces: their owner made them their own
 *  (renamed, moved, archived, restored, chosen as their Calls Space). Any items: a non-Space matches nothing. */
export const keepMadeSpaces = (db: D1Database, ids: readonly string[]): D1PreparedStatement =>
  db
    .prepare(
      'UPDATE item_calls SET made = 0 WHERE space_id IN (SELECT value FROM json_each(?)) AND made = 1',
    )
    .bind(JSON.stringify(ids));

export const keepMadeSpace = (db: D1Database, spaceId: string): D1PreparedStatement =>
  keepMadeSpaces(db, [spaceId]);

type Ended = {
  call_id: string;
  space_id: string;
  owner_id: string;
  team_id: string | null;
};

// A marked call that has been live, is empty, and ended before `cutoff`, still its Space's newest row. Shared by the
// read and the move's own check, so a rejoin between them moves nothing.
const ENDED = `c.made = 1 AND c.live_at IS NOT NULL AND c.ended_at IS NOT NULL AND c.ended_at < ?1 AND c.people = 0
  AND NOT EXISTS (SELECT 1 FROM item_calls n WHERE n.space_id = c.space_id AND n.started_at > c.started_at)`;

type SweepLedger = {
  env: Env;
  // What follows a move, behind the answer (or the run).
  waitUntil: (promise: Promise<unknown>) => void;
  // The owners whose Drive mirror hears of it.
  drive: DriveTouched;
};

// The Spaces of ended calls still out of the Trash and Archived: `only` narrows it to one call. Binds: the cutoff, the
// app, the cap, then `only`'s.
const endedSpaces = (db: D1Database, only = '') =>
  db.prepare(
    `SELECT c.id AS call_id, c.space_id, i.owner_id, i.team_id
     FROM item_calls c JOIN items i ON i.id = c.space_id
     WHERE ${ENDED} AND i.app = ?2 AND i.trashed_at IS NULL AND i.archived_at IS NULL ${only}
     ORDER BY c.ended_at LIMIT ?3`,
  );

// Each found Space into the Trash as an Explorer Delete puts it there; answers how many moved.
async function trashFound(
  { env, waitUntil, drive }: SweepLedger,
  found: readonly Ended[],
  cutoff: number,
  now: number,
): Promise<number> {
  if (found.length === 0) return 0;
  const db = env.INDEX_DB;
  // Each Space's purge date by its owner's tier (Work Tracker 1582): one read a space, before any move.
  const days = await trashDaysOfHeads(env, found);
  const purgeAtOf = (space: Ended): number => {
    const d = days.get(trashKeyOf({ owner: space.owner_id, team: space.team_id })) ?? 'unknown';
    return now + (d === 'unknown' ? TRASH_DAYS_MAX : d) * DAY_MS;
  };
  let moved = 0;
  for (const space of found) {
    // The move checks it all again in the one statement: still marked, still ended past the grace, still empty.
    const trashed = await db
      .prepare(
        `UPDATE items SET trashed_at = ?2, trash_reason = 'deleted', purge_at = ?6
         WHERE id = ?3 AND app = ?4 AND trashed_at IS NULL AND archived_at IS NULL
           AND EXISTS (SELECT 1 FROM item_calls c WHERE c.id = ?5 AND c.space_id = ?3 AND ${ENDED})
         RETURNING id`,
      )
      .bind(cutoff, now, space.space_id, ITEM_CALL_APP, space.call_id, purgeAtOf(space))
      .first<{ id: string }>();
    if (!trashed) continue;
    moved += 1;
    await db.batch([
      ...eventStatements(db, { itemId: space.space_id, type: 'trashed', actorId: null, at: now }),
      // In the Trash it is no longer made by Call: restoring it keeps it.
      keepMadeSpace(db, space.space_id),
    ]);
    afterTrashed(
      env,
      waitUntil,
      drive,
      {
        id: space.space_id,
        app: ITEM_CALL_APP,
        owner_id: space.owner_id,
        team_id: space.team_id,
        archived_at: null,
      },
      now,
    );
  }
  return moved;
}

/** The quarter-hourly run: each Space made by Call whose call has ended goes to the Trash as an Explorer Delete puts it
 *  there, at most `max` a run. Answers how many moved. */
export async function sweepMadeSpaces(
  env: Env,
  now = Date.now(),
  max = ITEM_CALL_SWEEP_MAX,
): Promise<number> {
  const cutoff = now - ITEM_CALL_START_GRACE_MS;
  const { results } = await endedSpaces(env.INDEX_DB).bind(cutoff, ITEM_CALL_APP, max).all<Ended>();
  const pending: Promise<unknown>[] = [];
  const drive: DriveTouched = new Map();
  const moved = await trashFound(
    { env, waitUntil: (p) => pending.push(p), drive },
    results,
    cutoff,
    now,
  );
  if (moved === 0) return 0;
  await Promise.allSettled(pending);
  await sendDriveSignals(env, drive, now);
  return moved;
}

/** The Space the run would put in the Trash for this one call, put there now: its meeting is being deleted, and the run
 *  finds a Space only by its meeting (item-calls.md "Deleting a meeting"). The same checks, less the wait. Answers
 *  whether it moved. */
export async function trashEndedSpace(
  ledger: SweepLedger,
  callId: string,
  now: number,
): Promise<boolean> {
  // Ended by now, this very moment included.
  const cutoff = now + 1;
  const { results } = await endedSpaces(ledger.env.INDEX_DB, 'AND c.id = ?4')
    .bind(cutoff, ITEM_CALL_APP, 1, callId)
    .all<Ended>();
  return (await trashFound(ledger, results, cutoff, now)) > 0;
}
