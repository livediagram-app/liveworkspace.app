// A team's members (teams.ts): inviting, roles, removing, answering an invitation and leaving every team.

import type { SettingsApp } from '../settings.ts';
import {
  type Actor,
  appOrNull,
  BUMP,
  cleanEmail,
  closeLapsed,
  fail,
  INVITATION_TTL_MS,
  INVITER_APP,
  isUniqueClash,
  MAX_DECLINE_HASHES,
  MAX_TEAMS_PER_ACCOUNT,
  memberGuard,
  ok,
  RESEND_GAP_MS,
  type Result,
  REV,
  teamEvent,
  type TeamRole,
} from './shared.ts';
import {
  getMembership,
  getTeamAuthority,
  JOINED_TEAMS,
  joinedTeamCount,
  type Member,
  JOINED_MEMBERS,
  OPEN_MEMBERS,
  UNEXPIRED,
} from './reads.ts';
import { isMyWorkOwner } from './my-work.ts';
import { ownSpaceStatements, readOwnSpace } from './own-space.ts';
import { OTHERS_IN_MADE_SPACE } from '../own-spaces/settle.ts';
import { memberLimitRefusal, type SpaceLimit, withoutPro } from './space-limit.ts';
import { newDeclineToken } from './tokens.ts';
import { deleteTeamRows } from './manage.ts';
import {
  leavingEveryTeamStatements,
  leavingStatements,
  NOTHING_TO_STOP,
  type StopBefore,
} from './leaving.ts';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { ANONYMISED_PERSON } from '@liveworkspace/index-client';
import { closeAccountOrganisationStatements } from '../organisations/writes.ts';
import { domainRefusal } from '../organisations/domains.ts';

export async function inviteMember(
  db: D1Database,
  actor: Actor,
  teamId: string,
  rawEmail: unknown,
  rawRole: unknown,
  now = Date.now(),
  limitOf: SpaceLimit = withoutPro,
  again = false,
): Promise<Result<{ member: Member; teamName: string; declineToken: string }>> {
  const email = cleanEmail(rawEmail);
  if (!email) return fail(400, 'email_invalid');
  const role: TeamRole = rawRole === 'admin' ? 'admin' : 'member';
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  // Restrict Members: an address off the organisation's domains is refused here, saying which (organisations.md).
  const offDomain = await domainRefusal(db, teamId, email);
  if (offDomain) return offDomain;
  // An invitation to the address past its 28 days (`lapsed`) is no longer open, though the hourly sweep may not have
  // marked it yet: it is closed as the sweep would, and the address invited afresh (accounts.md "Reminders and expiry").
  const counts = await db
    .prepare(
      `SELECT COUNT(*) AS open, SUM(CASE WHEN email = ? THEN 1 ELSE 0 END) AS same,
              MAX(CASE WHEN email = ? AND status = 'invited' AND clockStartedAt <= ? THEN id END) AS lapsed
       FROM team_member WHERE teamId = ? AND status IN ('invited', 'joined')`,
    )
    .bind(email, email, now - INVITATION_TTL_MS, teamId)
    .first<{ open: number; same: number | null; lapsed: string | null }>();
  const lapsed = counts?.lapsed ?? null;
  const stillOpen = (counts?.open ?? 0) - (lapsed ? 1 : 0);
  if ((counts?.same ?? 0) - (lapsed ? 1 : 0) > 0) return fail(409, 'already_invited');
  const limit = await limitOf(teamId, stillOpen);
  if (limit === 'unknown' || stillOpen >= limit) return memberLimitRefusal(limit);
  const id = crypto.randomUUID();
  const decline = await newDeclineToken(id);
  let written: D1Result[] = [];
  try {
    written = await db.batch([
      ...(lapsed ? closeLapsed(db, lapsed, now) : []),
      // An address that turned an earlier invitation down is invited afresh: the old answer leaves
      // the list as the new invitation takes its place. Both under the member cap, again inside the write.
      db.prepare(BUMP),
      db
        .prepare(
          `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV}
           WHERE teamId = ? AND email = ? AND status = 'declined' AND ${OPEN_MEMBERS} < ?`,
        )
        .bind(now, teamId, email, teamId, limit),
      db.prepare(BUMP),
      db
        .prepare(
          `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev,
                                    declineTokenHashes, clockStartedAt)
           SELECT ?, ?, NULL, ?, ?, 'invited', ?, ?, ?, ${REV}, ?, ? WHERE ${OPEN_MEMBERS} < ?`,
        )
        .bind(id, teamId, email, role, actor.id, now, now, decline.hash, now, teamId, limit),
      teamEvent(
        db,
        {
          id: `team_invite_sent:${id}`,
          type: 'team_invite_sent',
          teamId,
          teamName: me.teamName,
          actor,
          at: now,
          // The address as typed, never the account that holds it (no personId): the audit log would otherwise
          // turn any address into its owner's name and id (team-audit-log.md). team_joined names them.
          detail: { memberName: email, role },
        },
        { sql: 'EXISTS (SELECT 1 FROM team_member WHERE id = ?)', args: [id] },
      ),
    ]);
  } catch (err) {
    // Two invitations to one address at once: the unique index lets one through.
    if (isUniqueClash(err)) return fail(409, 'already_invited');
    throw err;
  }
  // Refused at the member limit, inside the write: others were added since the count, so it is asked about once more
  // with them in it (Free's limit may no longer be this space's).
  // The insert follows the lapsed invitation's two statements when there was one.
  if (!written[lapsed ? 5 : 3]?.meta.changes)
    return again
      ? memberLimitRefusal(limit)
      : inviteMember(db, actor, teamId, rawEmail, rawRole, now, limitOf, true);
  return ok({
    member: {
      id,
      userId: null,
      email,
      name: null,
      role,
      status: 'invited',
      expired: false,
      createdAt: now,
      picture: null,
      color: null,
      invitedByName: actor.name || null,
      sentAt: now,
    },
    teamName: me.teamName,
    declineToken: decline.token,
  });
}

