// Change Organisation (liveworkspace/docs/specs/003-accounts/organisations.md "Changing a team's organisation"): a team's
// admins move it into a new organisation they name, or ask an existing one's admins to take it in (an `add_team`
// request; one at a time per team), and the request waiting shows on the team. Nothing of the organisation reaches the
// team before an admin approves: the team's `organisationId` changes only then.

import { type Actor, fail, isUniqueClash, ok, type Result } from '../teams/shared.ts';
import { getTeamAuthority } from '../teams/reads.ts';
import {
  cleanOrganisationName,
  newOrganisationId,
  organisationStanding,
  isOrganisationId,
} from './shared.ts';
import {
  findOrganisationByName,
  keyOrganisationNames,
  nameTaken,
  organisationNameKey,
} from './names.ts';
import { moveTeamStatements, teamToMove } from './writes.ts';

/**
 * The statement that opens a team's request to join `organisationId`, for the batch that makes it. `guard` holds when
 * it should be written (the team was made).
 */
export function requestStatement(
  db: D1Database,
  organisationId: string,
  teamId: string,
  userId: string,
  now: number,
  guard?: { sql: string; args: unknown[] },
  id: string = crypto.randomUUID(),
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO organisation_request (id, organisationId, kind, teamId, userId, status, createdAt)
       SELECT ?, ?, 'add_team', ?, ?, 'open', ?${guard ? ` WHERE ${guard.sql}` : ''}`,
    )
    .bind(id, organisationId, teamId, userId, now, ...(guard?.args ?? []));
}

export interface PendingMove {
  requestId: string;
  organisationId: string;
  name: string;
  createdAt: number;
}

/** The team's request to join an organisation, while one waits (the newest, should there be more). */
export async function pendingMoveOf(db: D1Database, teamId: string): Promise<PendingMove | null> {
  return db
    .prepare(
      `SELECT r.id AS requestId, r.organisationId, o.name, r.createdAt
       FROM organisation_request r JOIN organisation o ON o.id = r.organisationId AND o.deletedAt IS NULL
       WHERE r.teamId = ? AND r.kind = 'add_team' AND r.status = 'open'
       ORDER BY r.createdAt DESC, r.id LIMIT 1`,
    )
    .bind(teamId)
    .first<PendingMove>();
}

/** The team, when the actor is one of its admins (its own, or its organisation's). */
async function asTeamAdmin(
  db: D1Database,
  actor: Actor,
  teamId: unknown,
): Promise<Result<{ id: string }>> {
  if (typeof teamId !== 'string' || !teamId) return fail(400, 'team_invalid');
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  return ok({ id: teamId });
}

/**
 * Asks `organisationId`'s admins to take the team in (a team's admin, who need not be in that organisation), replacing
 * any other request of the team's waiting; for an admin of that organisation, moves it at once.
 */
export async function askToAddTeam(
  db: D1Database,
  actor: Actor,
  organisationId: unknown,
  teamId: unknown,
  now = Date.now(),
): Promise<Result<{ requestId: string | null; moved: boolean }>> {
  if (!isOrganisationId(organisationId)) return fail(400, 'organisation_invalid');
  const mine = await asTeamAdmin(db, actor, teamId);
  if (!mine.ok) return mine;
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing) return fail(404, 'not_found');
  const team = await teamToMove(db, mine.value.id);
  if (!team) return fail(404, 'not_found');
  if (team.organisationId === organisationId) return fail(409, 'already_in_organisation');
  if (standing.role === 'admin') {
    const [, moved] = await db.batch(
      moveTeamStatements(db, team, { id: standing.id, name: standing.name }, actor, now),
    );
    return moved?.meta.changes
      ? ok({ requestId: null, moved: true })
      : fail(409, 'organisation_team_limit');
  }
  const id = crypto.randomUUID();
  await db.batch([
    // One request at a time: the team's others waiting (to any organisation, by anyone) are withdrawn.
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused', answeredAt = ?, answeredBy = NULL
         WHERE teamId = ? AND kind = 'add_team' AND status = 'open'`,
      )
      .bind(now, team.id),
    requestStatement(db, organisationId, team.id, actor.id, now, undefined, id),
  ]);
  return ok({ requestId: id, moved: false });
}

/** A new organisation named `rawName`, the actor its admin, and the team moved into it (a team's admin). */
export async function moveTeamToNewOrganisation(
  db: D1Database,
  actor: Actor,
  teamId: unknown,
  rawName: unknown,
  now = Date.now(),
): Promise<Result<{ organisationId: string; name: string }>> {
  const name = cleanOrganisationName(rawName);
  if (!name) return fail(400, 'name_required');
  const mine = await asTeamAdmin(db, actor, teamId);
  if (!mine.ok) return mine;
  const team = await teamToMove(db, mine.value.id);
  if (!team) return fail(404, 'not_found');
  await keyOrganisationNames(db, now);
  const taken = await findOrganisationByName(db, name);
  if (taken) return nameTaken(taken);
  const into = { id: newOrganisationId(), name };
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt)
           SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM team WHERE id = ? AND deletedAt IS NULL)`,
        )
        .bind(into.id, name, organisationNameKey(name), now, now, team.id),
      db
        .prepare(
          `INSERT INTO organisation_admin (organisationId, userId, createdAt)
           SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM organisation WHERE id = ?)`,
        )
        .bind(into.id, actor.id, now, into.id),
      ...moveTeamStatements(db, team, into, actor, now),
    ]);
  } catch (err) {
    if (!isUniqueClash(err)) throw err;
    const clash = await findOrganisationByName(db, name);
    if (clash) return nameTaken(clash);
    throw err;
  }
  return ok({ organisationId: into.id, name });
}
