// The My Work of an account that isn't converted yet (own-space.ts), once other people are in it
// (liveworkspace/docs/specs/003-accounts/accounts.md "Sharing My Work"): a
// team row whose id is made from its owner's (`my_<accountId>`), so invitations, the join link, roles, removal, the
// audit log and the member limit are a team's by the same code. There is none until its owner accepts the warning,
// and nobody can be added to a My Work without one.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import {
  type Actor,
  BUMP,
  fail,
  isUniqueClash,
  ok,
  type Result,
  REV,
  teamEvent,
} from './shared.ts';
import { readOwnSpace } from './own-space.ts';
import { getTeamAuthority, OPEN_MEMBERS } from './reads.ts';

/** A My Work's name to everyone but its owner, from the account id bound as `?1`: the owner's name as it is now. */
const NAME = `(SELECT substr(COALESCE(NULLIF(p.name, ''), NULLIF(u.name, ''), 'Someone'), 1, 68) || '’s My Work'
  FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?1)`;

/** Keeps the name others see a shared My Work by the same as its owner's, for the batch or call that renames them.
 *  Writes nothing for someone who has not shared theirs. */
export function renameMyWorkStatements(
  db: D1Database,
  ownerId: string,
  now: number,
): D1PreparedStatement[] {
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET name = ${NAME}, updatedAt = ?2, rev = ${REV}
         WHERE id = ?3 AND madeForPerson = 0 AND deletedAt IS NULL AND name IS NOT ${NAME} AND ${NAME} IS NOT NULL`,
      )
      .bind(ownerId, now, myWorkId(ownerId)),
  ];
}

export interface MyWork {
  id: string;
  members: number;
  invited: number;
}

/** The caller's own space while they are in it with, or have asked, others, or their My Work once they have shared it; null
 *  until then. What a page from before own spaces reads. */
export async function myWorkOf(db: D1Database, ownerId: string): Promise<MyWork | null> {
  const own = await readOwnSpace(db, ownerId);
  const id = own?.space_id ?? myWorkId(ownerId);
  const row = await db
    .prepare(
      `SELECT ${OPEN_MEMBERS} AS open,
              (SELECT COUNT(*) FROM team_member m WHERE m.teamId = t.id AND m.status = 'joined') AS members
       FROM team t WHERE t.id = ? AND t.deletedAt IS NULL`,
    )
    .bind(id, id)
    .first<{ open: number; members: number }>();
  // Theirs alone, it reads as one not shared: such a page then warns before anyone is added, as it should.
  if (!row || (own && row.open <= 1)) return null;
  return { id, members: row.members, invited: row.open - row.members };
}

/**
 * Its owner accepts the warning that whoever they add sees everything in it: the record is made, with them its
 * permanent admin. `accepted` is the page's own word that they were shown it and agreed; nothing else makes a record.
 * Shared already: nothing changes.
 */
export async function shareMyWork(
  db: D1Database,
  actor: Actor,
  accepted: unknown,
  now = Date.now(),
): Promise<Result<MyWork>> {
  if (accepted !== true) return fail(400, 'warning_not_accepted');
  const held = await myWorkOf(db, actor.id);
  if (held) return ok(held);
  // An ordinary space needs no record: it is one.
  const own = await readOwnSpace(db, actor.id);
  if (own)
    return (await getTeamAuthority(db, own.space_id, actor.id))
      ? ok({ id: own.space_id, members: 1, invited: 0 })
      : // They have none of their own (ending-a-space.md).
        fail(404, 'not_found');
  const id = myWorkId(actor.id);
  const memberId = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare(BUMP),
      db
        .prepare(
          `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev)
           SELECT ?2, ${NAME}, NULL, NULL, ?3, ?3, ${REV} WHERE ${NAME} IS NOT NULL`,
        )
        .bind(actor.id, id, now),
      db.prepare(BUMP),
      db
        .prepare(
          `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
           SELECT ?, ?, ?, ?, 'admin', 'joined', NULL, ?, ?, ${REV} WHERE EXISTS (SELECT 1 FROM team WHERE id = ?)`,
        )
        .bind(memberId, id, actor.id, actor.email ?? `${actor.id}@account.invalid`, now, now, id),
      teamEvent(
        db,
        {
          id: `my_work_shared:${memberId}`,
          type: 'my_work_shared',
          teamId: id,
          teamName: 'My Work',
          actor,
          at: now,
        },
        { sql: 'EXISTS (SELECT 1 FROM team_member WHERE id = ?)', args: [memberId] },
      ),
    ]);
  } catch (err) {
    // Accepted twice at once: one of them made it.
    if (!isUniqueClash(err)) throw err;
  }
  const made = await myWorkOf(db, actor.id);
  return made ? ok(made) : fail(404, 'not_found');
}

// What a team has that a My Work does not: a name, a logo, a brand kit, an AI switch and an organisation are its owner's
// own, and it ends only with their account.
const TEAM_ONLY = new Set(['organisation', 'logo', 'brand-kit', 'ai-off']);

/**
 * The refusal for a request a My Work can't have, before any route reads it: one that would add people before the
 * warning is accepted (`409 my_work_not_shared`, to its owner alone), and one that would change what is fixed about it
 * (`409 my_work_fixed`). Null to go on: to the team routes, which answer somebody outside it `404` as for any team.
 */
export async function myWorkRefusal(
  db: D1Database,
  actorId: string,
  method: string,
  parts: readonly string[],
): Promise<Result<never> | null> {
  const [section, id, sub] = parts;
  if (section !== 'teams' || !id) return null;
  const owner = myWorkOwner(id);
  if (!owner) return null;
  const me = await getTeamAuthority(db, id, actorId);
  // An ordinary space, or one whose space for them is another by now.
  if (me?.madeForPerson || (!me && (await readOwnSpace(db, owner)))) return null;
  // Its AI key is its owner's to set before they share it too (ai-keys.md "What a key is"): it adds nobody.
  if (!me && owner === actorId && sub === 'ai-key') return null;
  if (!me) return owner === actorId ? fail(409, 'my_work_not_shared') : fail(404, 'not_found');
  const fixed = sub ? TEAM_ONLY.has(sub) : method !== 'GET';
  return fixed ? fail(409, 'my_work_fixed') : null;
}

/** Whether a member row is the owner's own in their My Work from before it was an ordinary space: never removed, demoted or
 *  left. `madeForPerson` is the team's. */
export const isMyWorkOwner = (
  team: { id: string; madeForPerson: boolean },
  userId: string | null,
): boolean => userId !== null && !team.madeForPerson && myWorkOwner(team.id) === userId;
