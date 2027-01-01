// Making, renaming and deleting a team (teams.ts).

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { deleteTeamAiKeyStatement } from '../ai-keys/store.ts';
import { deleteTeamBrandKitStatement } from '../brand-kit.ts';
import { deleteTeamLogoStatement } from '../space-logos.ts';

import {
  type Actor,
  BUMP,
  cleanOrganisation,
  cleanTeamName,
  fail,
  isUniqueClash,
  MAX_TEAMS_PER_ACCOUNT,
  ok,
  type Result,
  REV,
  teamEvent,
} from './shared.ts';
import {
  getMembership,
  getTeamAuthority,
  JOINED_TEAMS,
  joinedTeamCount,
  type MyTeam,
} from './reads.ts';
import { defaultSpaceStatements } from './default-space.ts';
import {
  type CountFiles,
  type Ending,
  type EndingAsked,
  endingStatement,
  ownSpaceReady,
  readEnding,
  type SettleOwn,
} from './ending.ts';
import { afterLeavingStatements, IS_IN, MAY_LOSE } from './own-space.ts';
import {
  findOrganisationByName,
  keyOrganisationNames,
  nameTaken,
  organisationNameKey,
} from '../organisations/names.ts';
import { requestStatement } from '../organisations/moves.ts';
import {
  isOrganisationId,
  MAX_TEAMS_PER_ORGANISATION,
  newOrganisationId,
  ORGANISATION_TEAMS,
  closeTeamsOrganisationIfEmptyStatements,
  organisationEvent,
  organisationStanding,
} from '../organisations/shared.ts';