// An admin sends an open invitation's email again (accounts.md "Resending an invitation"): it starts over, its 28 days
// and its reminders from now, with a fresh decline token beside the ones already sent (the newest MAX_DECLINE_HASHES
// kept, so those links still work). Not within RESEND_GAP_MS of its last sending, so nobody floods an inbox. An
// expired invitation is closed: inviting the address again replaces it.
export async function resendInvitation(
  db: D1Database,
  actor: Actor,
  teamId: string,
  memberId: string,
  now = Date.now(),
): Promise<Result<{ member: Member; teamName: string; declineToken: string; email: string }>> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const row = await db
    .prepare(
      `SELECT m.id, m.userId, m.email, m.role, m.createdAt, m.clockStartedAt, m.declineTokenHashes,
              COALESCE(ip.name, NULLIF(iu.name, '')) AS invitedByName
       FROM team_member m LEFT JOIN "user" iu ON iu.id = m.invitedBy
       LEFT JOIN profile ip ON ip.owner_id = iu.id
       WHERE m.id = ? AND m.teamId = ? AND m.status = 'invited' AND ${UNEXPIRED}`,
    )
    .bind(memberId, teamId, now - INVITATION_TTL_MS)
    .first<{
      id: string;
      userId: string | null;
      email: string;
      role: TeamRole;
      createdAt: number;
      clockStartedAt: number | null;
      declineTokenHashes: string;
      invitedByName: string | null;
    }>();
  if (!row) return fail(404, 'invite_not_found');
  if (row.clockStartedAt !== null && row.clockStartedAt > now - RESEND_GAP_MS) {
    return fail(429, 'resend_too_soon');
  }
  const decline = await newDeclineToken(memberId);
  const hashes = [...row.declineTokenHashes.split(' ').filter(Boolean), decline.hash].slice(
    -MAX_DECLINE_HASHES,
  );
  const [, updated] = await db.batch([
    db.prepare(BUMP),
    // The gap and the 28 days checked again inside the write: of two resends at once, one goes.
    db
      .prepare(
        `UPDATE team_member AS m SET clockStartedAt = ?, reminder1SentAt = NULL, reminder2SentAt = NULL,
                reminder3SentAt = NULL, reminderAttempts = 0, declineTokenHashes = ?, updatedAt = ?, rev = ${REV}
         WHERE id = ? AND status = 'invited' AND (clockStartedAt IS NULL OR clockStartedAt <= ?) AND ${UNEXPIRED}`,
      )
      .bind(now, hashes.join(' '), now, memberId, now - RESEND_GAP_MS, now - INVITATION_TTL_MS),
    teamEvent(
      db,
      {
        id: `team_invite_sent:${memberId}:${now}`,
        type: 'team_invite_sent',
        teamId,
        teamName: me.teamName,
        actor,
        at: now,
        detail: { memberName: row.email, role: row.role, resent: '1' },
      },
      memberGuard(memberId, 'invited', now),
    ),
  ]);
  if ((updated?.meta?.changes ?? 0) === 0) return fail(429, 'resend_too_soon');
  return ok({
    member: {
      id: memberId,
      userId: row.userId,
      email: row.email,
      name: null,
      role: row.role,
      status: 'invited',
      expired: false,
      createdAt: row.createdAt,
      picture: null,
      color: null,
      invitedByName: row.invitedByName,
      sentAt: now,
    },
    teamName: me.teamName,
    declineToken: decline.token,
    email: row.email,
  });
}

