// Telling the services which space is someone's own once it is made or changes (blueprints/own-space.md): right after the
// request, and again from the cron until every one has taken it. Each call may be repeated freely.
import type { Env } from '../env.ts';
import { endingUnderWay } from '../teams/ending.ts';
import { readOwnSpace, untoldOf } from '../teams/own-space.ts';
import { callOwnSpace, servicesFor, type OwnSpaceCall } from './services.ts';

/** Tells every service about one person. True once all have taken it; what changed meanwhile is told again. */
export async function tellOwnSpace(
  db: D1Database,
  call: OwnSpaceCall,
  personId: string,
  now = Date.now(),
): Promise<boolean> {
  const own = await readOwnSpace(db, personId);
  if (!own || own.ready_at === null || own.ready_at > now) return false;
  // `convert` moves whatever is still in the old form and sets which space is theirs: right for a new account, which has
  // little or nothing, and for someone just taken out of the space made for them. Each is told whatever another answers.
  const who = { personId, ownSpaceId: own.space_id };
  const ending = await endingUnderWay(db, personId);
  const answers = await Promise.all(
    servicesFor(personId).map((s) =>
      call(s, 'convert', s === 'index' && ending ? { ...who, ending: true } : who),
    ),
  );
  if (answers.includes(null)) return false;
  await db
    .prepare(
      'UPDATE own_space SET told_at = ? WHERE person_id = ? AND space_id = ? AND told_at IS NULL',
    )
    .bind(now, personId, own.space_id)
    .run();
  return true;
}

/** Right after the change, off the answer's path. Never throws. */
export const tellOwnSpaceSoon = (
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  personId: string,
): void =>
  waitUntil(
    tellOwnSpace(env.AUTH_DB, callOwnSpace(env), personId).catch((error: unknown) =>
      console.warn('[own-space] not told', { error: String(error) }),
    ),
  );

/** The same for everyone a deleted space was the own of, or who has a new one by it. */
export const tellUntoldOf = (
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  spaceId: string,
): void =>
  waitUntil(
    untoldOf(env.AUTH_DB, spaceId)
      .then((people) =>
        Promise.all(people.map((id) => tellOwnSpace(env.AUTH_DB, callOwnSpace(env), id))),
      )
      .catch((error: unknown) => console.warn('[own-space] not told', { error: String(error) })),
  );

// People told by one cron run, at most.
const PER_RUN = 200;

/** Every person whose space the services haven't all taken yet, the longest-waiting first. */
export async function tellWaitingOwnSpaces(
  db: D1Database,
  call: OwnSpaceCall,
  now = Date.now(),
): Promise<{ told: number; waiting: number }> {
  const { results } = await db
    .prepare(
      `SELECT person_id FROM own_space WHERE told_at IS NULL AND ready_at <= ? ORDER BY ready_at LIMIT ?`,
    )
    .bind(now, PER_RUN)
    .all<{ person_id: string }>();
  let told = 0;
  for (const { person_id } of results) if (await tellOwnSpace(db, call, person_id, now)) told++;
  return { told, waiting: results.length - told };
}
