// Reading organisations (liveworkspace/docs/specs/003-accounts/organisations.md): an account's organisations for the
// sidebar, one organisation's page by role, and its teams, admins and seats for the subscription service.

import { readDomains } from './domains.ts';
import { readOrganisationLogo } from '../space-logos.ts';
import { profilePictureOf } from '@liveworkspace/sites/picture';
import type { TeamRole } from '../teams/shared.ts';
import {
  MAX_REQUESTS_SHOWN,
  MAX_TEAMS_PER_ORGANISATION,
  organisationStanding,
  type OrganisationRole,
} from './shared.ts';

export interface MyOrganisation {
  id: string;
  name: string;
  role: OrganisationRole;
}

/** The organisations an account runs or is in (through a team), by name: the sidebar's sections. One statement. */
export async function listMyOrganisations(
  db: D1Database,
  userId: string,
): Promise<MyOrganisation[]> {
  const { results } = await db
    .prepare(
      `SELECT o.id, o.name,
              EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = o.id AND a.userId = ?1) AS admin
       FROM organisation o
       WHERE o.deletedAt IS NULL AND (
         o.id IN (SELECT organisationId FROM organisation_admin WHERE userId = ?1)
         OR o.id IN (SELECT t.organisationId FROM team t JOIN team_member m ON m.teamId = t.id
                     WHERE m.userId = ?1 AND m.status = 'joined' AND t.deletedAt IS NULL))
       ORDER BY o.name COLLATE NOCASE, o.id`,
    )
    .bind(userId)
    .all<{ id: string; name: string; admin: number }>();
  return results.map((row) => ({
    id: row.id,
    name: row.name,
    role: row.admin ? 'admin' : 'member',
  }));
}

/** One organisation Merge Organisations offers: another the reader runs, with its live teams and its people. */
export interface MergeChoice {
  id: string;
  name: string;
  teams: number;
  people: number;
}

/**
 * Merge Organisations' choices (organisations.md "Merging organisations"): the other live organisations the reader
 * runs, by name, each with its live teams and its people (a person counted once, whether in several teams or an admin
 * too). `admin_only` for a member of `organisationId`, and null for anyone outside it, who learns nothing of it. One
 * statement after the standing.
 */
export async function readMergeChoices(
  db: D1Database,
  organisationId: string,
  userId: string,
): Promise<MergeChoice[] | 'admin_only' | null> {
  const standing = await organisationStanding(db, organisationId, userId);
  if (!standing?.role) return null;
  if (standing.role !== 'admin') return 'admin_only';
  const { results } = await db
    .prepare(
      `SELECT o.id, o.name,
              (SELECT COUNT(*) FROM team t WHERE t.organisationId = o.id AND t.deletedAt IS NULL) AS teams,
              (SELECT COUNT(*) FROM (
                 SELECT m.userId FROM team_member m JOIN team t ON t.id = m.teamId
                 WHERE t.organisationId = o.id AND t.deletedAt IS NULL AND m.status = 'joined'
                   AND m.userId IS NOT NULL
                 UNION SELECT a.userId FROM organisation_admin a WHERE a.organisationId = o.id)) AS people
       FROM organisation o JOIN organisation_admin me ON me.organisationId = o.id AND me.userId = ?2
       WHERE o.deletedAt IS NULL AND o.id <> ?1
       ORDER BY o.name COLLATE NOCASE, o.id`,
    )
    .bind(organisationId, userId)
    .all<MergeChoice>();
  return results.map((row) => ({
    id: row.id,
    name: row.name,
    teams: row.teams,
    people: row.people,
  }));
}

export interface OrganisationTeam {
  id: string;
  name: string;
  memberCount: number;
  // The team's admins by name (those with one), longest-standing first.
  admins: string[];
  // The reader's own role in it, or null when they are not in it.
  myRole: TeamRole | null;
  // The reader asked to join it and the request waits.
  requested: boolean;
}

export interface OrganisationPerson {
  userId: string;
  name: string | null;
  email: string;
  picture: string | null;
  role: OrganisationRole;
  teams: { id: string; name: string; role: TeamRole }[];
}

export interface OrganisationRequest {
  id: string;
  kind: 'join_team' | 'add_team';
  teamId: string;
  teamName: string;
  userId: string;
  name: string | null;
  email: string | null;
  createdAt: number;
}

export interface OrganisationPage {
  organisation: {
    id: string;
    name: string;
    myRole: OrganisationRole;
    people: number;
    /** Restrict Members: the email domains a person must have to join its teams; empty when anyone may. */
    domains: string[];
    /** AI in Teams turned off: no AI in any of its teams' work (organisations.md "AI in Teams"). */
    noAi: boolean;
    /** Community Publishing turned off for all of its teams (organisations.md "Community publishing"). */
    communityOff: boolean;
    /** Its square logo (a PNG or WebP data URL), or null. */
    logo: string | null;
  };
  teams: OrganisationTeam[];
  // Admins only: everyone in it. A member gets an empty list.
  people: OrganisationPerson[];
  // Admins: every open request. Others: their own, and those to join a team they run.
  requests: OrganisationRequest[];
}

