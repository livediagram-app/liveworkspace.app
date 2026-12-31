// Reading teams (teams.ts): an account's teams, invitations and memberships, and a team's members.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { profilePictureOf } from '@liveworkspace/sites/picture';
import { IS_OWN } from './own-space.ts';
import { INVITATION_TTL_MS, MAX_TEAMS_PER_ACCOUNT, type TeamRole } from './shared.ts';

// One of the first few members a team's card shows, admins first, then longest-standing.
export interface MemberPreview {
  id: string;
  name: string | null;
  email: string;
  role: TeamRole;
  // Their published Google picture (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"), read with the name.
  picture: string | null;
}

// A joined member's published picture, as a column beside `u.name`: the account's Google picture unless its
// switch is off. `u` is the member's "user" row and `p` their profile row; checked again in code (profilePictureOf).
const MEMBER_PICTURE = 'CASE WHEN COALESCE(p.show_picture, 1) = 1 THEN u.image END';

// Members shown on each team's card in the list; the counts cover the rest.
export const LIST_PREVIEW_MEMBERS = 4;

export interface MyTeam {
  id: string;
  name: string;
  // The organisation's name (organisations.md: every team is in one).
  organisation: string | null;
  organisationId: string | null;
  // Made on its own asking to join this organisation (Ask to Join), whose admins haven't answered yet.
  pendingOrganisation?: { organisationId: string; name: string };
  role: TeamRole;
  memberCount: number;
  // Invitations still waiting.
  invitedCount: number;
  // Someone else's My Work not converted yet (accounts.md "Sharing My Work"): whose. Absent for any other space.
  myWorkOf?: { id: string; name: string | null };
  members: MemberPreview[];
}

interface MyTeamRow {
  id: string;
  name: string;
  organisation: string | null;
  organisationId: string | null;
  role: TeamRole;
  memberCount: number;
  invitedCount: number;
  madeForPerson: number;
  ownerName: string | null;
  memberId: string | null;
  memberName: string | null;
  memberEmail: string | null;
  memberRole: TeamRole | null;
  memberPicture: string | null;
}

// The teams an account has joined (its own space aside, unless `own` asks for that one alone), by name, each with its counts and first few members: one
// statement however many teams (up to 50), so the list page needs no request per team. The members
// are ranked per team by a window function and cut to LIST_PREVIEW_MEMBERS; a team's rows come back
// together, in rank order.
export async function listMyTeams(
  db: D1Database,
  userId: string,
  { own = false }: { own?: boolean } = {},
): Promise<MyTeam[]> {
  const which = own
    ? 't.id = (SELECT space_id FROM own_space WHERE person_id = m.userId)'
    : `NOT ${IS_OWN('t', 'm.userId')}`;
  const { results } = await db
    .prepare(
      `WITH mine AS (
         SELECT t.id, t.name, t.organisationId, t.madeForPerson, COALESCE(o.name, t.organisation) AS organisation, m.role
         FROM team t JOIN team_member m ON m.teamId = t.id LEFT JOIN organisation o ON o.id = t.organisationId
         WHERE m.userId = ? AND m.status = 'joined' AND t.deletedAt IS NULL AND ${which}
       ),
       counts AS (
         SELECT c.teamId,
                SUM(CASE WHEN c.status = 'joined' THEN 1 ELSE 0 END) AS memberCount,
                SUM(CASE WHEN c.status = 'invited' THEN 1 ELSE 0 END) AS invitedCount
         FROM team_member c JOIN mine ON mine.id = c.teamId
         WHERE c.status IN ('joined', 'invited') GROUP BY c.teamId
       ),
       ranked AS (
         SELECT c.teamId, c.id, c.email, c.role, u.name, ${MEMBER_PICTURE} AS picture,
                ROW_NUMBER() OVER (
                  PARTITION BY c.teamId
                  ORDER BY CASE c.role WHEN 'admin' THEN 0 ELSE 1 END, c.createdAt, c.id
                ) AS rank
         FROM team_member c JOIN mine ON mine.id = c.teamId LEFT JOIN "user" u ON u.id = c.userId
         LEFT JOIN profile p ON p.owner_id = c.userId
         WHERE c.status = 'joined'
       )
       SELECT mine.id, mine.name, mine.organisation, mine.organisationId, mine.madeForPerson, mine.role,
              COALESCE(counts.memberCount, 0) AS memberCount,
              COALESCE(counts.invitedCount, 0) AS invitedCount,
              CASE WHEN substr(mine.id, 1, 3) = 'my_' AND mine.madeForPerson = 0 THEN (
                SELECT COALESCE(NULLIF(op.name, ''), NULLIF(ou.name, '')) FROM "user" ou
                LEFT JOIN profile op ON op.owner_id = ou.id WHERE ou.id = substr(mine.id, 4)) END AS ownerName,
              r.id AS memberId, r.name AS memberName, r.email AS memberEmail, r.role AS memberRole,
              r.picture AS memberPicture
       FROM mine
       LEFT JOIN counts ON counts.teamId = mine.id
       LEFT JOIN ranked r ON r.teamId = mine.id AND r.rank <= ?
       ORDER BY mine.name COLLATE NOCASE, mine.id, r.rank`,
    )
    .bind(userId, LIST_PREVIEW_MEMBERS)
    .all<MyTeamRow>();
  const teams: MyTeam[] = [];
  for (const row of results) {
    let team = teams.at(-1);
    if (team?.id !== row.id) {
      team = {
        id: row.id,
        name: row.name,
        organisation: row.organisation,
        organisationId: row.organisationId,
        role: row.role,
        memberCount: row.memberCount,
        invitedCount: row.invitedCount,
        ...(myWorkOwner(row.id) && !row.madeForPerson
          ? { myWorkOf: { id: myWorkOwner(row.id)!, name: row.ownerName } }
          : {}),
        members: [],
      };
      teams.push(team);
    }
    if (row.memberId && row.memberEmail && row.memberRole) {
      team.members.push({
        id: row.memberId,
        name: row.memberName,
        email: row.memberEmail,
        role: row.memberRole,
        picture: profilePictureOf(row.memberPicture),
      });
    }
  }
  return teams;
}

