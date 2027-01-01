// What every part of organisations shares (liveworkspace/docs/specs/003-accounts/organisations.md): the limits, the
// roles, the organisation_changed event and the authority check every write starts from.

import { eventStatement } from '../index-events.ts';
import { deleteClosedOrganisationLogosStatement } from '../space-logos.ts';
import { type Actor, cleanTeamName, fail, ok, type Result } from '../teams/shared.ts';

// Live teams one organisation holds at most (organisations.md "Limits").
export const MAX_TEAMS_PER_ORGANISATION = 200;
// An organisation's name, at most (a team's rule).
export const ORGANISATION_NAME_MAX = 80;
// Open requests one organisation's page shows at most.
export const MAX_REQUESTS_SHOWN = 200;

export type OrganisationRole = 'admin' | 'member';

/** What an organisation's change is, as its audit log words it (`detail.change`). */
export type OrganisationChange =
  | 'team_created'
  | 'team_renamed'
  | 'team_deleted'
  | 'team_added'
  | 'team_moved_out'
  | 'admin_added'
  | 'admin_removed'
  | 'request_accepted'
  | 'request_refused'
  | 'renamed'
  | 'merged'
  | 'billing_changed'
  | 'domains_changed'
  | 'ai_off_changed'
  | 'community_off_changed'
  | 'logo_changed'
  | 'people_imported';

/** A new organisation's id. The ones the migration made are `org_<teamId>`. */
export const newOrganisationId = () => `org_${crypto.randomUUID()}`;

/** An organisation's name: a team's rules (cut to 80, no invisible characters), or null for none. */
export const cleanOrganisationName = cleanTeamName;

/** An id as a route carries it: letters, digits, `-` and `_`, as every id here is minted. */
export const isOrganisationId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value);

/**
 * One `organisation_changed` event for the organisation's audit log (the team audit log, under its id), queued in the
 * batch that makes its change. `guard` holds only when the change was made.
 */
export function organisationEvent(
  db: D1Database,
  event: {
    organisationId: string;
    organisationName: string;
    change: OrganisationChange;
    actor: { id: string | null; name?: string | null } | null;
    at: number;
    detail?: Record<string, string | null>;
  },
  guard?: { sql: string; args: unknown[] },
): D1PreparedStatement {
  return eventStatement(
    db,
    {
      id: `organisation_changed:${event.organisationId}:${event.change}:${event.at}:${crypto.randomUUID()}`,
      type: 'organisation_changed',
      actorId: event.actor?.id ?? null,
      actorName: event.actor?.name ?? null,
      title: event.organisationName,
      detail: { teamId: event.organisationId, change: event.change, ...event.detail },
      at: event.at,
    },
    guard,
  );
}

/** A live organisation and what the person is to it now: its admin, a member (in one of its teams), or nothing. */
export interface OrganisationStanding {
  id: string;
  name: string;
  role: OrganisationRole | null;
}

export async function organisationStanding(
  db: D1Database,
  organisationId: string,
  userId: string,
): Promise<OrganisationStanding | null> {
  const row = await db
    .prepare(
      `SELECT o.id, o.name,
              EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = o.id AND a.userId = ?2) AS admin,
              EXISTS (SELECT 1 FROM team t JOIN team_member m ON m.teamId = t.id
                      WHERE t.organisationId = o.id AND t.deletedAt IS NULL
                        AND m.userId = ?2 AND m.status = 'joined') AS member
       FROM organisation o WHERE o.id = ?1 AND o.deletedAt IS NULL`,
    )
    .bind(organisationId, userId)
    .first<{ id: string; name: string; admin: number; member: number }>();
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    role: row.admin ? 'admin' : row.member ? 'member' : null,
  };
}

/** SQL: the live teams of the organisation bound as `?`, for the cap checked inside a write. */
export const ORGANISATION_TEAMS = `(SELECT COUNT(*) FROM team ot WHERE ot.organisationId = ? AND ot.deletedAt IS NULL)`;

