// Changing organisations (liveworkspace/docs/specs/003-accounts/organisations.md): renaming one, its admins (never the
// last), a team added directly or asked for, a member asking to join a team and the answers, an admin joining a team
// they entered, merging two, and an account's admin rows when it closes. Every check is the database's word now.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { deleteOrganisationLogoStatement } from '../space-logos.ts';
import {
  type Actor,
  BUMP,
  fail,
  closeLapsed,
  isLapsed,
  isUniqueClash,
  MAX_TEAMS_PER_ACCOUNT,
  memberGuard,
  ok,
  type Result,
  REV,
  teamEvent,
} from '../teams/shared.ts';
import {
  getMembership,
  getTeamAuthority,
  JOINED_TEAMS,
  joinedTeamCount,
  JOINED_MEMBERS,
  OPEN_MEMBERS,
} from '../teams/reads.ts';
import {
  cleanOrganisationName,
  MAX_TEAMS_PER_ORGANISATION,
  closeIfEmptyStatements,
  ORGANISATION_TEAMS,
  organisationEvent,
  organisationStanding,
} from './shared.ts';
import {
  findOrganisationByName,
  keyOrganisationNames,
  nameTaken,
  organisationNameKey,
} from './names.ts';
import { joinLimit } from '../teams/members.ts';
import { memberLimitRefusal, type SpaceLimit, withoutPro } from '../teams/space-limit.ts';
import { noticeTo, noticeToAdmins } from './notices.ts';
import { domainRefusal } from './domains.ts';

type Done = Result<{ ok: true }>;
const DONE: Done = ok({ ok: true });

/** The organisation, when the actor is its admin; else why not (404 for someone outside it, 403 for a member). */
async function asAdmin(
  db: D1Database,
  organisationId: string,
  actor: Actor,
): Promise<Result<{ id: string; name: string }>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  return ok({ id: standing.id, name: standing.name });
}

export async function renameOrganisation(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  rawName: unknown,
  now = Date.now(),
): Promise<Result<{ id: string; name: string }>> {
  const name = cleanOrganisationName(rawName);
  if (!name) return fail(400, 'name_required');
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  if (org.value.name === name) return ok({ id: organisationId, name });
  // Unique names (organisations.md "Organisation names are unique"): another's name is refused, naming it; its own in
  // other letters ("acme" to "Acme") is its own.
  await keyOrganisationNames(db, now);
  const taken = await findOrganisationByName(db, name);
  if (taken && taken.id !== organisationId) return nameTaken(taken);
  try {
    await db.batch([
      db
        .prepare(
          'UPDATE organisation SET name = ?, nameKey = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL',
        )
        .bind(name, organisationNameKey(name), now, organisationId),
      organisationEvent(db, {
        organisationId,
        organisationName: name,
        change: 'renamed',
        actor,
        at: now,
        detail: { from: org.value.name },
      }),
    ]);
  } catch (err) {
    if (!isUniqueClash(err)) throw err;
    const clash = await findOrganisationByName(db, name);
    if (clash) return nameTaken(clash);
    throw err;
  }
  return ok({ id: organisationId, name });
}

/**
 * Deletes an organisation with no team, for its admins: it leaves their sidebars, and its open requests close. One
 * with a team is refused (`organisation_not_empty`). The last team leaving closes one by itself
 * (`closeIfEmptyStatements`); this is for one left empty before that.
 */
export async function deleteOrganisation(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  now = Date.now(),
): Promise<Done> {
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  // Checked in the same statement that deletes it, so a team moving in at that moment keeps its organisation.
  const [deleted] = await db.batch(closeIfEmptyStatements(db, organisationId, now));
  if (!deleted?.meta.changes) return fail(409, 'organisation_not_empty');
  // Its logo goes with it (organisations.md "The organisation's logo").
  await deleteOrganisationLogoStatement(db, organisationId).run();
  return DONE;
}