// Appended to a member row's UPDATE: it never takes the team's last joined admin, so two admins demoting or removing
// each other at once can't both pass the count read before it and leave the team with none. ?1 is the team id.
const KEEPS_AN_ADMIN = `AND NOT (role = 'admin' AND status = 'joined' AND
  (SELECT COUNT(*) FROM team_member WHERE teamId = ?1 AND status = 'joined' AND role = 'admin') <= 1)`;

async function adminCount(db: D1Database, teamId: string): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM team_member WHERE teamId = ? AND status = 'joined' AND role = 'admin'`,
    )
    .bind(teamId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

async function openMember(db: D1Database, teamId: string, memberId: string) {
  return db
    .prepare(
      `SELECT m.id, m.userId, m.role, m.status, COALESCE(u.name, m.email) AS memberName
       FROM team_member m LEFT JOIN "user" u ON u.id = m.userId
       WHERE m.id = ? AND m.teamId = ? AND m.status IN ('invited', 'joined')`,
    )
    .bind(memberId, teamId)
    .first<{
      id: string;
      userId: string | null;
      role: TeamRole;
      status: 'invited' | 'joined';
      memberName: string;
    }>();
}

// An invitation turned down (or expired), which an admin may clear from the list.
async function declinedMember(db: D1Database, teamId: string, memberId: string) {
  return db
    .prepare(
      `SELECT id, userId, role, status, email AS memberName FROM team_member
       WHERE id = ? AND teamId = ? AND status = 'declined'`,
    )
    .bind(memberId, teamId)
    .first<{
      id: string;
      userId: string | null;
      role: TeamRole;
      status: 'declined';
      memberName: string;
    }>();
}

export async function setMemberRole(
  db: D1Database,
  actor: Actor,
  teamId: string,
  memberId: string,
  rawRole: unknown,
  now = Date.now(),
): Promise<Result<{ id: string; role: TeamRole }>> {
  if (rawRole !== 'admin' && rawRole !== 'member') return fail(400, 'role_invalid');
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const target = await openMember(db, teamId, memberId);
  if (!target) return fail(404, 'not_found');
  if (target.role === rawRole) return ok({ id: memberId, role: rawRole });
  if (isMyWorkOwner({ id: teamId, madeForPerson: me.madeForPerson }, target.userId))
    return fail(409, 'owner_of_my_work');
  // A team always keeps someone who can run it.
  if (
    target.status === 'joined' &&
    target.role === 'admin' &&
    rawRole === 'member' &&
    (await adminCount(db, teamId)) <= 1
  ) {
    return fail(409, 'last_admin');
  }
  const [, updated] = await db.batch([
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member SET role = ?2, updatedAt = ?3, rev = ${REV}
         WHERE id = ?4 AND teamId = ?1 AND status IN ('invited', 'joined')
         ${rawRole === 'member' ? KEEPS_AN_ADMIN : ''}`,
      )
      .bind(teamId, rawRole, now, memberId),
    teamEvent(
      db,
      {
        id: `team_role_changed:${memberId}:${now}`,
        type: 'team_role_changed',
        teamId,
        teamName: me.teamName,
        actor,
        at: now,
        detail: { personId: target.userId, memberName: target.memberName, role: rawRole },
      },
      {
        sql: 'EXISTS (SELECT 1 FROM team_member WHERE id = ? AND role = ? AND updatedAt = ?)',
        args: [memberId, rawRole, now],
      },
    ),
  ]);
  if ((updated?.meta?.changes ?? 0) === 0) {
    // Removed, or their invitation declined, since the read: a row no longer in the team keeps the role it had.
    if (!(await openMember(db, teamId, memberId))) return fail(404, 'not_found');
    return fail(409, 'last_admin');
  }
  return ok({ id: memberId, role: rawRole });
}