interface TeamClaim {
  id: string;
  name: string;
  role: TeamRole;
  // A team the account reaches only as its organisation's admin (organisations.md "Entering a team you are not in").
  via?: 'organisation';
  // The account's own space (own-space.ts), over and above the most it may be in.
  own?: true;
}

// Teams entered as an organisation's admin, at most this many in one answer: an organisation's own cap.
export const MAX_ENTERED_TEAMS = 200;

// What the apps' access tokens carry: every team the account is in, its own space first (its My Work not at all until it is one), so an app can tell from the token
// alone when its copy of the account's teams is out of date (liveworkspace/docs/specs/003-accounts/accounts.md).
// With `entered` (the "now" answers the index and the apps ask on a miss, never a minted token, which stays small),
// also every team of the organisations the account runs that it is not in, as an admin, `via: 'organisation'`.
export async function teamsClaim(
  db: D1Database,
  userId: string,
  options: { entered?: boolean } = {},
): Promise<TeamClaim[]> {
  // A team they are in as a member, in an organisation they run, is theirs to run as an admin.
  const { results: rows } = await db
    .prepare(
      `SELECT t.id, t.name,
              CASE WHEN m.role = 'admin' OR EXISTS (SELECT 1 FROM organisation_admin a
                WHERE a.organisationId = t.organisationId AND a.userId = m.userId) THEN 'admin' ELSE 'member' END
              AS role, o.person_id IS NOT NULL AS own
       FROM team t JOIN team_member m ON m.teamId = t.id
       LEFT JOIN own_space o ON o.person_id = m.userId AND o.space_id = t.id
       WHERE m.userId = ? AND m.status = 'joined' AND t.deletedAt IS NULL
         AND (o.person_id IS NOT NULL OR NOT ${IS_OWN('t', 'm.userId')})
       ORDER BY own DESC, t.id LIMIT ?`,
    )
    .bind(userId, MAX_TEAMS_PER_ACCOUNT + 1)
    .all<Omit<TeamClaim, 'own'> & { own: number }>();
  const joined = rows
    .slice(0, rows[0]?.own ? MAX_TEAMS_PER_ACCOUNT + 1 : MAX_TEAMS_PER_ACCOUNT)
    .map(({ own, ...team }): TeamClaim => (own ? { ...team, own: true } : team));
  if (!options.entered) return joined;
  const { results: entered } = await db
    .prepare(
      `SELECT t.id, t.name FROM organisation_admin a
       JOIN organisation o ON o.id = a.organisationId AND o.deletedAt IS NULL
       JOIN team t ON t.organisationId = a.organisationId AND t.deletedAt IS NULL
       WHERE a.userId = ?1 AND NOT EXISTS (
         SELECT 1 FROM team_member m WHERE m.teamId = t.id AND m.userId = ?1 AND m.status = 'joined')
       ORDER BY t.id LIMIT ?2`,
    )
    .bind(userId, MAX_ENTERED_TEAMS)
    .all<{ id: string; name: string }>();
  return [
    ...joined,
    ...entered.map((t) => ({ ...t, role: 'admin' as const, via: 'organisation' as const })),
  ];
}

export interface Invitation {
  id: string;
  teamId: string;
  teamName: string;
  organisation: string | null;
  memberCount: number;
  role: TeamRole;
  invitedByName: string | null;
  createdAt: number;
}

