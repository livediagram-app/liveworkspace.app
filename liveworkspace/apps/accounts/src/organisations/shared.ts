// What every part of organisations shares (liveworkspace/docs/specs/003-accounts/organisations.md): the limits, the
// roles, the organisation_changed event and the authority check every write starts from.

import { eventStatement } from '../index-events.ts';
import { cleanTeamName } from '../teams/shared.ts';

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
  | 'billing_changed';

export const ORGANISATION_CHANGES: readonly OrganisationChange[] = [
  'team_created',
  'team_renamed',
  'team_deleted',
  'team_added',
  'team_moved_out',
  'admin_added',
  'admin_removed',
  'request_accepted',
  'request_refused',
  'renamed',
  'merged',
  'billing_changed',
];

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
