// Someone's My Work with other people in it (liveworkspace/docs/specs/003-accounts/accounts.md "Sharing My Work"): a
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
import { getTeamAuthority, OPEN_MEMBERS } from './reads.ts';

/** Whether a team row (its alias) is no one's My Work, as SQL: for the lists and settings only a team made as one has. */
export const NOT_MY_WORK = (alias: string) => `substr(${alias}.id, 1, 3) <> 'my_'`;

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
         WHERE id = ?3 AND deletedAt IS NULL AND name IS NOT ${NAME} AND ${NAME} IS NOT NULL`,
      )
      .bind(ownerId, now, myWorkId(ownerId)),
  ];
}

export interface MyWork {
  id: string;
  members: number;
  invited: number;
}

/** The caller's own My Work once they have shared it, with who is in it and who is asked; null until then. */
export async function myWorkOf(db: D1Database, ownerId: string): Promise<MyWork | null> {
  const id = myWorkId(ownerId);
  const row = await db
    .prepare(
      `SELECT ${OPEN_MEMBERS} AS open,
              (SELECT COUNT(*) FROM team_member m WHERE m.teamId = t.id AND m.status = 'joined') AS members
       FROM team t WHERE t.id = ? AND t.deletedAt IS NULL`,
    )
    .bind(id, id)
    .first<{ open: number; members: number }>();
  return row ? { id, members: row.members, invited: row.open - row.members } : null;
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
  // Its AI key is its owner's to set before they share it too (ai-keys.md "What a key is"): it adds nobody.
  if (!me && owner === actorId && sub === 'ai-key') return null;
  if (!me) return owner === actorId ? fail(409, 'my_work_not_shared') : fail(404, 'not_found');
  const fixed = sub ? TEAM_ONLY.has(sub) : method !== 'GET';
  return fixed ? fail(409, 'my_work_fixed') : null;
}

/** Whether a member row is the owner's own in their My Work: never removed, demoted or left. */
export const isMyWorkOwner = (teamId: string, userId: string | null): boolean =>
  userId !== null && myWorkOwner(teamId) === userId;