/** As `closeIfEmptyStatements`, for the organisation a team (deleted in the same batch) was in. */
export function closeTeamsOrganisationIfEmptyStatements(
  db: D1Database,
  teamId: string,
  now: number,
): D1PreparedStatement[] {
  const of = '(SELECT organisationId FROM team WHERE id = ?2)';
  return [
    db
      .prepare(
        `UPDATE organisation SET deletedAt = ?1, updatedAt = ?1
         WHERE id = ${of} AND deletedAt IS NULL AND ${ORGANISATION_TEAMS.replace('?', 'organisation.id')} = 0`,
      )
      .bind(now, teamId),
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused'
         WHERE organisationId = ${of} AND status = 'open'
           AND EXISTS (SELECT 1 FROM organisation WHERE id = ${of} AND deletedAt = ?1)`,
      )
      .bind(now, teamId),
  ];
}

/** The same for the organisations of every team `closed` answers: SQL whose binds end with the moment they closed, `?2`. */
export function closeTeamsOrganisationsIfEmptyStatements(
  db: D1Database,
  closed: string,
  args: unknown[],
): D1PreparedStatement[] {
  const of = `(SELECT organisationId FROM team WHERE id IN (${closed}))`;
  return [
    db
      .prepare(
        `UPDATE organisation SET deletedAt = ?2, updatedAt = ?2
         WHERE id IN ${of} AND deletedAt IS NULL AND ${ORGANISATION_TEAMS.replace('?', 'organisation.id')} = 0`,
      )
      .bind(...args),
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused' WHERE status = 'open'
           AND organisationId IN (SELECT id FROM organisation WHERE deletedAt = ?2 AND id IN ${of})`,
      )
      .bind(...args),
  ];
}

/** How long an organisation may stand with no team before the sweep closes it (never one being made). */
export const EMPTY_ORGANISATION_GRACE_MS = 10 * 60_000;

/**
 * The sweep (the frequent cron): organisations with no team, older than the grace, close with their open requests:
 * one left empty before the last team's leaving closed it, or by any path that missed it. Up to `limit` a run.
 */
export async function closeEmptyOrganisations(
  db: D1Database,
  now = Date.now(),
  limit = 100,
): Promise<number> {
  const [closed] = await db.batch([
    db
      .prepare(
        `UPDATE organisation SET deletedAt = ?1, updatedAt = ?1
         WHERE id IN (
           SELECT o.id FROM organisation o
           WHERE o.deletedAt IS NULL AND o.createdAt < ?2
             AND NOT EXISTS (SELECT 1 FROM team t WHERE t.organisationId = o.id AND t.deletedAt IS NULL)
           LIMIT ?3)`,
      )
      .bind(now, now - EMPTY_ORGANISATION_GRACE_MS, limit),
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused'
         WHERE status = 'open'
           AND organisationId IN (SELECT id FROM organisation WHERE deletedAt = ?1)`,
      )
      .bind(now),
    // The logos of closed organisations, however they closed (organisations.md "The organisation's logo").
    deleteClosedOrganisationLogosStatement(db),
  ]);
  return closed?.meta.changes ?? 0;
}

/**
 * The statements that close an organisation left with no team (organisations.md "An organisation with no team is
 * deleted"), for the end of the batch that took its last team (moved out, removed or deleted): checked inside the
 * update, so a team moving in at that moment keeps it. Its open requests close with it.
 */
export function closeIfEmptyStatements(
  db: D1Database,
  organisationId: string,
  now: number,
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `UPDATE organisation SET deletedAt = ?1, updatedAt = ?1
         WHERE id = ?2 AND deletedAt IS NULL AND ${ORGANISATION_TEAMS.replace('?', '?2')} = 0`,
      )
      .bind(now, organisationId),
    db
      .prepare(
        `UPDATE organisation_request SET status = 'refused'
         WHERE organisationId = ?1 AND status = 'open'
           AND EXISTS (SELECT 1 FROM organisation WHERE id = ?1 AND deletedAt = ?2)`,
      )
      .bind(organisationId, now),
  ];
}

/** The organisation, when the actor is its admin; else why not (404 for someone outside it, 403 for a member). */
export async function asAdmin(
  db: D1Database,
  organisationId: string,
  actor: Actor,
): Promise<Result<{ id: string; name: string }>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  return ok({ id: standing.id, name: standing.name });
}