/** Makes someone in the organisation (in one of its teams) its admin. */
export async function addOrganisationAdmin(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  userId: unknown,
  now = Date.now(),
): Promise<Done> {
  if (typeof userId !== 'string' || !userId) return fail(400, 'user_invalid');
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const target = await organisationStanding(db, organisationId, userId);
  if (!target?.role) return fail(404, 'not_member');
  if (target.role === 'admin') return DONE;
  const name = await personName(db, userId);
  await db.batch([
    db
      .prepare(
        'INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, ?)',
      )
      .bind(organisationId, userId, now),
    organisationEvent(db, {
      organisationId,
      organisationName: org.value.name,
      change: 'admin_added',
      actor,
      at: now,
      detail: { personId: userId, memberName: name },
    }),
  ]);
  return DONE;
}

/** Takes an admin's role away (anyone's, their own included), never the last admin's: the count is checked inside
 *  the delete, so two admins removing each other at once can't both pass. */
export async function removeOrganisationAdmin(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  userId: string,
  now = Date.now(),
): Promise<Done> {
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const held = await db
    .prepare('SELECT 1 AS n FROM organisation_admin WHERE organisationId = ? AND userId = ?')
    .bind(organisationId, userId)
    .first();
  if (!held) return fail(404, 'not_found');
  const name = await personName(db, userId);
  const [removed] = await db.batch([
    db
      .prepare(
        `DELETE FROM organisation_admin WHERE organisationId = ?1 AND userId = ?2
           AND (SELECT COUNT(*) FROM organisation_admin c WHERE c.organisationId = ?1) > 1`,
      )
      .bind(organisationId, userId),
    organisationEvent(
      db,
      {
        organisationId,
        organisationName: org.value.name,
        change: 'admin_removed',
        actor,
        at: now,
        detail: { personId: userId, memberName: name },
      },
      {
        sql: 'NOT EXISTS (SELECT 1 FROM organisation_admin WHERE organisationId = ? AND userId = ?)',
        args: [organisationId, userId],
      },
    ),
  ]);
  return removed?.meta.changes ? DONE : fail(409, 'last_admin');
}

