// Community publishing for an organisation (liveworkspace/docs/specs/003-accounts/organisations.md "Community
// publishing"): `organisation.communityOff`, its admins' alone to change, each change in the audit log. Read by the
// index for a team, with who is in it, and by the Community service for an organisation. The service is only nudged as
// it changes, with no key, as billing is (billing-poke.ts): it asks here what is true before it acts on it.
import type { Env } from './env.ts';
import { organisationEvent, organisationStanding } from './organisations/shared.ts';
import { type Actor, fail, ok, type Result } from './teams/shared.ts';

/** Teams, or organisations, one read answers at most: as many posts as the Community's sweep asks about at once. */
export const MAX_COMMUNITY_SPACES = 100;

/** An organisation's switch, for all of its teams: its admins only. */
export async function setOrganisationCommunityOff(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  off: unknown,
  now = Date.now(),
): Promise<Result<{ off: boolean }>> {
  if (typeof off !== 'boolean') return fail(400, 'invalid_off');
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  const flag = off ? 1 : 0;
  // The event first, while the switch still reads as it was: saving the same again logs nothing.
  await db.batch([
    organisationEvent(
      db,
      {
        organisationId,
        organisationName: standing.name,
        change: 'community_off_changed',
        actor,
        at: now,
        detail: { off: off ? 'true' : 'false' },
      },
      {
        sql: 'EXISTS (SELECT 1 FROM organisation WHERE id = ? AND communityOff <> ?)',
        args: [organisationId, flag],
      },
    ),
    db
      .prepare(
        'UPDATE organisation SET communityOff = ?, updatedAt = ? WHERE id = ? AND communityOff <> ?',
      )
      .bind(flag, now, organisationId, flag),
  ]);
  return ok({ off });
}

export type CommunitySpace = {
  id: string;
  name: string;
  organisation: string | null;
  organisationName: string | null;
  /** Its organisation has turned Community publishing off. */
  off: boolean;
  /** The person asked about is in it now, and runs it (its admin, or its organisation's). False for nobody. */
  joined: boolean;
  admin: boolean;
};

/** Each live space of `teamIds` (a team, or a shared My Work), for the index: one statement by primary key. One that is
 *  not there is left out. */
export async function communitySpaces(
  db: D1Database,
  teamIds: readonly string[],
  userId: string | null,
): Promise<CommunitySpace[]> {
  const { results } = await db
    .prepare(
      `SELECT t.id, t.name, o.id AS organisation, o.name AS organisationName, o.communityOff AS off,
              m.role, EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = o.id AND a.userId = ?2) AS runs
         FROM json_each(?1) j CROSS JOIN team t ON t.id = j.value
         LEFT JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
         LEFT JOIN team_member m ON m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined'
        WHERE t.deletedAt IS NULL`,
    )
    .bind(JSON.stringify([...new Set(teamIds)]), userId)
    .all<{
      id: string;
      name: string;
      organisation: string | null;
      organisationName: string | null;
      off: number | null;
      role: string | null;
      runs: number;
    }>();
  return results.map((r) => ({
    id: r.id,
    name: r.name,
    organisation: r.organisation,
    organisationName: r.organisationName,
    off: r.off === 1,
    joined: r.role !== null,
    admin: r.role === 'admin' || r.runs === 1,
  }));
}

/** Whether each organisation has publishing off and when it last changed, for the Community service: one statement by
 *  primary key. A closed one holds nothing back: its teams are in another, or gone. */
export async function communityOrganisations(
  db: D1Database,
  ids: readonly string[],
): Promise<{ id: string; off: boolean; at: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT o.id, CASE WHEN o.deletedAt IS NULL THEN o.communityOff ELSE 0 END AS off, o.updatedAt AS at
         FROM organisation o WHERE o.id IN (SELECT value FROM json_each(?))`,
    )
    .bind(JSON.stringify(ids))
    .all<{ id: string; off: number; at: number }>();
  return results.map((r) => ({ id: r.id, off: r.off === 1, at: r.at }));
}

const NUDGE_TIMEOUT_MS = 3_000;
const NUDGE_TRIES = 2;

/** Tells the Community service an organisation's switch changed, before the admin is answered, so its posts are out of
 *  (or back in) the Community as they read "Saved". Never throws: a nudge that is lost is caught by the service's sweep. */
export async function nudgeCommunity(env: Env, organisationId: string): Promise<void> {
  if (!env.COMMUNITY) return;
  // Reached through the binding: the host is never looked up.
  const url = `https://community/api/community/organisations/${encodeURIComponent(organisationId)}/publishing`;
  for (let attempt = 1; attempt <= NUDGE_TRIES; attempt++) {
    try {
      const res = await env.COMMUNITY.fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(NUDGE_TIMEOUT_MS),
      });
      await res.body?.cancel();
      // 404: the Community is switched off there, or older than the switch.
      if (res.ok || res.status === 404) return;
      console.warn('[accounts] community nudge not taken', { status: res.status });
    } catch (error) {
      console.warn('[accounts] community nudge failed', {
        error: error instanceof Error ? error.name : 'fetch_failed',
      });
    }
  }
}
