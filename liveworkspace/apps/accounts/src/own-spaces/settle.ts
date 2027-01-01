// Converting someone's own space at once, for a moment that can't wait for the job (own-space.md "Closing an account"):
// while a service still keeps what they had as theirs alone, it would go with their account, or follow them out of the
// space, though the space and whoever else is in it stay.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { TURN, type LeavingStep } from '../teams/leaving.ts';
import { ownSpaceStatements, readOwnSpace, TOKENS_RUN_OUT_MS } from '../teams/own-space.ts';
import { callOwnSpace, convertEverywhere, type OwnSpaceCall } from './services.ts';
import type { Env } from '../env.ts';

export const OWN_SPACE_UNAVAILABLE = 'own_space_unavailable';

/** Whether every service has what is `personId`'s in their own space, asking those that may not to convert it now
 *  (`told_at` says they all have). True for someone with none: there is nothing to convert. */
export async function settled(
  db: D1Database,
  call: OwnSpaceCall,
  personId: string,
): Promise<boolean> {
  const own = await readOwnSpace(db, personId);
  if (!own || own.told_at !== null) return true;
  const now = Date.now();
  // One service may take it and the next not, or nobody come back: the cron (tell.ts) finishes what has a `ready_at`, once
  // every token that doesn't name the space has run out.
  await db
    .prepare(
      `UPDATE own_space SET ready_at = ? WHERE person_id = ? AND space_id = ? AND told_at IS NULL AND ready_at IS NULL`,
    )
    .bind(now + TOKENS_RUN_OUT_MS, personId, own.space_id)
    .run();
  if (!(await convertEverywhere(call, { personId, ownSpaceId: own.space_id }))) return false;
  await db
    .prepare(
      `UPDATE own_space SET told_at = ?1, ready_at = MIN(COALESCE(ready_at, ?1), ?1)
       WHERE person_id = ?2 AND space_id = ?3 AND told_at IS NULL`,
    )
    .bind(now, personId, own.space_id)
    .run();
  return true;
}

/** Whether anyone else is in the My Work of `person`, or the space it became (an SQL expression), as SQL. */
export const OTHERS_IN_MY_WORK = (person: string) =>
  `EXISTS (SELECT 1 FROM team mt JOIN team_member mm ON mm.teamId = mt.id
     WHERE mt.id = 'my_' || ${person} AND mt.deletedAt IS NULL AND mm.status = 'joined' AND mm.userId IS NOT ${person})`;

/** Before an account closes: converted, or nobody else is in its My Work, and all of it goes with the account. One not
 *  asked for yet that other people are in is made an ordinary space here, so that it carries on (ending-a-space.md
 *  "Closing an account"): only for someone who is going, whatever the switches say, as it is what they would lose. */
export async function readyToClose(
  db: D1Database,
  call: OwnSpaceCall,
  personId: string,
  now = Date.now(),
): Promise<boolean> {
  const others = async () =>
    (
      await db
        .prepare(`SELECT ${OTHERS_IN_MY_WORK('?1')} AS y`)
        .bind(personId)
        .first<{ y: number }>()
    )?.y === 1;
  if (!(await readOwnSpace(db, personId)) && (await others()))
    await db.batch(
      ownSpaceStatements(db, personId, myWorkId(personId), {
        now,
        // Should the close be given up part way, the cron finishes it.
        readyAt: now + TOKENS_RUN_OUT_MS,
        renamed: true,
      }),
    );
  if (await settled(db, call, personId)) return true;
  return !(await others());
}

/** The step for teams/leaving.ts: before an account closes, and before someone is taken out of their own space. Before what
 *  stops theirs in the space as it then is (its key, its bill). As an account closes, after all that can refuse it, so one
 *  that stays open isn't converted for nothing. */
export const ownSpaceLeavingStep = (env: Env): LeavingStep => ({
  refusal: OWN_SPACE_UNAVAILABLE,
  turn: (reason) => (reason === 'closed' ? TURN.late : TURN.first),
  async stop({ userId, spaces, reason }) {
    const db = env.AUTH_DB;
    const call = callOwnSpace(env);
    if (reason === 'closed') return (await readyToClose(db, call, userId)) ? null : 'failed';
    const own = await readOwnSpace(db, userId);
    // Out of any other space, nothing of it is theirs.
    if (!own || !spaces.includes(own.space_id) || own.space_id !== myWorkId(userId)) return null;
    return (await settled(db, call, userId)) ? null : 'failed';
  },
});