// An admin removes a member or withdraws an invitation; anyone may remove themselves (leave). The
// last admin can't leave while others remain; the last member leaving deletes the team. A member's own things in it stop
// first (`stopBefore`, leaving.ts): one that can't be stopped now keeps them in it.
export async function removeMember(
  db: D1Database,
  actor: Actor,
  teamId: string,
  memberId: string,
  now = Date.now(),
  stopBefore: StopBefore = NOTHING_TO_STOP,
): Promise<
  Result<{
    id: string;
    teamDeleted: boolean;
    removed: 'self' | 'invite' | 'member';
    // Whoever was taken out of their own space, and so has a new one.
    ownSpaceOf?: string;
  }>
> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  const self = me.memberId === memberId;
  if (!self && me.role !== 'admin') return fail(403, 'admin_only');
  const target =
    (await openMember(db, teamId, memberId)) ?? (await declinedMember(db, teamId, memberId));
  if (!target) return fail(404, 'not_found');
  // Until it is converted, a My Work's owner is always in it: nobody removes them, and they can't leave.
  if (isMyWorkOwner({ id: teamId, madeForPerson: me.madeForPerson }, target.userId))
    return fail(409, 'owner_of_my_work');
  // Their own space can't be left yet (own-space.md "The mark"); an admin may still take them out of it.
  const own =
    target.status === 'joined' && target.userId ? await readOwnSpace(db, target.userId) : null;
  const theirOwn = own?.space_id === teamId;
  if (self && theirOwn) return fail(409, 'own_space');
  // Who went: the person themselves leaving, an invitation withdrawn, or a member removed.
  const removed = self ? 'self' : target.status === 'joined' ? 'member' : 'invite';
  // Asked once every check has passed, and once only.
  let stopping: ReturnType<StopBefore> | null = null;
  const stop = () =>
    (stopping ??= stopBefore({
      userId: target.userId ?? '',
      spaces: target.status === 'joined' && target.userId ? [teamId] : [],
      reason: 'left',
      actorId: actor.id,
      place: memberId,
    }));
  if (target.status === 'joined' && target.role === 'admin') {
    const joined = await db
      .prepare(`SELECT COUNT(*) AS n FROM team_member WHERE teamId = ? AND status = 'joined'`)
      .bind(teamId)
      .first<{ n: number }>();
    // Only the last member leaving deletes the team. An organisation's admin outside it removing its one admin falls
    // to the last-admin refusal below: a removal never deletes a team (accounts.md "Teams").
    if (self && (joined?.n ?? 0) <= 1) {
      // The last one in it leaving would delete it, and one made for a person can't be yet.
      if (me.madeForPerson) return fail(409, 'made_for_person');
      const stopped = await stop();
      if (!stopped.ok) return stopped;
      const [, deleted] = await db.batch(deleteTeamRows(db, teamId, now, memberId, actor.id));
      if (deleted?.meta?.changes) return ok({ id: memberId, teamDeleted: true, removed });
      // Someone joined since the count: the team is theirs too, so its only admin can't leave.
    }
    if ((await adminCount(db, teamId)) <= 1) return fail(409, 'last_admin');
  }
  const stopped = await stop();
  if (!stopped.ok) return stopped;
  const gone = memberGuard(memberId, 'removed', now);
  // What of theirs this database holds goes with them, only if they went (leaving.ts).
  const theirs =
    target.status === 'joined'
      ? await leavingStatements(
          db,
          { teamId, teamName: me.teamName, userId: target.userId, actor, at: now },
          gone,
        )
      : [];
  const [, updated] = await db.batch([
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member SET status = 'removed', updatedAt = ?2, rev = ${REV} WHERE id = ?3 AND status = ?4
         ${KEEPS_AN_ADMIN}`,
      )
      .bind(teamId, now, memberId, target.status),
    ...theirs,
    // Nobody is ever without a space of their own: taken out of theirs, they get a new, empty one with it.
    ...(theirOwn
      ? ownSpaceStatements(db, target.userId!, crypto.randomUUID(), {
          now,
          readyAt: now,
          guard: gone,
        })
      : []),
    // A member removed, or leaving; an invitation withdrawn or a refusal cleared is no news.
    ...(target.status === 'joined'
      ? [
          teamEvent(
            db,
            {
              id: `team_member_removed:${memberId}`,
              type: 'team_member_removed',
              teamId,
              teamName: me.teamName,
              actor,
              at: now,
              detail: {
                personId: target.userId,
                memberName: target.memberName,
                left: self ? '1' : null,
              },
            },
            memberGuard(memberId, 'removed', now),
          ),
        ]
      : []),
  ]);
  if ((updated?.meta?.changes ?? 0) === 0) {
    // The row moved on since it was read. An invitation accepted as it was withdrawn is a member now, removed as one:
    // their team AI key and the audit log go with them. A row already gone has nothing left to remove.
    const after = await openMember(db, teamId, memberId);
    if (!after) return fail(404, 'not_found');
    if (after.status !== target.status)
      return removeMember(db, actor, teamId, memberId, now, stopBefore);
    return fail(409, 'last_admin');
  }
  await stopped.value();
  return ok({
    id: memberId,
    teamDeleted: false,
    removed,
    ...(theirOwn ? { ownSpaceOf: target.userId! } : {}),
  });
}

// The invited person's yes or no. Only an account whose verified address is the one invited may
// answer.
export async function answerInvitation(
  db: D1Database,
  actor: Actor,
  memberId: string,
  accept: boolean,
  now = Date.now(),
  limitOf: SpaceLimit = withoutPro,
): Promise<
  Result<{
    id: string;
    teamId: string;
    teamName: string;
    status: 'joined' | 'declined';
    inviterApp: SettingsApp | null;
    // Whether this request answered it: false for a repeat (a double click, a second tab) and for an invitation to
    // a team the account is already in, so the admins hear of an answer once and only of a real one.
    answered: boolean;
  }>
> {
  if (!actor.email) return fail(403, 'email_unverified');
  const row = await db
    .prepare(
      `SELECT m.id, m.teamId, t.name AS teamName, ${INVITER_APP} AS inviterApp
       FROM team_member m JOIN team t ON t.id = m.teamId
       WHERE m.id = ? AND m.email = ? AND m.status = 'invited' AND t.deletedAt IS NULL AND ${UNEXPIRED}`,
    )
    .bind(memberId, actor.email, now - INVITATION_TTL_MS)
    .first<{ id: string; teamId: string; teamName: string; inviterApp: string | null }>();
  if (!row) return fail(404, 'not_found');
  const inviterApp = appOrNull(row.inviterApp);
  let limit: number | Result<never> = 0;
  if (accept) {
    // Restrict Members: domains set since the invitation was sent still hold.
    const offDomain = await domainRefusal(db, row.teamId, actor.email);
    if (offDomain) return offDomain;
    if ((await joinedTeamCount(db, actor.id)) >= MAX_TEAMS_PER_ACCOUNT) {
      return fail(409, 'team_limit_reached');
    }
    // Already in the team under another address: this invitation has nothing to add.
    if (await getMembership(db, row.teamId, actor.id)) {
      await db.batch([
        db.prepare(BUMP),
        db
          .prepare(
            `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV} WHERE id = ?`,
          )
          .bind(now, memberId),
      ]);
      return ok({
        id: memberId,
        teamId: row.teamId,
        teamName: row.teamName,
        status: 'joined',
        inviterApp,
        answered: false,
      });
    }
    // A space over its limit (it was Pro when they were asked) takes nobody until it is Pro again. The invitation
    // stays open.
    limit = await joinLimit(db, row.teamId, limitOf);
    if (typeof limit !== 'number') return limit;
  }
  const status: 'joined' | 'declined' = accept ? 'joined' : 'declined';
  const [, updated] = await db.batch([
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member AS m SET status = ?, userId = ?, updatedAt = ?, rev = ${REV}
         WHERE id = ? AND status = 'invited' AND ${UNEXPIRED} AND (? = 0 OR (${JOINED_TEAMS} < ? AND ${JOINED_MEMBERS} < ?))`,
      )
      .bind(
        status,
        accept ? actor.id : null,
        now,
        memberId,
        now - INVITATION_TTL_MS,
        accept ? 1 : 0,
        actor.id,
        MAX_TEAMS_PER_ACCOUNT,
        row.teamId,
        limit,
      ),
    teamEvent(
      db,
      {
        id: `team_${status}:${memberId}`,
        type: accept ? 'team_joined' : 'team_declined',
        teamId: row.teamId,
        teamName: row.teamName,
        actor,
        at: now,
        detail: { personId: actor.id, memberName: actor.name || actor.email },
      },
      memberGuard(memberId, status, now),
    ),
  ]);
  const answer = { id: memberId, teamId: row.teamId, teamName: row.teamName, status, inviterApp };
  if ((updated?.meta?.changes ?? 0) > 0) return ok({ ...answer, answered: true });
  // Not `invited` any more since it was read: the same answer already given by this account stands; anything else
  // (withdrawn, expired, cleared) is gone.
  const after = await db
    .prepare('SELECT status, userId FROM team_member WHERE id = ?')
    .bind(memberId)
    .first<{ status: string; userId: string | null }>();
  return after?.status === status && (!accept || after.userId === actor.id)
    ? ok({ ...answer, answered: false })
    : fail(404, 'not_found');
}