// Invitations waiting for this address, those past their 28 days left out (the hourly sweep marks them expired).
export async function listMyInvitations(
  db: D1Database,
  email: string | null,
  now = Date.now(),
): Promise<Invitation[]> {
  if (!email) return [];
  const { results } = await db
    .prepare(
      `SELECT m.id, m.teamId, t.name AS teamName, COALESCE(o.name, t.organisation) AS organisation, m.role,
              u.name AS invitedByName,
              m.createdAt,
              (SELECT COUNT(*) FROM team_member c WHERE c.teamId = t.id AND c.status = 'joined') AS memberCount
       FROM team_member m JOIN team t ON t.id = m.teamId
       LEFT JOIN organisation o ON o.id = t.organisationId
       LEFT JOIN "user" u ON u.id = m.invitedBy
       WHERE m.email = ? AND m.status = 'invited' AND t.deletedAt IS NULL AND ${UNEXPIRED}
       ORDER BY m.createdAt DESC`,
    )
    .bind(email, now - INVITATION_TTL_MS)
    .all<Invitation>();
  return results;
}

interface Membership {
  memberId: string;
  role: TeamRole;
  teamName: string;
  organisation: string | null;
}

// Who someone is to a team, for what its admins may do (organisations.md "Entering a team you are not in"): its admin
// by their own row, or by running its organisation; a member; or nobody (null). `memberId` is their own joined row,
// null for a team they entered as its organisation's admin (`via: 'organisation'`).
export interface TeamAuthority {
  memberId: string | null;
  role: TeamRole;
  teamName: string;
  organisation: string | null;
  organisationId: string | null;
  // Made for a person (own-space.ts): in no organisation, and not to be deleted yet.
  madeForPerson: boolean;
  via: 'team' | 'organisation';
}

export async function getTeamAuthority(
  db: D1Database,
  teamId: string,
  userId: string,
): Promise<TeamAuthority | null> {
  const row = await db
    .prepare(
      `SELECT t.name AS teamName, COALESCE(o.name, t.organisation) AS organisation, t.organisationId,
              t.madeForPerson, m.id AS memberId, m.role,
              EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = t.organisationId
                      AND a.userId = ?2) AS orgAdmin
       FROM team t LEFT JOIN organisation o ON o.id = t.organisationId
       LEFT JOIN team_member m ON m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined'
       WHERE t.id = ?1 AND t.deletedAt IS NULL`,
    )
    .bind(teamId, userId)
    .first<{
      teamName: string;
      organisation: string | null;
      organisationId: string | null;
      madeForPerson: number;
      memberId: string | null;
      role: TeamRole | null;
      orgAdmin: number;
    }>();
  if (!row) return null;
  const base = {
    teamName: row.teamName,
    organisation: row.organisation,
    organisationId: row.organisationId,
    madeForPerson: row.madeForPerson === 1,
  };
  if (row.memberId && row.role) {
    return {
      ...base,
      memberId: row.memberId,
      role: row.orgAdmin ? 'admin' : row.role,
      via: 'team',
    };
  }
  return row.orgAdmin ? { ...base, memberId: null, role: 'admin', via: 'organisation' } : null;
}

export async function getMembership(
  db: D1Database,
  teamId: string,
  userId: string,
): Promise<Membership | null> {
  return db
    .prepare(
      `SELECT m.id AS memberId, m.role, t.name AS teamName, COALESCE(o.name, t.organisation) AS organisation
       FROM team_member m JOIN team t ON t.id = m.teamId LEFT JOIN organisation o ON o.id = t.organisationId
       WHERE m.teamId = ? AND m.userId = ? AND m.status = 'joined' AND t.deletedAt IS NULL`,
    )
    .bind(teamId, userId)
    .first<Membership>();
}

// The teams an account (the one `?`) is in, as SQL: the caps are read before a write for its answer, and again inside
// the write, so requests racing past the first read can't together go over (MAX_TEAMS_PER_ACCOUNT, and the space's
// member limit, space-limit.ts). Their own space is not one of them.
export const JOINED_TEAMS = `(SELECT COUNT(*) FROM team_member jm JOIN team jt ON jt.id = jm.teamId
  WHERE jm.userId = ? AND jm.status = 'joined' AND jt.deletedAt IS NULL
    AND NOT ${IS_OWN('jt', 'jm.userId')})`;