// People one page lists at most: 200 teams of 200 could name 40,000; the page shows the first this many by role and
// name, and its count says how many there are.
export const MAX_PEOPLE_SHOWN = 1000;

const PERSON_NAME = `COALESCE(NULLIF(p.name, ''), NULLIF(u.name, ''))`;
const PERSON_PICTURE = 'CASE WHEN COALESCE(p.show_picture, 1) = 1 THEN u.image END';

/** One organisation's page for someone in it (null for anyone else: they learn nothing of it). Four reads in one
 *  batch, whatever its size. */
export async function readOrganisation(
  db: D1Database,
  organisationId: string,
  userId: string,
): Promise<OrganisationPage | null> {
  const standing = await organisationStanding(db, organisationId, userId);
  if (!standing?.role) return null;
  const admin = standing.role === 'admin';
  const [teams, admins, people, requests, count] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        `SELECT t.id, t.name,
                (SELECT COUNT(*) FROM team_member c WHERE c.teamId = t.id AND c.status = 'joined') AS memberCount,
                (SELECT m.role FROM team_member m WHERE m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined')
                  AS myRole,
                EXISTS (SELECT 1 FROM organisation_request r WHERE r.teamId = t.id AND r.userId = ?2
                        AND r.kind = 'join_team' AND r.status = 'open') AS requested
         FROM team t WHERE t.organisationId = ?1 AND t.deletedAt IS NULL
         ORDER BY t.name COLLATE NOCASE, t.id LIMIT ?3`,
      )
      .bind(organisationId, userId, MAX_TEAMS_PER_ORGANISATION),
    db
      .prepare(
        `SELECT m.teamId, ${PERSON_NAME} AS name
         FROM team_member m JOIN team t ON t.id = m.teamId
         LEFT JOIN "user" u ON u.id = m.userId LEFT JOIN profile p ON p.owner_id = m.userId
         WHERE t.organisationId = ? AND t.deletedAt IS NULL AND m.status = 'joined' AND m.role = 'admin'
         ORDER BY m.createdAt, m.id`,
      )
      .bind(organisationId),
    db
      .prepare(
        admin
          ? `SELECT u.id AS userId, ${PERSON_NAME} AS name, u.email, ${PERSON_PICTURE} AS picture,
                    EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = ?1 AND a.userId = u.id)
                      AS admin,
                    (SELECT json_group_array(json_object('id', t.id, 'name', t.name, 'role', m.role))
                     FROM team_member m JOIN team t ON t.id = m.teamId
                     WHERE m.userId = u.id AND m.status = 'joined' AND t.organisationId = ?1
                       AND t.deletedAt IS NULL) AS teams
             FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id
             WHERE u.id IN (
               SELECT m.userId FROM team_member m JOIN team t ON t.id = m.teamId
               WHERE t.organisationId = ?1 AND t.deletedAt IS NULL AND m.status = 'joined'
               UNION SELECT userId FROM organisation_admin WHERE organisationId = ?1)
             ORDER BY admin DESC, ${PERSON_NAME} COLLATE NOCASE, u.email LIMIT ?2`
          : `SELECT 1 WHERE ?1 IS NULL AND ?2 IS NULL`,
      )
      .bind(organisationId, MAX_PEOPLE_SHOWN),
    db
      .prepare(
        `SELECT r.id, r.kind, r.teamId, t.name AS teamName, r.userId, ${PERSON_NAME} AS name, u.email, r.createdAt
         FROM organisation_request r JOIN team t ON t.id = r.teamId
         LEFT JOIN "user" u ON u.id = r.userId LEFT JOIN profile p ON p.owner_id = r.userId
         WHERE r.organisationId = ?1 AND r.status = 'open' AND t.deletedAt IS NULL AND (
           ?3 = 1 OR r.userId = ?2 OR (r.kind = 'join_team' AND EXISTS (
             SELECT 1 FROM team_member m WHERE m.teamId = r.teamId AND m.userId = ?2 AND m.status = 'joined'
               AND m.role = 'admin')))
         ORDER BY r.createdAt DESC, r.id LIMIT ?4`,
      )
      .bind(organisationId, userId, admin ? 1 : 0, MAX_REQUESTS_SHOWN),
    db
      .prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT m.userId FROM team_member m JOIN team t ON t.id = m.teamId
           WHERE t.organisationId = ?1 AND t.deletedAt IS NULL AND m.status = 'joined' AND m.userId IS NOT NULL
           UNION SELECT userId FROM organisation_admin WHERE organisationId = ?1)`,
      )
      .bind(organisationId),
  ]);
  const adminsOf = new Map<string, string[]>();
  for (const row of (admins?.results ?? []) as { teamId: string; name: string | null }[]) {
    if (!row.name) continue;
    const list = adminsOf.get(row.teamId) ?? [];
    list.push(row.name);
    adminsOf.set(row.teamId, list);
  }
  const switches = await db
    .prepare('SELECT noAi, communityOff FROM organisation WHERE id = ?')
    .bind(organisationId)
    .first<{ noAi: number; communityOff: number }>();
  type TeamRow = {
    id: string;
    name: string;
    memberCount: number;
    myRole: TeamRole | null;
    requested: number;
  };
  type PersonRow = {
    userId: string;
    name: string | null;
    email: string;
    picture: string | null;
    admin: number;
    teams: string;
  };
  return {
    organisation: {
      id: standing.id,
      name: standing.name,
      myRole: standing.role,
      people: ((count?.results ?? [])[0] as { n?: number } | undefined)?.n ?? 0,
      domains: await readDomains(db, organisationId),
      // Its square logo, or null (organisations.md "The organisation's logo").
      logo: await readOrganisationLogo(db, organisationId),
      noAi: switches?.noAi === 1,
      communityOff: switches?.communityOff === 1,
    },
    teams: ((teams?.results ?? []) as unknown as TeamRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      memberCount: row.memberCount,
      admins: adminsOf.get(row.id) ?? [],
      myRole: row.myRole ?? null,
      requested: Boolean(row.requested),
    })),
    people: admin
      ? ((people?.results ?? []) as unknown as PersonRow[]).map((row) => ({
          userId: row.userId,
          name: row.name ?? null,
          email: row.email,
          picture: profilePictureOf(row.picture),
          role: row.admin ? 'admin' : 'member',
          teams: parseTeams(row.teams),
        }))
      : [],
    requests: ((requests?.results ?? []) as unknown as OrganisationRequest[]).map((row) => ({
      id: row.id,
      kind: row.kind,
      teamId: row.teamId,
      teamName: row.teamName,
      userId: row.userId,
      name: row.name ?? null,
      email: row.email ?? null,
      createdAt: row.createdAt,
    })),
  };
}

function parseTeams(json: string | null): OrganisationPerson['teams'] {
  try {
    const list = JSON.parse(json ?? '[]') as OrganisationPerson['teams'];
    return Array.isArray(list)
      ? list
          .filter((t) => t && typeof t.id === 'string')
          .sort((a, b) => a.name.localeCompare(b.name))
      : [];
  } catch {
    return [];
  }
}

export interface OrganisationBilling {
  organisation: { id: string; name: string };
  // Its admins' account ids now: who may run its billing.
  admins: string[];
  teams: { id: string; name: string; members: number; seats: number }[];
  // The people of the covered teams, each once.
  seats: number;
}

/**
 * An organisation's teams, admins and seats, for the subscription service (subscription.md "Organisations"). Each
 * person in the covered teams (`covered`: team ids, or every team) is one seat, counted under the first covered team
 * by name they are in, so the teams' seats add up to the total. Null for an organisation that is gone. Two reads.
 */
export async function organisationBilling(
  db: D1Database,
  organisationId: string,
  covered: readonly string[] | 'all',
): Promise<OrganisationBilling | null> {
  const [org, admins, rows] = await db.batch<Record<string, unknown>>([
    db
      .prepare('SELECT id, name FROM organisation WHERE id = ? AND deletedAt IS NULL')
      .bind(organisationId),
    db
      .prepare('SELECT userId FROM organisation_admin WHERE organisationId = ? ORDER BY createdAt')
      .bind(organisationId),
    db
      .prepare(
        `SELECT t.id, t.name, m.userId FROM team t
         LEFT JOIN team_member m ON m.teamId = t.id AND m.status = 'joined' AND m.userId IS NOT NULL
         WHERE t.organisationId = ? AND t.deletedAt IS NULL
         ORDER BY t.name COLLATE NOCASE, t.id`,
      )
      .bind(organisationId),
  ]);
  const found = (org?.results ?? [])[0] as { id: string; name: string } | undefined;
  if (!found) return null;
  const chosen = covered === 'all' ? null : new Set(covered);
  const teams: OrganisationBilling['teams'] = [];
  const counted = new Set<string>();
  for (const row of (rows?.results ?? []) as {
    id: string;
    name: string;
    userId: string | null;
  }[]) {
    let team = teams.at(-1);
    if (team?.id !== row.id) {
      team = { id: row.id, name: row.name, members: 0, seats: 0 };
      teams.push(team);
    }
    if (!row.userId) continue;
    team.members += 1;
    if (chosen && !chosen.has(row.id)) continue;
    if (counted.has(row.userId)) continue;
    counted.add(row.userId);
    team.seats += 1;
  }
  return {
    organisation: found,
    admins: ((admins?.results ?? []) as { userId: string }[]).map((r) => r.userId),
    teams,
    seats: counted.size,
  };
}