/** The most joined members `teamId` may have, for the write that lets one more in on an invitation; or the refusal. An
 *  invitation already counts towards the limit, so only the people in it do here. */
export async function joinLimit(
  db: D1Database,
  teamId: string,
  limitOf: SpaceLimit,
): Promise<number | Result<never>> {
  const joined =
    (await db.prepare(`SELECT ${JOINED_MEMBERS} AS n`).bind(teamId).first<{ n: number }>())?.n ?? 0;
  const limit = await limitOf(teamId, joined);
  return limit === 'unknown' || joined >= limit ? memberLimitRefusal(limit) : limit;
}

// What a closed account's team rows say in place of its address (as the apps say it in place of its name).
export const DELETED_MEMBER_EMAIL = 'Deleted account';

// Before an account is deleted: it leaves every team. A team it ran alone goes with it; one where it
// was the only admin passes to the longest-standing member. Then its address comes off every team row
// it had (those it joined, was removed from or left, and invitations to it it turned down), each row
// moved on in the change feed so the apps' copies lose it too. An invitation still waiting for its
// address is withdrawn in the same update (`removed`, as an admin withdrawing it), so the hourly sweep
// sends no more reminders to an address whose account closed (Work Tracker 1947). Every row it invited names
// ANONYMISED_PERSON as its inviter (invitedBy has no foreign key; the change feed doesn't carry it).
// Answers the teams that closed with the account (those it ran alone). Throws `isOwnSpaceUnsettled`, nothing changed, when
// someone is in its own space whose files a service still holds as the account's.
export const isOwnSpaceUnsettled = (error: unknown): boolean =>
  /NOT NULL constraint failed: own_space\.person_id/.test(String(error));