async function personName(db: D1Database, userId: string): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT COALESCE(NULLIF(p.name, ''), NULLIF(u.name, ''), u.email) AS name
       FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?`,
    )
    .bind(userId)
    .first<{ name: string | null }>();
  return row?.name ?? null;
}

export type MovingTeam = {
  id: string;
  name: string;
  organisationId: string | null;
  fromName: string | null;
};

export async function teamToMove(db: D1Database, teamId: string): Promise<MovingTeam | null> {
  // A My Work is its owner's alone: no organisation takes it in, by any door.
  if (myWorkOwner(teamId)) return null;
  return db
    .prepare(
      `SELECT t.id, t.name, t.organisationId, o.name AS fromName FROM team t
       LEFT JOIN organisation o ON o.id = t.organisationId WHERE t.id = ? AND t.deletedAt IS NULL`,
    )
    .bind(teamId)
    .first<MovingTeam>();
}

/** The statements that move a team into an organisation (under its cap, checked inside the update), with an event in
 *  each organisation's log, and the admins of the one it left told (but the actor). Its second statement is the move. */
export function moveTeamStatements(
  db: D1Database,
  team: MovingTeam,
  into: { id: string; name: string },
  actor: Actor,
  now: number,
): D1PreparedStatement[] {
  const moved = {
    sql: 'EXISTS (SELECT 1 FROM team WHERE id = ? AND organisationId = ?)',
    args: [team.id, into.id],
  };
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET organisationId = ?, updatedAt = ?, rev = ${REV}
         WHERE id = ? AND deletedAt IS NULL AND ${ORGANISATION_TEAMS} < ?`,
      )
      .bind(into.id, now, team.id, into.id, MAX_TEAMS_PER_ORGANISATION),
    // Requests about the team in the organisation it left are answered by its leaving: only once it has left, so a move
    // refused for the cap closes none.
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused', answeredAt = ?, answeredBy = NULL
         WHERE teamId = ? AND status = 'open' AND organisationId != ? AND ${moved.sql}`,
      )
      .bind(now, team.id, into.id, ...moved.args),
    organisationEvent(
      db,
      {
        organisationId: into.id,
        organisationName: into.name,
        change: 'team_added',
        actor,
        at: now,
        detail: { targetTeamId: team.id, targetTeamName: team.name, from: team.fromName },
      },
      moved,
    ),
    ...(team.organisationId && team.fromName !== null
      ? [
          organisationEvent(
            db,
            {
              organisationId: team.organisationId,
              organisationName: team.fromName,
              change: 'team_moved_out',
              actor,
              at: now,
              detail: { targetTeamId: team.id, targetTeamName: team.name, to: into.name },
            },
            moved,
          ),
          ...noticeToAdmins(db, {
            kind: 'team_moved_out',
            organisationId: team.organisationId,
            organisationName: team.fromName,
            teamId: team.id,
            teamName: team.name,
            at: now,
            except: actor.id,
            guard: moved,
          }),
          // The one it left, its last team gone, closes.
          ...closeIfEmptyStatements(db, team.organisationId, now),
        ]
      : []),
  ];
}

/**
 * Takes a team out of its organisation (Change Organisation's Remove From Organisation, a team's admins, its own or its
 * organisation's): it stands on its own, its requests in that organisation close, the organisation's log and its other
 * admins hear of it, and an organisation left with no team closes.
 */
export async function removeTeamFromOrganisation(
  db: D1Database,
  actor: Actor,
  teamId: unknown,
  now = Date.now(),
): Promise<Result<{ organisationId: string; deleted: boolean }>> {
  if (typeof teamId !== 'string' || !teamId) return fail(400, 'team_invalid');
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const team = await teamToMove(db, teamId);
  if (!team) return fail(404, 'not_found');
  if (!team.organisationId || team.fromName === null) return fail(409, 'not_in_organisation');
  const from = team.organisationId;
  const removed = {
    sql: 'EXISTS (SELECT 1 FROM team WHERE id = ? AND organisationId IS NULL AND updatedAt = ?)',
    args: [team.id, now],
  };
  const results = await db.batch([
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET organisationId = NULL, updatedAt = ?, rev = ${REV}
         WHERE id = ? AND organisationId = ? AND deletedAt IS NULL`,
      )
      .bind(now, team.id, from),
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused', answeredAt = ?, answeredBy = NULL
         WHERE teamId = ? AND status = 'open' AND organisationId = ?`,
      )
      .bind(now, team.id, from),
    organisationEvent(
      db,
      {
        organisationId: from,
        organisationName: team.fromName,
        change: 'team_moved_out',
        actor,
        at: now,
        detail: { targetTeamId: team.id, targetTeamName: team.name, to: null },
      },
      removed,
    ),
    ...noticeToAdmins(db, {
      kind: 'team_moved_out',
      organisationId: from,
      organisationName: team.fromName,
      teamId: team.id,
      teamName: team.name,
      at: now,
      except: actor.id,
      guard: removed,
    }),
    ...closeIfEmptyStatements(db, from, now),
  ]);
  if (!results[1]?.meta.changes) return fail(409, 'not_in_organisation');
  const closed = results[results.length - 2];
  return ok({ organisationId: from, deleted: Boolean(closed?.meta.changes) });
}

/** An admin of both moves their team into the organisation at once (organisations.md "A team joining"). An admin of
 *  the team who isn't the organisation's asks instead (`requestForOrganisation`). */
export async function addTeamToOrganisation(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  teamId: unknown,
  now = Date.now(),
): Promise<Result<{ teamId: string }>> {
  if (typeof teamId !== 'string' || !teamId) return fail(400, 'team_invalid');
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const me = await getMembership(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const team = await teamToMove(db, teamId);
  if (!team) return fail(404, 'not_found');
  if (team.organisationId === organisationId) return ok({ teamId });
  const [, moved] = await db.batch(moveTeamStatements(db, team, org.value, actor, now));
  return moved?.meta.changes ? ok({ teamId }) : fail(409, 'organisation_team_limit');
}

/**
 * A request the organisation's admins answer: someone in it asking to join one of its teams (`join_team`), or a team's
 * admin asking for their team to move in (`add_team`; an admin of both moves it at once instead).
 */
export async function requestForOrganisation(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  kind: unknown,
  teamId: unknown,
  now = Date.now(),
): Promise<Result<{ id: string | null; added?: boolean }>> {
  if (kind !== 'join_team' && kind !== 'add_team') return fail(400, 'kind_invalid');
  // A team asking in is askToAddTeam's (moves.ts), which the route sends it to; kept here for a direct caller.
  if (typeof teamId !== 'string' || !teamId) return fail(400, 'team_invalid');
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  const team = await teamToMove(db, teamId);
  if (!team) return fail(404, 'not_found');
  if (kind === 'join_team') {
    if (team.organisationId !== organisationId) return fail(404, 'not_found');
    if (await getMembership(db, teamId, actor.id)) return fail(409, 'already_member');
    // Restrict Members: asking to join is refused up front for an address off the domains.
    const offDomain = await domainRefusal(db, teamId, actor.email);
    if (offDomain) return offDomain;
  } else {
    if (team.organisationId === organisationId) return fail(409, 'already_in_organisation');
    const me = await getMembership(db, teamId, actor.id);
    if (!me) return fail(404, 'not_found');
    if (me.role !== 'admin') return fail(403, 'admin_only');
    if (standing.role === 'admin') {
      const added = await addTeamToOrganisation(db, actor, organisationId, teamId, now);
      return added.ok ? ok({ id: null, added: true }) : added;
    }
  }
  const id = crypto.randomUUID();
  try {
    await db
      .prepare(
        `INSERT INTO organisation_request (id, organisationId, kind, teamId, userId, status, createdAt)
         VALUES (?, ?, ?, ?, ?, 'open', ?)`,
      )
      .bind(id, organisationId, kind, teamId, actor.id, now)
      .run();
  } catch (err) {
    if (isUniqueClash(err)) return fail(409, 'already_requested');
    throw err;
  }
  return ok({ id });
}

type OpenRequest = {
  id: string;
  kind: 'join_team' | 'add_team';
  teamId: string;
  userId: string;
  email: string | null;
  memberName: string | null;
};

/**
 * Accepts or refuses an open request. A request to join a team: the organisation's admins or the team's own admins;
 * accepting adds the person to the team as a member, under the caps. A team moving in: the organisation's admins.
 */
export async function answerOrganisationRequest(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  requestId: string,
  accept: boolean,
  now = Date.now(),
  limitOf: SpaceLimit = withoutPro,
): Promise<Result<{ id: string; status: 'accepted' | 'refused' }>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  const request = await db
    .prepare(
      `SELECT r.id, r.kind, r.teamId, r.userId, LOWER(u.email) AS email,
              COALESCE(NULLIF(p.name, ''), NULLIF(u.name, ''), u.email) AS memberName
       FROM organisation_request r LEFT JOIN "user" u ON u.id = r.userId
       LEFT JOIN profile p ON p.owner_id = r.userId
       WHERE r.id = ? AND r.organisationId = ? AND r.status = 'open'`,
    )
    .bind(requestId, organisationId)
    .first<OpenRequest>();
  if (!request) return fail(404, 'not_found');
  const runsTeam = (await getMembership(db, request.teamId, actor.id))?.role === 'admin';
  const allowed =
    standing.role === 'admin' ||
    (request.kind === 'join_team' && runsTeam && request.userId !== actor.id);
  if (!allowed) return fail(403, 'admin_only');
  const status = accept ? 'accepted' : 'refused';
  const team = await teamToMove(db, request.teamId);
  if (!team) return fail(404, 'not_found');
  const answered = db
    .prepare(
      `UPDATE organisation_request SET status = ?, answeredAt = ?, answeredBy = ?
       WHERE id = ? AND status = 'open'`,
    )
    .bind(status, now, actor.id, requestId);
  const logged = organisationEvent(
    db,
    {
      organisationId,
      organisationName: standing.name,
      change: accept ? 'request_accepted' : 'request_refused',
      actor,
      at: now,
      detail: {
        kind: request.kind,
        personId: request.userId,
        memberName: request.memberName,
        targetTeamId: team.id,
        targetTeamName: team.name,
      },
    },
    {
      sql: 'EXISTS (SELECT 1 FROM organisation_request WHERE id = ? AND status = ? AND answeredAt = ?)',
      args: [requestId, status, now],
    },
  );
  // The person who asked a team in hears the answer (organisations.md "Telling people"), but not from themselves.
  const told =
    request.kind === 'add_team' && request.userId !== actor.id
      ? [
          noticeTo(db, request.userId, {
            kind: accept ? 'request_approved' : 'request_declined',
            organisationId,
            organisationName: standing.name,
            teamId: team.id,
            teamName: team.name,
            at: now,
            guard: {
              sql: 'EXISTS (SELECT 1 FROM organisation_request WHERE id = ? AND status = ? AND answeredAt = ?)',
              args: [requestId, status, now],
            },
          }),
        ]
      : [];
  if (!accept) {
    await db.batch([answered, logged, ...told]);
    return ok({ id: requestId, status });
  }
  if (request.kind === 'add_team') {
    if (team.organisationId === organisationId) {
      await db.batch([answered, logged, ...told]);
      return ok({ id: requestId, status });
    }
    // Accepted only once the team is in: a move refused for the cap leaves the request open, unlogged and untold.
    const answeredIfMoved = db
      .prepare(
        `UPDATE organisation_request SET status = ?, answeredAt = ?, answeredBy = ?
         WHERE id = ? AND status = 'open'
           AND EXISTS (SELECT 1 FROM team WHERE id = ? AND organisationId = ?)`,
      )
      .bind(status, now, actor.id, requestId, team.id, organisationId);
    const [, moved] = await db.batch([
      ...moveTeamStatements(db, team, { id: organisationId, name: standing.name }, actor, now),
      answeredIfMoved,
      logged,
      ...told,
    ]);
    return moved?.meta.changes
      ? ok({ id: requestId, status })
      : fail(409, 'organisation_team_limit');
  }
  if (team.organisationId !== organisationId) return fail(404, 'not_found');
  // Restrict Members: domains set since they asked still hold.
  const offDomain = await domainRefusal(db, team.id, request.email);
  if (offDomain) return offDomain;
  const joined = await addJoinedMember(
    db,
    { id: team.id, name: team.name },
    { id: request.userId, email: request.email, name: request.memberName },
    actor,
    now,
    limitOf,
    [answered, logged],
  );
  return joined.ok ? ok({ id: requestId, status }) : joined;
}

async function openCount(db: D1Database, teamId: string): Promise<number> {
  const row = await db.prepare(`SELECT ${OPEN_MEMBERS} AS n`).bind(teamId).first<{ n: number }>();
  return row?.n ?? 0;
}

/**
 * Adds a person to a team as a joined member, as accepting an invitation does: an invitation waiting for their
 * address is accepted in place; else a new row, under the person's and the team's caps (checked again inside the
 * write). `alongside` is written once they are in, never when the join is refused.
 */
async function addJoinedMember(
  db: D1Database,
  team: { id: string; name: string },
  person: { id: string; email: string | null; name: string | null },
  actor: Actor,
  now: number,
  limitOf: SpaceLimit,
  alongside: D1PreparedStatement[] = [],
  again = false,
): Promise<Done> {
  if (await getMembership(db, team.id, person.id)) {
    if (alongside.length) await db.batch(alongside);
    return DONE;
  }
  if ((await joinedTeamCount(db, person.id)) >= MAX_TEAMS_PER_ACCOUNT)
    return fail(409, 'team_limit_reached');
  const email = person.email ?? `${person.id}@account.invalid`;
  let pending = await db
    .prepare(
      `SELECT id, clockStartedAt FROM team_member WHERE teamId = ? AND email = ? AND status = 'invited'`,
    )
    .bind(team.id, email)
    .first<{ id: string; clockStartedAt: number | null }>();
  // An invitation past its 28 days is closed, never taken up, role and all (accounts.md "Reminders and expiry").
  if (pending && isLapsed(pending.clockStartedAt, now)) {
    await db.batch(closeLapsed(db, pending.id, now));
    pending = null;
  }
  // The most the space holds: the people in it for an invitation taken up (counted already), its open rows for a new one.
  const open = pending ? 0 : await openCount(db, team.id);
  const limit = pending ? await joinLimit(db, team.id, limitOf) : await limitOf(team.id, open);
  if (typeof limit === 'object') return limit;
  if (limit === 'unknown' || open >= limit) return memberLimitRefusal(limit);
  const memberId = pending?.id ?? crypto.randomUUID();
  const joinedEvent = teamEvent(
    db,
    {
      id: `team_joined:${memberId}`,
      type: 'team_joined',
      teamId: team.id,
      teamName: team.name,
      actor,
      at: now,
      detail: { personId: person.id, memberName: person.name ?? email, via: 'organisation' },
    },
    memberGuard(memberId, 'joined', now),
  );
  const write = pending
    ? db
        .prepare(
          `UPDATE team_member SET status = 'joined', userId = ?, updatedAt = ?, rev = ${REV}
           WHERE id = ? AND status = 'invited' AND ${JOINED_TEAMS} < ? AND ${JOINED_MEMBERS} < ?`,
        )
        .bind(person.id, now, memberId, person.id, MAX_TEAMS_PER_ACCOUNT, team.id, limit)
    : db
        .prepare(
          `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
           SELECT ?, ?, ?, ?, 'member', 'joined', ?, ?, ?, ${REV}
           WHERE ${JOINED_TEAMS} < ? AND ${OPEN_MEMBERS} < ?`,
        )
        .bind(
          memberId,
          team.id,
          person.id,
          email,
          actor.id === person.id ? null : actor.id,
          now,
          now,
          person.id,
          MAX_TEAMS_PER_ACCOUNT,
          team.id,
          limit,
        );
  let written: D1Result[];
  try {
    written = await db.batch([db.prepare(BUMP), write, joinedEvent]);
  } catch (err) {
    if (isUniqueClash(err) && (await getMembership(db, team.id, person.id))) {
      if (alongside.length) await db.batch(alongside);
      return DONE;
    }
    // An invitation to their address sent as they were added: once more, which accepts it.
    if (isUniqueClash(err) && !again)
      return addJoinedMember(db, team, person, actor, now, limitOf, alongside, true);
    throw err;
  }
  if (!written[1]?.meta.changes) {
    // They accepted their own invitation meanwhile: in all the same, so what goes with it is written.
    if (await getMembership(db, team.id, person.id)) {
      if (alongside.length) await db.batch(alongside);
      return DONE;
    }
    if ((await joinedTeamCount(db, person.id)) >= MAX_TEAMS_PER_ACCOUNT)
      return fail(409, 'team_limit_reached');
    // Others were added since the count: asked about once more with them in it.
    return again
      ? memberLimitRefusal(limit)
      : addJoinedMember(db, team, person, actor, now, limitOf, alongside, true);
  }
  // The request is answered once the person is in, never before: a join refused at a cap leaves it open.
  if (alongside.length) await db.batch(alongside);
  return DONE;
}

/** An organisation's admin joins a team they entered (the banner's Join Team), as a member: the team joins their
 *  sidebar, and they run it as its organisation's admin while they are one. */
export async function joinEnteredTeam(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  teamId: string,
  now = Date.now(),
  limitOf: SpaceLimit = withoutPro,
): Promise<Done> {
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const team = await teamToMove(db, teamId);
  if (!team || team.organisationId !== organisationId) return fail(404, 'not_found');
  return addJoinedMember(
    db,
    { id: team.id, name: team.name },
    { id: actor.id, email: actor.email, name: actor.name ?? null },
    actor,
    now,
    limitOf,
  );
}

/**
 * Absorbs `fromId` into `intoId` (an admin of both): its teams move, its admins become the receiving one's, its open
 * requests move, and it closes, naming where it went. Under the receiving one's team cap, and only into an organisation
 * still live, both checked inside the write that closes it, which everything after waits on.
 */
export async function mergeOrganisations(
  db: D1Database,
  actor: Actor,
  intoId: string,
  fromId: unknown,
  now = Date.now(),
): Promise<Result<{ id: string; merged: string }>> {
  if (typeof fromId !== 'string' || !fromId || fromId === intoId) return fail(400, 'merge_invalid');
  const into = await asAdmin(db, intoId, actor);
  if (!into.ok) return into;
  const from = await asAdmin(db, fromId, actor);
  if (!from.ok) return from;
  const counts = await db
    .prepare(`SELECT ${ORGANISATION_TEAMS} AS a, ${ORGANISATION_TEAMS} AS b`)
    .bind(intoId, fromId)
    .first<{ a: number; b: number }>();
  if ((counts?.a ?? 0) + (counts?.b ?? 0) > MAX_TEAMS_PER_ORGANISATION)
    return fail(409, 'organisation_team_limit');
  const [closed] = await db.batch([
    db
      .prepare(
        `UPDATE organisation SET deletedAt = ?1, updatedAt = ?1, mergedInto = ?2
         WHERE id = ?3 AND deletedAt IS NULL
           AND EXISTS (SELECT 1 FROM organisation r WHERE r.id = ?2 AND r.deletedAt IS NULL)
           AND (SELECT COUNT(*) FROM team t WHERE t.organisationId IN (?2, ?3) AND t.deletedAt IS NULL) <= ?4`,
      )
      .bind(now, intoId, fromId, MAX_TEAMS_PER_ORGANISATION),
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team SET organisationId = ?1, updatedAt = ?2, rev = ${REV}
         WHERE organisationId = ?3 AND EXISTS (SELECT 1 FROM organisation WHERE id = ?3 AND mergedInto = ?1)`,
      )
      .bind(intoId, now, fromId),
    db
      .prepare(
        `INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt)
         SELECT ?1, userId, ?2 FROM organisation_admin
         WHERE organisationId = ?3 AND EXISTS (SELECT 1 FROM organisation WHERE id = ?3 AND mergedInto = ?1)`,
      )
      .bind(intoId, now, fromId),
    db
      .prepare(
        `UPDATE OR IGNORE organisation_request SET organisationId = ?1
         WHERE organisationId = ?2 AND status = 'open'
           AND EXISTS (SELECT 1 FROM organisation WHERE id = ?2 AND mergedInto = ?1)`,
      )
      .bind(intoId, fromId),
    organisationEvent(
      db,
      {
        organisationId: intoId,
        organisationName: into.value.name,
        change: 'merged',
        actor,
        at: now,
        detail: { from: from.value.name, fromId },
      },
      {
        sql: 'EXISTS (SELECT 1 FROM organisation WHERE id = ? AND mergedInto = ? AND deletedAt = ?)',
        args: [fromId, intoId, now],
      },
    ),
  ]);
  if (!closed?.meta.changes) {
    // Either one closed since the read (two admins merging each into the other, say), or teams took it past the cap.
    const both =
      (await organisationStanding(db, intoId, actor.id)) &&
      (await organisationStanding(db, fromId, actor.id));
    return both ? fail(409, 'organisation_team_limit') : fail(404, 'not_found');
  }
  // The absorbed organisation's logo goes; the receiving one keeps its own.
  await deleteOrganisationLogoStatement(db, fromId).run();
  return ok({ id: intoId, merged: fromId });
}

