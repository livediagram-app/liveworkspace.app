// Converting someone's own space at once, for a moment that can't wait for the job (own-space.md "Closing an account"):
// while a service still keeps what they had as theirs alone, it would go with their account, or follow them out of the
// space, though the space and whoever else is in it stay.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { LeavingStep } from '../teams/leaving.ts';
import { ownSpaceStatements, readOwnSpace } from '../teams/own-space.ts';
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
  if (!(await convertEverywhere(call, { personId, ownSpaceId: own.space_id }))) return false;
  await db
    .prepare(
      'UPDATE own_space SET told_at = ? WHERE person_id = ? AND space_id = ? AND told_at IS NULL',
    )
    .bind(Date.now(), personId, own.space_id)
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
      ownSpaceStatements(db, personId, myWorkId(personId), { now, readyAt: null, renamed: true }),
    );
  if (await settled(db, call, personId)) return true;
  return !(await others());
}

/** The step for teams/leaving.ts: before an account closes, and before someone is taken out of their own space. First, as
 *  the others stop what is theirs in the space as it then is. */
export const ownSpaceLeavingStep = (env: Env): LeavingStep => ({
  refusal: OWN_SPACE_UNAVAILABLE,
  first: true,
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
