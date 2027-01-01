// What someone deleting their own space chose for the files they made in it (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md "Where the files go"): checked before the space ends, written with its ending, and read by the index
// as it empties the space, whenever that is.

import type { Env } from '../env.ts';
import { indexPurgeConfig } from '../index-purge.ts';
import { TURN, type LeavingStep } from './leaving.ts';
import { IS_IN, readOwnSpace } from './own-space.ts';
import { fail, ok, type Result } from './shared.ts';

/** What the page sends with a deletion. */
export type EndingAsked = {
  files?: unknown;
  /** For `move`: a space they are in. */
  to?: unknown;
  /** For `delete`: how many files they were told. */
  count?: unknown;
  /** And how many of those other people may have made. Not sent: they were told of none. */
  unknown?: unknown;
  defaultSpaceId?: unknown;
};

export type Ending =
  | { choice: 'move'; to: string; ticket: null; files: null }
  | { choice: 'delete'; to: null; ticket: string; files: number };

/** The index's part of a deletion for good: it writes down which files they are, while there are as many as they were told. */
export type CountFiles = (asked: {
  spaceId: string;
  personId: string;
  count: number;
  unknown: number;
}) => Promise<Result<{ ticket: string }>>;

/** Whether every service has what is in someone's own space as the space's, asking those that may not to take it now. */
export type SettleOwn = (personId: string) => Promise<boolean>;

const TIMEOUT_MS = 20_000;

async function post(env: Env, path: string, body: object): Promise<Response | null> {
  const { indexUrl, indexService, indexKey } = indexPurgeConfig(env);
  if (!indexUrl || !indexKey) return null;
  const send = indexService ? indexService.fetch.bind(indexService) : fetch;
  try {
    return await send(`${indexUrl}/internal/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${indexKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.warn('[teams] the index was not reached', {
      path,
      error: error instanceof Error ? error.name : 'fetch_failed',
    });
    return null;
  }
}

export const countFilesAt =
  (env: Env): CountFiles =>
  async (asked) => {
    const res = await post(env, 'space-end', asked);
    const body = (await res?.json().catch(() => null)) as {
      ticket?: unknown;
      files?: unknown;
      unknown?: unknown;
    } | null;
    if (res?.ok && typeof body?.ticket === 'string') return ok({ ticket: body.ticket });
    if (res?.status === 409 && typeof body?.files === 'number')
      return {
        ok: false,
        status: 409,
        error: 'files_changed',
        extra: {
          files: body.files,
          unknown: typeof body.unknown === 'number' ? body.unknown : 0,
        },
      };
    // Never a guess: nothing is deleted while nobody can say what.
    return fail(503, 'files_unavailable');
  };

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** The choice as asked, checked: which space, or which files. Everything it says is held to again as it is written. */
export async function readEnding(
  asked: EndingAsked,
  { spaceId, personId }: { spaceId: string; personId: string },
  isIn: (space: string) => Promise<boolean>,
  countFiles: CountFiles,
): Promise<Result<Ending>> {
  if (asked.files === 'move') {
    const { to } = asked;
    if (typeof to !== 'string' || to === spaceId || !(await isIn(to)))
      return fail(400, 'space_invalid');
    return ok({ choice: 'move', to, ticket: null, files: null });
  }
  if (asked.files !== 'delete') return fail(400, 'files_choice_required');
  const { count, unknown = 0 } = asked;
  if (!isCount(count) || !isCount(unknown)) return fail(400, 'files_choice_required');
  const counted = await countFiles({ spaceId, personId, count, unknown });
  return counted.ok
    ? ok({ choice: 'delete', to: null, ticket: counted.value.ticket, files: count })
    : counted;
}

/** Written once the space has ended (`guard`). */
export const endingStatement = (
  db: D1Database,
  spaceId: string,
  personId: string,
  ending: Ending,
  now: number,
  guard: { sql: string; args: unknown[] },
): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO space_end (space_id, person_id, choice, to_space, ticket, files, ended_at)
       SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${guard.sql} ON CONFLICT (space_id) DO NOTHING`,
    )
    .bind(
      spaceId,
      personId,
      ending.choice,
      ending.to,
      ending.ticket,
      ending.files,
      now,
      ...guard.args,
    );

export type EndingNow = {
  personId: string;
  choice: 'move' | 'delete';
  to: string | null;
  ticket: string | null;
};

/** What was chosen for each of `ids`, by space, until the index has done it: what turns up in the space after that goes
 *  home like anything else. A `move` whose space has closed since, or that they are out of, is none:
 *  the files go home. */
export async function endingsOf(
  db: D1Database,
  ids: readonly string[],
): Promise<Map<string, EndingNow>> {
  const { results } = await db
    .prepare(
      `SELECT e.space_id AS id, e.person_id AS personId, e.choice, e.to_space AS "to", e.ticket FROM space_end e
       WHERE e.space_id IN (SELECT value FROM json_each(?)) AND e.done_at IS NULL AND (e.choice = 'delete' OR ${IS_IN('e.person_id', 'e.to_space')})`,
    )
    .bind(JSON.stringify(ids))
    .all<EndingNow & { id: string }>();
  return new Map(results.map(({ id, ...end }) => [id, end]));
}

/** The index has nothing of these spaces left to see to. */
export const endingsDone = async (
  db: D1Database,
  ids: readonly string[],
  now = Date.now(),
): Promise<void> => {
  await db
    .prepare(
      `UPDATE space_end SET done_at = ? WHERE done_at IS NULL AND space_id IN (SELECT value FROM json_each(?))`,
    )
    .bind(now, JSON.stringify(ids))
    .run();
};

/** Whether the index has still to see to the files of a space `personId` deleted. */
export const endingUnderWay = async (db: D1Database, personId: string): Promise<boolean> =>
  (await db
    .prepare('SELECT 1 AS y FROM space_end WHERE person_id = ? AND done_at IS NULL LIMIT 1')
    .bind(personId)
    .first()) !== null;

/** Whether the files of every space `personId` deleted are where they said, asking the index to finish any that aren't. */
export async function endingsSettled(env: Env, personId: string): Promise<boolean> {
  const db = env.AUTH_DB;
  const { results } = await db
    .prepare('SELECT space_id AS id FROM space_end WHERE person_id = ? AND done_at IS NULL')
    .bind(personId)
    .all<{ id: string }>();
  if (results.length === 0) return true;
  const teamIds = results.map((row) => row.id);
  const res = await post(env, 'teams-deleted', { teamIds });
  const body = (await res?.json().catch(() => null)) as { done?: unknown } | null;
  if (!res?.ok || body?.done !== true) return false;
  await endingsDone(db, teamIds);
  return true;
}

/** Before an account closes: files still on their way would be left with nobody, or go with the account. */
export const endingLeavingStep = (env: Env): LeavingStep => ({
  refusal: 'files_moving',
  turn: () => TURN.first,
  stop: async ({ userId, reason }) =>
    reason !== 'closed' || (await endingsSettled(env, userId)) ? null : 'failed',
});

/** Whether `personId`'s own space can be left or deleted yet: converted, and every service has what is in it as its own. */
export async function ownSpaceReady(
  db: D1Database,
  personId: string,
  settle: SettleOwn,
): Promise<boolean> {
  const own = await readOwnSpace(db, personId);
  if (!own || own.told_at !== null) return true;
  // The job is part way with it, or it was put back: older tokens may still be about that don't name it.
  if (own.ready_at === null || own.ready_at > Date.now()) return false;
  return settle(personId);
}