/**
 * Before an account closes: in every organisation where it is the only admin, the role passes to the longest-standing
 * admin of one of its teams, else its longest-standing member; then its admin rows go. For leaveAllTeams' batch.
 */
export function closeAccountOrganisationStatements(
  db: D1Database,
  userId: string,
  now: number,
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt)
         SELECT a.organisationId, (
           SELECT m.userId FROM team_member m JOIN team t ON t.id = m.teamId
           WHERE t.organisationId = a.organisationId AND t.deletedAt IS NULL AND m.status = 'joined'
             AND m.userId IS NOT NULL AND m.userId != ?1
           ORDER BY CASE m.role WHEN 'admin' THEN 0 ELSE 1 END, m.createdAt, m.id LIMIT 1), ?2
         FROM organisation_admin a
         WHERE a.userId = ?1
           AND (SELECT COUNT(*) FROM organisation_admin c WHERE c.organisationId = a.organisationId) = 1
           AND EXISTS (SELECT 1 FROM team_member m JOIN team t ON t.id = m.teamId
             WHERE t.organisationId = a.organisationId AND t.deletedAt IS NULL AND m.status = 'joined'
               AND m.userId IS NOT NULL AND m.userId != ?1)`,
      )
      .bind(userId, now),
    db.prepare('DELETE FROM organisation_admin WHERE userId = ?').bind(userId),
  ];
}
