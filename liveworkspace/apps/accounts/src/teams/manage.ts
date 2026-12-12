// Making, renaming and deleting a team (teams.ts).

import { deleteTeamAiKeyStatement } from '../ai-keys/store.ts';
import { deleteTeamBrandKitStatement } from '../brand-kit.ts';

import {
  type Actor,
  BUMP,
  cleanOrganisation,
  cleanTeamName,
  fail,
  MAX_TEAMS_PER_ACCOUNT,
  ok,
  type Result,
  REV,
  teamEvent,
} from './shared.ts';
import { getTeamAuthority, JOINED_TEAMS, joinedTeamCount, type MyTeam } from './reads.ts';
import {
  MAX_TEAMS_PER_ORGANISATION,
  newOrganisationId,
  ORGANISATION_TEAMS,
  organisationEvent,
  organisationStanding,
} from '../organisations/shared.ts';

// A team, with its maker as admin, in an organisation (organisations.md "What an organisation is"): `organisationId`,
// which only its admins make teams in; or, with none, a new organisation of its own named `rawOrganisation` (or the
// team's name), whose admin its maker becomes.
export async function createTeam(
  db: D1Database,
  actor: Actor,
  rawName: unknown,
  now = Date.now(),
  rawOrganisation: unknown = null,
  rawOrganisationId: unknown = null,
): Promise<Result<MyTeam>> {
  const name = cleanTeamName(rawName);
  if (!name) return fail(400, 'name_required');
  let organisation: { id: string; name: string; made: boolean };
  if (rawOrganisationId !== null && rawOrganisationId !== undefined && rawOrganisationId !== '') {
    if (typeof rawOrganisationId !== 'string') return fail(400, 'organisation_invalid');
    const standing = await organisationStanding(db, rawOrganisationId, actor.id);
    if (!standing?.role) return fail(404, 'not_found');
    if (standing.role !== 'admin') return fail(403, 'admin_only');
    organisation = { id: standing.id, name: standing.name, made: false };
  } else {
    organisation = {
      id: newOrganisationId(),
      name: cleanOrganisation(rawOrganisation) ?? name,
      made: true,
    };
  }
  if ((await joinedTeamCount(db, actor.id)) >= MAX_TEAMS_PER_ACCOUNT) {
    return fail(409, 'team_limit_reached');
  }
  const id = crypto.randomUUID();
  const memberId = crypto.randomUUID();
  // An account without a verified address still needs a value here; it never matches an invite.
  const memberEmail = actor.email ?? `${actor.id}@account.invalid`;
  const teamMade = { sql: 'EXISTS (SELECT 1 FROM team WHERE id = ?)', args: [id] };
  // The caps again inside the insert, so creates racing past the count above can't together pass them; the admin row
  // (and a new organisation's) follows only a team that was made.
  const [, , made] = await db.batch([
    ...(organisation.made
      ? [
          db
            .prepare(
              `INSERT INTO organisation (id, name, createdAt, updatedAt)
               SELECT ?, ?, ?, ? WHERE ${JOINED_TEAMS} < ?`,
            )
            .bind(organisation.id, organisation.name, now, now, actor.id, MAX_TEAMS_PER_ACCOUNT),
        ]
      : [db.prepare('SELECT 1')]),
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev)
         SELECT ?, ?, NULL, ?, ?, ?, ${REV}
         WHERE ${JOINED_TEAMS} < ? AND ${ORGANISATION_TEAMS} < ?
           AND EXISTS (SELECT 1 FROM organisation WHERE id = ? AND deletedAt IS NULL)`,
      )
      .bind(
        id,
        name,
        organisation.id,
        now,
        now,
        actor.id,
        MAX_TEAMS_PER_ACCOUNT,
        organisation.id,
        MAX_TEAMS_PER_ORGANISATION,
        organisation.id,
      ),
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
         SELECT ?, ?, ?, ?, 'admin', 'joined', NULL, ?, ?, ${REV} WHERE EXISTS (SELECT 1 FROM team WHERE id = ?)`,
      )
      .bind(memberId, id, actor.id, memberEmail, now, now, id),
    ...(organisation.made
      ? [
          db
            .prepare(
              `INSERT INTO organisation_admin (organisationId, userId, createdAt)
               SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM team WHERE id = ?)`,
            )
            .bind(organisation.id, actor.id, now, id),
        ]
      : []),
    organisationEvent(
      db,
      {
        organisationId: organisation.id,
        organisationName: organisation.name,
        change: 'team_created',
        actor,
        at: now,
        detail: { targetTeamId: id, targetTeamName: name },
      },
      teamMade,
    ),
  ]);
  if (!made?.meta.changes) {
    return fail(
      409,
      (await joinedTeamCount(db, actor.id)) >= MAX_TEAMS_PER_ACCOUNT
        ? 'team_limit_reached'
        : 'organisation_team_limit',
    );
  }
  return ok({
    id,
    name,
    organisation: organisation.name,
    organisationId: organisation.id,
    role: 'admin',
    memberCount: 1,
    invitedCount: 0,
    members: [
      { id: memberId, name: null, email: memberEmail, role: 'admin', picture: null, color: null },
    ],
  });
}

