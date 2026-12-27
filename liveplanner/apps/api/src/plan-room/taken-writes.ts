// Writes already taken (docs/specs/015-api/api.md "Storage", "A write sent twice counts once"): a card, sheet or form
// write may name itself with a `sendId`, and what it changed is noted here in the same transaction that changed it.
// The same write sent again (its answer lost, or kept in the browser as the page closed) finds its note and changes
// nothing: a vote's tally is not added twice, a response is one row, and a field set last week is not set again over
// what someone has written since. In the plan's own SQLite, so it lands with the write or not at all.
import type { PlanEnv } from '../types';

// Its own schema step (plan-schema.ts V54). IF NOT EXISTS, so it runs again harmlessly.
export const TAKEN_WRITES_SCHEMA = `
CREATE TABLE IF NOT EXISTS taken_writes (
  plan_id TEXT    NOT NULL,
  send_id TEXT    NOT NULL,
  part    TEXT    NOT NULL,
  at      INTEGER NOT NULL,
  PRIMARY KEY (plan_id, send_id, part)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS taken_writes_at ON taken_writes (at);
`;

// The longest a send's id may be: a UUID, or a sheet write's own id.
const SEND_ID_MAX = 64;

// How long a note is kept, and how often a plan's old ones are cleared. Safe ranges 7..90 days and 1..7 days.
export const TAKEN_WRITE_KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const TAKEN_WRITES_CLEARED_EVERY_MS = 24 * 60 * 60 * 1000;

type Db = Pick<PlanEnv, 'PLAN_DB'>;

/** One part of a named write: a card's id, a sheet's id, or `form` for a response. */
export type TakenPart = { sendId: string; part: string };

/** The `sendId` a request's body gives, or undefined for none or a malformed one (the write is then unnamed). */
export function sendIdOf(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.length > 0 && raw.length <= SEND_ID_MAX ? raw : undefined;
}

const keyOf = (p: TakenPart) => JSON.stringify([p.sendId, p.part]);

/** Which of these parts were taken before. One indexed read, and none at all for unnamed writes. */
export async function takenParts(
  env: Db,
  planId: string,
  parts: readonly TakenPart[],
): Promise<(p: TakenPart) => boolean> {
  if (parts.length === 0) return () => false;
  const rows = await env.PLAN_DB.prepare(
    `SELECT send_id, part FROM taken_writes
      WHERE plan_id = ?1 AND (send_id, part) IN
        (SELECT value ->> 'sendId', value ->> 'part' FROM json_each(?2))`,
  )
    .bind(planId, JSON.stringify(parts.map(({ sendId, part }) => ({ sendId, part }))))
    .all<{ send_id: string; part: string }>();
  const taken = new Set(rows.results.map((r) => keyOf({ sendId: r.send_id, part: r.part })));
  return (p) => taken.has(keyOf(p));
}

/** Whether one part was taken before. */
export async function isTaken(env: Db, planId: string, part: TakenPart): Promise<boolean> {
  return (await takenParts(env, planId, [part]))(part);
}

/** Notes these parts, in the batch of the write they name, straight after the statement `landed` speaks of: only a
 *  write that changed its row is noted. `landed` is SQL true once it has (default: the statement before this one
 *  changed something). */
export function takeStatement(
  env: Db,
  planId: string,
  parts: readonly TakenPart[],
  landed: { sql: string; bind: readonly unknown[] } = { sql: 'changes() > 0', bind: [] },
  now = Date.now(),
): D1PreparedStatement {
  return env.PLAN_DB.prepare(
    `INSERT OR IGNORE INTO taken_writes (plan_id, send_id, part, at)
     SELECT ?, value ->> 'sendId', value ->> 'part', ? FROM json_each(?) WHERE ${landed.sql}`,
  ).bind(planId, now, JSON.stringify(parts), ...landed.bind);
}

// When each plan's old notes were last cleared, in this Durable Object's memory: at most once a day while it is awake.
const cleared = new Map<string, number>();

/** The clearing of notes past their time, when it is due: nothing most of the time. */
export function clearTakenStatements(
  env: Db,
  planId: string,
  now = Date.now(),
): D1PreparedStatement[] {
  if (now - (cleared.get(planId) ?? 0) < TAKEN_WRITES_CLEARED_EVERY_MS) return [];
  cleared.set(planId, now);
  return [
    env.PLAN_DB.prepare('DELETE FROM taken_writes WHERE at < ?').bind(now - TAKEN_WRITE_KEPT_MS),
  ];
}
