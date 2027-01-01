// A deleted team's work goes to whoever made it, or to whoever deleted the team where their account is closed
// (liveworkspace/docs/specs/003-accounts/accounts.md "How the index learns a team is gone"). The index holds the work
// and moves it; accounts is where a team's end, and who ended it, is known:
//
// - `returnTeamsWork` tells the index right after a deletion which teams to look at. It only names them: the index
//   asks back (`POST /api/account/index/teams-deleted`) before it touches anything. A call that fails is logged and
//   costs nothing but time, as the index's own cron asks about every team it holds work for.
// - `deletedTeams` and `whoDeleted` are what that door answers.

import type { Env } from './env.ts';
import { indexPurgeConfig } from './index-purge.ts';
import { endingsDone, endingsOf, type EndingNow } from './teams/ending.ts';
import { DELETED_MEMBER_EMAIL } from './teams/shared.ts';

type WaitUntil = (promise: Promise<unknown>) => void;

// The most ids one call may ask about, at the index's door and the media service's.
export const MAX_DELETED_TEAM_IDS = 100;
// The index works for up to five seconds before answering; what is left, its cron carries on.
const RETURN_TIMEOUT_MS = 15_000;

/** Those of `ids` whose team is deleted. A live team, and an id that is no team, are left out. */
export async function deletedTeams(db: D1Database, ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT id FROM team
        WHERE deletedAt IS NOT NULL AND id IN (SELECT value FROM json_each(?))`,
    )
    .bind(JSON.stringify(ids))
    .all<{ id: string }>();
  return results.map((r) => r.id);
}

/** A deleted team, and what accounts knows of who deleted it, the surest first. */
export type DeletedTeam = {
  id: string;
  /** Who deleted it, from its organisation's event while that still waits for the index (index-events.ts). */
  deletedBy: string | null;
  /** The organisations whose audit log, which the index keeps, may hold that event: the team's, and any merged into
   *  it since (a merge takes its deleted teams along, and leaves its log). */
  organisations: string[];
  /** Who its rows say deleted it: the one admin who went with it. A deletion leaves `admin` to whoever made it alone
   *  (teams/manage.ts deleteTeamRows). Null where the rows can't say: they went before that with several admins, or
   *  with one whose account has closed since; the team closed with an account; or an organisation's admin from outside
   *  the team deleted it. */
  admin: string | null;
  /** What the person whose own space it was chose for the files they made in it (teams/ending.ts); absent for any other. */
  end?: EndingNow;
};

/** Who deleted each of `ids` (teams already known to be deleted). */
export async function whoDeleted(db: D1Database, ids: readonly string[]): Promise<DeletedTeam[]> {
  if (ids.length === 0) return [];
  const asked = JSON.stringify(ids);
  const [endings, waiting, organisations, admins] = await Promise.all([
    endingsOf(db, ids),
    db
      .prepare(
        `SELECT json_extract(body, '$.detail.targetTeamId') AS team, json_extract(body, '$.actorId') AS person
           FROM index_events_outbox
          WHERE json_extract(body, '$.detail.change') = 'team_deleted'
            AND json_extract(body, '$.detail.targetTeamId') IN (SELECT value FROM json_each(?))`,
      )
      .bind(asked)
      .all<{ team: string; person: string | null }>(),
    db
      .prepare(
        `WITH RECURSIVE held (team, organisation) AS (
           SELECT id, organisationId FROM team
            WHERE id IN (SELECT value FROM json_each(?)) AND organisationId IS NOT NULL
           UNION
           SELECT held.team, o.id FROM held JOIN organisation o ON o.mergedInto = held.organisation)
         SELECT team, organisation FROM held`,
      )
      .bind(asked)
      .all<{ team: string; organisation: string }>(),
    // The admins whose row went in the team's own deletion. An admin whose account has closed is counted, not named:
    // they may have been the one.
    db
      .prepare(
        `SELECT m.teamId AS team, MAX(m.userId) AS person
           FROM team_member m JOIN team t ON t.id = m.teamId
          WHERE m.teamId IN (SELECT value FROM json_each(?)) AND m.status = 'removed' AND m.role = 'admin'
            AND ((m.userId IS NOT NULL AND m.updatedAt = t.deletedAt)
              OR (m.email = ? AND m.updatedAt >= t.deletedAt))
          GROUP BY m.teamId HAVING COUNT(*) = 1`,
      )
      .bind(asked, DELETED_MEMBER_EMAIL)
      .all<{ team: string; person: string | null }>(),
  ]);
  const deletedBy = new Map(waiting.results.map((r) => [r.team, r.person]));
  const admin = new Map(admins.results.map((r) => [r.team, r.person]));
  return ids.map((id) => ({
    id,
    deletedBy: deletedBy.get(id) ?? null,
    organisations: organisations.results.filter((r) => r.team === id).map((r) => r.organisation),
    admin: admin.get(id) ?? null,
    ...(endings.has(id) && { end: endings.get(id)! }),
  }));
}

/** After a deletion: the index is told which teams to look at, off the request's path. Never throws. */
export function returnTeamsWork(env: Env, teamIds: string[], waitUntil: WaitUntil): void {
  waitUntil(tellIndex(env, teamIds));
}

async function tellIndex(env: Env, teamIds: string[]): Promise<void> {
  const { indexUrl, indexService, indexKey } = indexPurgeConfig(env);
  if (!indexUrl || !indexKey) return;
  const send = indexService ? indexService.fetch.bind(indexService) : fetch;
  try {
    const response = await send(`${indexUrl}/internal/teams-deleted`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${indexKey}` },
      body: JSON.stringify({ teamIds }),
      signal: AbortSignal.timeout(RETURN_TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as { done?: unknown } | null;
    if (!response.ok) throw new Error(`status_${response.status}`);
    if (body?.done === true) await endingsDone(env.AUTH_DB, teamIds);
  } catch (error) {
    console.warn("[teams] deleted teams' work: index not told; its cron asks", {
      error: error instanceof Error ? error.message : 'fetch_failed',
    });
  }
}