// A team, with its maker as admin, in an organisation (organisations.md "What an organisation is"): `organisationId`,
// which only its admins make teams in; or, with none, a new organisation of its own named `rawOrganisation` (or the
// team's name), whose admin its maker becomes. Organisation names are unique ("Organisation names are unique"): a
// taken `rawOrganisation` is refused (`409 organisation_name_taken`, naming it), and a team's name that is taken, with
// the field left empty, makes the team on its own. `rawJoinOrganisationId` (Ask to Join) makes it on its own with a
// request to that organisation's admins, or in it for one of them. `rawOnItsOwn` (the welcome's empty field), with no
// organisation named, makes it on its own with no organisation made.
export async function createTeam(
  db: D1Database,
  actor: Actor,
  rawName: unknown,
  now = Date.now(),
  rawOrganisation: unknown = null,
  rawOrganisationId: unknown = null,
  rawJoinOrganisationId: unknown = null,
  rawOnItsOwn: unknown = false,
): Promise<Result<MyTeam>> {
  const name = cleanTeamName(rawName);
  if (!name) return fail(400, 'name_required');
  const given = (v: unknown) => v !== null && v !== undefined && v !== '';
  // Where it goes: an organisation it is made in (made with it, or not), or none (on its own).
  let organisation: { id: string; name: string; made: boolean } | null;
  // The organisation asked to take it in, when it is made on its own to wait for one.
  let asking: { id: string; name: string } | null = null;
  if (given(rawOrganisationId)) {
    if (typeof rawOrganisationId !== 'string') return fail(400, 'organisation_invalid');
    const standing = await organisationStanding(db, rawOrganisationId, actor.id);
    if (!standing?.role) return fail(404, 'not_found');
    if (standing.role !== 'admin') return fail(403, 'admin_only');
    organisation = { id: standing.id, name: standing.name, made: false };
  } else if (given(rawJoinOrganisationId)) {
    if (!isOrganisationId(rawJoinOrganisationId)) return fail(400, 'organisation_invalid');
    const standing = await organisationStanding(db, rawJoinOrganisationId, actor.id);
    if (!standing) return fail(404, 'not_found');
    if (standing.role === 'admin')
      organisation = { id: standing.id, name: standing.name, made: false };
    else {
      organisation = null;
      asking = { id: standing.id, name: standing.name };
    }
  } else if (rawOnItsOwn === true && !cleanOrganisation(rawOrganisation)) {
    organisation = null;
  } else {
    await keyOrganisationNames(db, now);
    const typed = cleanOrganisation(rawOrganisation);
    const taken = await findOrganisationByName(db, typed ?? name);
    if (taken && typed) return nameTaken(taken);
    organisation = taken ? null : { id: newOrganisationId(), name: typed ?? name, made: true };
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
  const statements = [
    organisation?.made
      ? db
          .prepare(
            `INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt)
             SELECT ?, ?, ?, ?, ? WHERE ${JOINED_TEAMS} < ?`,
          )
          .bind(
            organisation.id,
            organisation.name,
            organisationNameKey(organisation.name),
            now,
            now,
            actor.id,
            MAX_TEAMS_PER_ACCOUNT,
          )
      : db.prepare('SELECT 1'),
    db.prepare(BUMP),
    organisation
      ? db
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
          )
      : db
          .prepare(
            `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev)
             SELECT ?, ?, NULL, NULL, ?, ?, ${REV} WHERE ${JOINED_TEAMS} < ?`,
          )
          .bind(id, name, now, now, actor.id, MAX_TEAMS_PER_ACCOUNT),
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
         SELECT ?, ?, ?, ?, 'admin', 'joined', NULL, ?, ?, ${REV} WHERE EXISTS (SELECT 1 FROM team WHERE id = ?)`,
      )
      .bind(memberId, id, actor.id, memberEmail, now, now, id),
    ...(organisation?.made
      ? [
          db
            .prepare(
              `INSERT INTO organisation_admin (organisationId, userId, createdAt)
               SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM team WHERE id = ?)`,
            )
            .bind(organisation.id, actor.id, now, id),
        ]
      : []),
    ...(organisation
      ? [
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
        ]
      : []),
    ...(asking ? [requestStatement(db, asking.id, id, actor.id, now, teamMade)] : []),
  ];
  let made: D1Result | undefined;
  try {
    [, , made] = await db.batch(statements);
  } catch (err) {
    // Another organisation took the name between the check and the write.
    if (organisation?.made && isUniqueClash(err)) {
      const taken = await findOrganisationByName(db, organisation.name);
      if (taken) return nameTaken(taken);
    }
    throw err;
  }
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
    organisation: organisation?.name ?? null,
    organisationId: organisation?.id ?? null,
    ...(asking ? { pendingOrganisation: { organisationId: asking.id, name: asking.name } } : {}),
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
// account that ran it alone. With `lastMemberId` (the last member leaving, or their account closing) only while nobody
// else is in it, checked inside the second statement, the team's own: someone who joined since it was counted keeps
// the team, and every statement after it then changes nothing.
export function deleteTeamRows(
  db: D1Database,
  teamId: string,
  now: number,
  lastMemberId: string | null = null,
  // Who deleted it (null: it closed with an account). Their row alone keeps `admin`, so the team's rows go on saying who
  // it was (deleted-team-work.ts).
  deletedBy: string | null = null,
  // What must still be true as it is written (a space deleted by an admin). Its columns are `team`'s.
  only?: { sql: string; args: unknown[] },
): D1PreparedStatement[] {
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET deletedAt = ?, updatedAt = ?, rev = ${REV},
           inviteLinkNonce = NULL, inviteLinkHash = NULL, inviteLinkExpiresAt = NULL
         WHERE id = ?${
           lastMemberId === null
             ? ''
             : ` AND NOT EXISTS (SELECT 1 FROM team_member o
                 WHERE o.teamId = team.id AND o.status = 'joined' AND o.id != ?)`
         }${only ? ` AND ${only.sql}` : ''}`,
      )
      .bind(
        now,
        now,
        teamId,
        ...(lastMemberId === null ? [] : [lastMemberId]),
        ...(only?.args ?? []),
      ),
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV},
           role = CASE WHEN userId = ? THEN 'admin' ELSE 'member' END
         WHERE teamId = ? AND status IN ('invited', 'joined')
           AND EXISTS (SELECT 1 FROM team WHERE id = team_member.teamId AND deletedAt IS NOT NULL)`,
      )
      .bind(now, deletedBy, teamId),
    // Its AI key goes with it (ai-keys.md "Deletion and export").
    deleteTeamAiKeyStatement(db, teamId),
    // And its brand kit (brand-kit.md "Where it is kept").
    deleteTeamBrandKitStatement(db, teamId),
    // And its square logo (accounts.md "The team's logo").
    deleteTeamLogoStatement(db, teamId),
    // Its organisation, left with no team, closes (organisations.md "An organisation with no team is deleted").
    ...closeTeamsOrganisationIfEmptyStatements(db, teamId, now),
  ];
}

/** What a deletion asks outside this database. */
export type DeletingWith = {
  asked?: EndingAsked;
  countFiles?: CountFiles;
  settleOwn?: SettleOwn;
};

/**
 * An admin deletes a space (ending-a-space.md). One batch, whose `UPDATE team` carries every rule, so whatever lands beside
 * it can't leave the person deleting it with no space, nor end a space its own person has yet to be converted in; all that
 * follows holds only if it landed. Everyone else left with none gets one of their own with it.
 */
export async function deleteTeam(
  db: D1Database,
  actor: Actor,
  teamId: string,
  now = Date.now(),
  {
    asked = {},
    countFiles = async () => fail(503, 'files_unavailable'),
    settleOwn = async () => false,
  }: DeletingWith = {},
): Promise<Result<{ id: string }>> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  // A My Work not converted yet ends only with its owner's account (accounts.md "Sharing My Work").
  if (myWorkOwner(teamId) && !me.madeForPerson) return fail(409, 'my_work_fixed');
  const holds = await db
    .prepare(
      `SELECT (SELECT person_id FROM own_space WHERE space_id = ?2) AS whose, ${MAY_LOSE('?1', '?2')} AS mayLose`,
    )
    .bind(actor.id, teamId)
    .first<{ whose: string | null; mayLose: number }>();
  if (!holds?.mayLose) return fail(409, 'last_space');
  const { whose } = holds;
  if (whose && !(await ownSpaceReady(db, whose, settleOwn)))
    return fail(409, 'own_space_not_ready');
  const isIn = async (space: string) =>
    (await getMembership(db, space, actor.id)) !== null && space !== teamId;
  let ending: Ending | null = null;
  if (whose === actor.id) {
    const read = await readEnding(asked, { spaceId: teamId, personId: actor.id }, isIn, countFiles);
    if (!read.ok) return read;
    ending = read.value;
  }
  const { defaultSpaceId } = asked;
  const nextDefault =
    typeof defaultSpaceId === 'string' && defaultSpaceId !== teamId ? defaultSpaceId : null;
  const gone = {
    sql: 'EXISTS (SELECT 1 FROM team WHERE id = ? AND deletedAt = ?)',
    args: [teamId, now],
  };
  // Nothing goes to the team's own audit log: the team is gone, so nobody can read it. Its organisation's log says so.
  const [, deleted] = await db.batch([
    ...deleteTeamRows(db, teamId, now, null, actor.id, {
      sql: `deletedAt IS NULL AND ${MAY_LOSE('?', 'team.id')}
        AND (EXISTS (SELECT 1 FROM team_member a WHERE a.teamId = team.id AND a.userId = ? AND a.status = 'joined'
            AND a.role = 'admin')
          OR EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = team.organisationId AND a.userId = ?))
        AND (SELECT person_id FROM own_space WHERE space_id = team.id) IS ?
        AND NOT EXISTS (SELECT 1 FROM own_space WHERE space_id = team.id AND told_at IS NULL)
        ${ending?.to ? `AND ${IS_IN('?', '?')}` : ''}`,
      args: [
        // `MAY_LOSE` names them three times, then the space's admin and its organisation's.
        ...Array.from({ length: 5 }, () => actor.id),
        whose,
        ...(ending?.to ? [actor.id, ending.to] : []),
      ],
    }),
    ...(ending ? [endingStatement(db, teamId, actor.id, ending, now, gone)] : []),
    ...afterLeavingStatements(db, teamId, now),
    ...(nextDefault ? defaultSpaceStatements(db, actor.id, nextDefault, now, gone) : []),
    ...(me.organisationId && me.organisation
      ? [
          organisationEvent(
            db,
            {
              organisationId: me.organisationId,
              organisationName: me.organisation,
              change: 'team_deleted',
              actor,
              at: now,
              detail: { targetTeamId: teamId, targetTeamName: me.teamName },
            },
            gone,
          ),
        ]
      : []),
  ]);
  if (deleted?.meta.changes) return ok({ id: teamId });
  // Something it rests on changed since it was read: said as it is now.
  const after = await getTeamAuthority(db, teamId, actor.id);
  if (!after) return fail(404, 'not_found');
  if (after.role !== 'admin') return fail(403, 'admin_only');
  if (ending?.to && !(await isIn(ending.to))) return fail(400, 'space_invalid');
  const still = await db
    .prepare(`SELECT ${MAY_LOSE('?1', '?2')} AS mayLose`)
    .bind(actor.id, teamId)
    .first<{ mayLose: number }>();
  return fail(409, still?.mayLose ? 'own_space_not_ready' : 'last_space');
}
