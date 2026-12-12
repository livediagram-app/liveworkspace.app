// What organisations tell people (liveworkspace/docs/specs/003-accounts/organisations.md "Telling people"): the notices
// kept for them (a request declined or approved, a team moved out of an organisation they run, an organisation they run
// renamed because its name was taken), and their Inbox's organisation part, read with their teams.

import { MAX_REQUESTS_SHOWN } from './shared.ts';

export type NoticeKind =
  'request_declined' | 'request_approved' | 'team_moved_out' | 'renamed_duplicate';

// A notice is kept this long, or until dismissed; the Inbox lists this many at most.
export const NOTICE_KEEP_MS = 90 * 24 * 60 * 60 * 1000;
export const NOTICES_SHOWN = 50;

interface NoticeFields {
  kind: NoticeKind;
  organisationId: string | null;
  organisationName: string;
  teamId?: string | null;
  teamName?: string | null;
  previousName?: string | null;
  at: number;
  /** SQL that must hold for the notice to be written (the change was made), run after it in the same batch. */
  guard?: { sql: string; args: unknown[] };
}

const COLUMNS =
  'id, userId, kind, organisationId, organisationName, teamId, teamName, previousName, createdAt';

/** One notice for one person, for the batch that makes its change. */
export function noticeTo(
  db: D1Database,
  userId: string,
  notice: NoticeFields,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO organisation_notice (${COLUMNS})
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?${notice.guard ? ` WHERE ${notice.guard.sql}` : ''}`,
    )
    .bind(
      crypto.randomUUID(),
      userId,
      notice.kind,
      notice.organisationId,
      notice.organisationName,
      notice.teamId ?? null,
      notice.teamName ?? null,
      notice.previousName ?? null,
      notice.at,
      ...(notice.guard?.args ?? []),
    );
}

/** One notice for each admin of `organisationId` (but `except`, who made the change), for the batch that makes it. */
export function noticeToAdmins(
  db: D1Database,
  notice: NoticeFields & { organisationId: string; except?: string | null },
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `INSERT INTO organisation_notice (${COLUMNS})
         SELECT lower(hex(randomblob(16))), a.userId, ?, ?, ?, ?, ?, ?, ?
         FROM organisation_admin a
         WHERE a.organisationId = ? AND a.userId IS NOT ?${notice.guard ? ` AND ${notice.guard.sql}` : ''}`,
      )
      .bind(
        notice.kind,
        notice.organisationId,
        notice.organisationName,
        notice.teamId ?? null,
        notice.teamName ?? null,
        notice.previousName ?? null,
        notice.at,
        notice.organisationId,
        notice.except ?? null,
        ...(notice.guard?.args ?? []),
      ),
  ];
}

export interface InboxRequest {
  id: string;
  organisationId: string;
  organisationName: string;
  kind: 'join_team' | 'add_team';
  teamId: string;
  teamName: string;
  userId: string;
  name: string | null;
  createdAt: number;
}

export interface OrganisationNotice {
  id: string;
  kind: NoticeKind;
  organisationId: string | null;
  organisationName: string;
  teamId: string | null;
  teamName: string | null;
  previousName: string | null;
  createdAt: number;
}

export interface OrganisationInbox {
  requests: InboxRequest[];
  notices: OrganisationNotice[];
}

/**
 * The person's Inbox from organisations: every open request waiting on an organisation they run (a team asking in, or
 * someone asking to join one of its teams), newest first, and their notices not dismissed. Two reads in one batch.
 */
export async function readOrganisationInbox(
  db: D1Database,
  userId: string,
  now = Date.now(),
): Promise<OrganisationInbox> {
  const [requests, notices] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        `SELECT r.id, r.organisationId, o.name AS organisationName, r.kind, r.teamId, t.name AS teamName, r.userId,
                COALESCE(NULLIF(p.name, ''), NULLIF(u.name, '')) AS name, r.createdAt
         FROM organisation_admin a
         JOIN organisation o ON o.id = a.organisationId AND o.deletedAt IS NULL
         JOIN organisation_request r ON r.organisationId = a.organisationId AND r.status = 'open'
         JOIN team t ON t.id = r.teamId AND t.deletedAt IS NULL
         LEFT JOIN "user" u ON u.id = r.userId LEFT JOIN profile p ON p.owner_id = r.userId
         WHERE a.userId = ?1 AND r.userId != ?1
         ORDER BY r.createdAt DESC, r.id LIMIT ?2`,
      )
      .bind(userId, MAX_REQUESTS_SHOWN),
    db
      .prepare(
        `SELECT id, kind, organisationId, organisationName, teamId, teamName, previousName, createdAt
         FROM organisation_notice
         WHERE userId = ? AND dismissedAt IS NULL AND createdAt > ?
         ORDER BY createdAt DESC, id LIMIT ?`,
      )
      .bind(userId, now - NOTICE_KEEP_MS, NOTICES_SHOWN),
  ]);
  return {
    requests: (requests?.results ?? []) as unknown as InboxRequest[],
    notices: (notices?.results ?? []) as unknown as OrganisationNotice[],
  };
}

/** Dismisses one of the person's notices; false when it isn't theirs (or is gone). */
export async function dismissNotice(
  db: D1Database,
  userId: string,
  noticeId: string,
  now = Date.now(),
): Promise<boolean> {
  const done = await db
    .prepare(
      'UPDATE organisation_notice SET dismissedAt = ? WHERE id = ? AND userId = ? AND dismissedAt IS NULL',
    )
    .bind(now, noticeId, userId)
    .run();
  return done.meta.changes > 0;
}

/** Notices past NOTICE_KEEP_MS go, dismissed or not (the daily cron). */
export async function sweepNotices(db: D1Database, now = Date.now()): Promise<number> {
  const swept = await db
    .prepare('DELETE FROM organisation_notice WHERE createdAt < ?')
    .bind(now - NOTICE_KEEP_MS)
    .run();
  return swept.meta.changes;
}