// An admin (the team's, or its organisation's) renames the team. Its organisation is the one it is in, named there
// (organisations.md); an `organisation` sent by an older client changes nothing.
export async function updateTeam(
  db: D1Database,
  actor: Actor,
  teamId: string,
  changes: { name?: unknown; organisation?: unknown },
  now = Date.now(),
): Promise<Result<{ id: string; name: string; organisation: string | null }>> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const name = changes.name === undefined ? me.teamName : cleanTeamName(changes.name);
  if (!name) return fail(400, 'name_required');
  if (name === me.teamName) return ok({ id: teamId, name, organisation: me.organisation });
  await db.batch([
    db.prepare(BUMP),
    db
      .prepare(`UPDATE team SET name = ?, updatedAt = ?, rev = ${REV} WHERE id = ?`)
      .bind(name, now, teamId),
    teamEvent(db, {
      id: `team_renamed:${teamId}:${now}`,
      type: 'team_renamed',
      teamId,
      teamName: name,
      actor,
      at: now,
      detail: { from: me.teamName },
    }),
    ...(me.organisationId && me.organisation
      ? [
          organisationEvent(db, {
            organisationId: me.organisationId,
            organisationName: me.organisation,
            change: 'team_renamed',
            actor,
            at: now,
            detail: { targetTeamId: teamId, targetTeamName: name, from: me.teamName },
          }),
        ]
      : []),
  ]);
  return ok({ id: teamId, name, organisation: me.organisation });
}

// The team and every open row in it go; the apps' copies follow from the change feed. Also a team closing with the
// account that ran it alone.
export function deleteTeamRows(db: D1Database, teamId: string, now: number): D1PreparedStatement[] {
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET deletedAt = ?, updatedAt = ?, rev = ${REV},
           inviteLinkNonce = NULL, inviteLinkHash = NULL, inviteLinkExpiresAt = NULL
         WHERE id = ?`,
      )
      .bind(now, now, teamId),
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV}
         WHERE teamId = ? AND status IN ('invited', 'joined')`,
      )
      .bind(now, teamId),
    // Its AI key goes with it (ai-keys.md "Deletion and export").
    deleteTeamAiKeyStatement(db, teamId),
    // And its brand kit (brand-kit.md "Where it is kept").
    deleteTeamBrandKitStatement(db, teamId),
  ];
}

export async function deleteTeam(
  db: D1Database,
  actor: Actor,
  teamId: string,
  now = Date.now(),
): Promise<Result<{ id: string }>> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  // Nothing goes to the team's own audit log: the team is gone, so nobody can read it. Its organisation's log says so.
  await db.batch([
    ...deleteTeamRows(db, teamId, now),
    ...(me.organisationId && me.organisation
      ? [
          organisationEvent(db, {
            organisationId: me.organisationId,
            organisationName: me.organisation,
            change: 'team_deleted',
            actor,
            at: now,
            detail: { targetTeamId: teamId, targetTeamName: me.teamName },
          }),
        ]
      : []),
  ]);
  return ok({ id: teamId });
}