export async function leaveAllTeams(
  db: D1Database,
  userId: string,
  now = Date.now(),
  // Statements for the end of the same batch, given the teams that close (the account deletion's purge record), so what
  // closed is written down with the closing itself: a retry after a later step failed finds those teams gone. A team
  // someone joined since the count is among them and stays open, so a statement checks it is deleted.
  alongside: (closing: string[]) => D1PreparedStatement[] = () => [],
): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT m.id, m.teamId, m.role,
              (SELECT t.madeForPerson FROM team t WHERE t.id = m.teamId) AS made,
              (SELECT COUNT(*) FROM team_member c WHERE c.teamId = m.teamId AND c.status = 'joined') AS joined,
              (SELECT COUNT(*) FROM team_member c WHERE c.teamId = m.teamId AND c.status = 'joined' AND c.role = 'admin') AS admins
       FROM team_member m WHERE m.userId = ? AND m.status = 'joined'`,
    )
    .bind(userId)
    .all<{
      id: string;
      teamId: string;
      role: TeamRole;
      made: number;
      joined: number;
      admins: number;
    }>();
  const own = await readOwnSpace(db, userId);
  // Every team AI key the account set, and its choice in every team's work, go with it (leaving.ts).
  const statements: D1PreparedStatement[] = [
    // Somebody who came into its own space since it was looked at, before every service had what is in it as the space's:
    // the whole batch fails (a row with no person), and the caller has it converted first (delete-account.ts).
    ...(own
      ? [
          db
            .prepare(
              `INSERT INTO own_space (person_id, space_id, made_at) SELECT NULL, space_id, 0 FROM own_space
               WHERE person_id = ?1 AND space_id = 'my_' || ?1 AND told_at IS NULL AND ${OTHERS_IN_MADE_SPACE('?1')}`,
            )
            .bind(userId),
        ]
      : []),
    ...leavingEveryTeamStatements(db, userId),
    // An organisation it was the only admin of passes to someone in it first (organisations.md).
    ...closeAccountOrganisationStatements(db, userId, now),
  ];
  // Each team it ran alone, with its delete's place in the batch.
  const alone: { teamId: string; at: number }[] = [];
  for (const row of results) {
    // Not converted, its My Work ends with it, whoever is in it, and never passes to them: the work was always its owner's.
    if (isMyWorkOwner({ id: row.teamId, madeForPerson: row.made === 1 }, userId)) {
      statements.push(...deleteTeamRows(db, row.teamId, now));
      continue;
    }
    if (row.joined <= 1) {
      // Only while nobody else is in it, checked inside the delete; should someone have joined since the count, the
      // statements below pass the team to them, and otherwise they find the row already removed and change nothing.
      alone.push({ teamId: row.teamId, at: statements.length + 1 });
      statements.push(...deleteTeamRows(db, row.teamId, now, row.id));
    }
    if (row.role === 'admin' && row.admins <= 1) {
      statements.push(
        db.prepare(BUMP),
        db
          .prepare(
            `UPDATE team_member SET role = 'admin', updatedAt = ?, rev = ${REV}
             WHERE id = (SELECT id FROM team_member WHERE teamId = ? AND status = 'joined' AND id != ?
                         ORDER BY createdAt, id LIMIT 1)`,
          )
          .bind(now, row.teamId, row.id),
      );
    }
    statements.push(
      db.prepare(BUMP),
      db
        .prepare(
          `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV} WHERE id = ? AND status = 'joined'`,
        )
        .bind(now, row.id),
    );
  }
  const user = await db
    .prepare('SELECT email FROM "user" WHERE id = ?')
    .bind(userId)
    .first<{ email: string }>();
  statements.push(
    db.prepare(BUMP),
    db
      .prepare(
        // Another account's row it left has the day it left (account-api/payers.ts), which this doesn't move.
        `UPDATE team_member SET email = ?1, rev = ${REV},
           updatedAt = CASE WHEN status = 'removed' AND userId IS NOT NULL AND userId != ?3 THEN updatedAt ELSE ?2 END,
           status = CASE WHEN status = 'invited' THEN 'removed' ELSE status END
         WHERE (userId = ?3 OR (email = ?4 AND status IN ('invited', 'declined', 'removed')))
           AND email != ?1`,
      )
      .bind(DELETED_MEMBER_EMAIL, now, userId, user?.email.toLowerCase() ?? ''),
    db
      .prepare('UPDATE team_member SET invitedBy = ? WHERE invitedBy = ?')
      .bind(ANONYMISED_PERSON, userId),
    // Which space was their own is nothing once they have gone.
    db.prepare('DELETE FROM own_space WHERE person_id = ?').bind(userId),
    db.prepare('DELETE FROM own_space_job WHERE person_id = ?').bind(userId),
  );
  // The space made for it is named among those that close even when it was out of it, as it may have closed before: the
  // index then forgets whose it was. One still open is never recorded as closing (index-purge.ts).
  const closing = new Set([
    ...alone.map((team) => team.teamId),
    ...(own ? [myWorkId(userId)] : []),
  ]);
  const written = await db.batch([...statements, ...alongside([...closing])]);
  return alone.filter(({ at }) => written[at]?.meta.changes).map((team) => team.teamId);
}