// A team's (the one `?`) joined rows, and its open ones: invited or joined.
export const JOINED_MEMBERS = `(SELECT COUNT(*) FROM team_member om WHERE om.teamId = ? AND om.status = 'joined')`;
export const OPEN_MEMBERS = `(SELECT COUNT(*) FROM team_member om WHERE om.teamId = ? AND om.status IN ('invited', 'joined'))`;
// An invitation `m` still in its 28 days (the one `?` is now - INVITATION_TTL_MS): the hourly sweep marks it expired
// later, and until then it can't be accepted.
export const UNEXPIRED = `(m.clockStartedAt IS NULL OR m.clockStartedAt > ?)`;

export async function joinedTeamCount(db: D1Database, userId: string): Promise<number> {
  const row = await db.prepare(`SELECT ${JOINED_TEAMS} AS n`).bind(userId).first<{ n: number }>();
  return row?.n ?? 0;
}

export interface Member {
  id: string;
  userId: string | null;
  email: string;
  name: string | null;
  role: TeamRole;
  // 'declined' is an invitation turned down, or left unanswered until it expired (`expired`). It
  // stays on the list, granting nothing, so the admins can see the answer, until an admin removes it
  // or invites the address again.
  status: 'invited' | 'joined' | 'declined';
  expired: boolean;
  createdAt: number;
  // A joined member's published Google picture; null for an invitation.
  picture: string | null;
  // A joined member's presence colour (Settings › Profile), null for Automatic or an invitation: their disc in the
  // members list wears it, as their avatar does everywhere else.
  color: string | null;
  // Who sent the invitation, by their display name now (profile, then account); null for none, or an inviter whose
  // account is anonymised or closed.
  invitedByName: string | null;
  // When an open invitation's 28 days started (clockStartedAt: sent, or last resent); null for any other row.
  sentAt: number | null;
}

// Joined members, then open invitations, then the ones turned down; admins first in each. One statement: the inviter's
// name comes from two primary-key joins on `invitedBy`.
export async function listMembers(db: D1Database, teamId: string): Promise<Member[]> {
  const { results } = await db
    .prepare(
      `SELECT m.id, m.userId, m.email, u.name, m.role, m.status, m.expiredAt, m.createdAt,
              CASE WHEN m.status = 'joined' THEN ${MEMBER_PICTURE} END AS picture,
              CASE WHEN m.status = 'joined' THEN p.color END AS color,
              COALESCE(ip.name, NULLIF(iu.name, '')) AS invitedByName,
              CASE WHEN m.status = 'invited' THEN m.clockStartedAt END AS sentAt
       FROM team_member m LEFT JOIN "user" u ON u.id = m.userId
       LEFT JOIN profile p ON p.owner_id = m.userId
       LEFT JOIN "user" iu ON iu.id = m.invitedBy
       LEFT JOIN profile ip ON ip.owner_id = iu.id
       WHERE m.teamId = ? AND m.status IN ('invited', 'joined', 'declined')
       ORDER BY CASE m.status WHEN 'joined' THEN 0 WHEN 'invited' THEN 1 ELSE 2 END,
                CASE m.role WHEN 'admin' THEN 0 ELSE 1 END, m.email`,
    )
    .bind(teamId)
    .all<Omit<Member, 'expired'> & { expiredAt: number | null }>();
  return results.map(({ expiredAt, ...member }) => ({
    ...member,
    expired: expiredAt !== null,
    picture: profilePictureOf(member.picture),
    color: member.color ?? null,
    invitedByName: member.invitedByName ?? null,
    sentAt: member.sentAt ?? null,
  }));
}

// The organisation a team is in now, and whether this person is one of its admins (organisations.md "A team's
// organisation, for one person"): for an app that offers something only the organisation's admins may do in the
// team's work. Null for no such live team; `organisation` null for a team on its own or one still waiting on a request.
// `teamAdmin`: whether they are an admin of the team itself (a joined member with the admin role), or of its
// organisation, for what only a team's admins may do in its work.
export async function teamOrganisationFor(
  db: D1Database,
  teamId: string,
  userId: string,
): Promise<{
  organisation: { id: string; name: string } | null;
  admin: boolean;
  teamAdmin: boolean;
} | null> {
  const row = await db
    .prepare(
      `SELECT o.id AS id, o.name AS name,
              EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = o.id AND a.userId = ?2) AS admin,
              EXISTS (SELECT 1 FROM team_member m WHERE m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined'
                        AND m.role = 'admin') AS team_admin
       FROM team t LEFT JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
       WHERE t.id = ?1 AND t.deletedAt IS NULL`,
    )
    .bind(teamId, userId)
    .first<{ id: string | null; name: string | null; admin: number | null; team_admin: number }>();
  if (!row) return null;
  const admin = !!(row.id && row.name) && row.admin === 1;
  const teamAdmin = row.team_admin === 1 || admin;
  return row.id && row.name
    ? { organisation: { id: row.id, name: row.name }, admin, teamAdmin }
    : { organisation: null, admin: false, teamAdmin };
}
