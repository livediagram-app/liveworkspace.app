// Courses asked of The Organisation, when a team joins or leaves one or two organisations merge
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes", `PUT /app/items/:id/courses`).
// A course's audience is kept as teams (courses.ts), read from accounts as its item is pushed or moved; when the teams
// themselves move, accounts' event of it (event-push.ts) puts the audiences right here, off the request's path.
// Every write states the whole audience, so an event sent again, or late, changes nothing it should not.
import { accountsOrganisationTeams, type OrganisationTeams } from './accounts-access';
import { teamScope } from './auth';
import type { Env } from './env';

/** The parts of an account event this reads. */
type Changed = { type: string; detail?: Record<string, string | null> | null };

// The changes that alter which teams are in an organisation.
const TEAMS_CHANGED: ReadonlySet<unknown> = new Set([
  'team_created',
  'team_added',
  'team_moved_out',
  'merged',
]);

/** Asks every `organisation` course of these teams' items of exactly these teams (one organisation's, or a team that
 *  is in none). Found from the audience's own index: such a course always asks its item's team. */
async function askExactly(db: D1Database, teams: readonly string[]): Promise<void> {
  const args = [JSON.stringify(teams.map(teamScope)), JSON.stringify(teams)] as const;
  const courses = `SELECT DISTINCT c.item_id, c.course_id, c.asked_at FROM item_course_audience a
    JOIN item_courses c ON c.item_id = a.item_id AND c.course_id = a.course_id
    JOIN items i ON i.id = c.item_id
    WHERE a.member IN (SELECT value FROM json_each(?1)) AND c.audience = 'organisation'
      AND i.team_id IN (SELECT value FROM json_each(?2))`;
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO item_course_audience (member, item_id, course_id, asked_at)
         SELECT t.value, k.item_id, k.course_id, k.asked_at FROM (${courses}) k JOIN json_each(?1) t`,
      )
      .bind(...args),
    db
      .prepare(
        `DELETE FROM item_course_audience
         WHERE (item_id, course_id) IN (SELECT item_id, course_id FROM (${courses}))
           AND member LIKE 't:%' AND member NOT IN (SELECT value FROM json_each(?1))`,
      )
      .bind(...args),
  ]);
}

/** After accounts' events are stored: the courses of each organisation whose teams changed are asked of the teams it
 *  has now, and a team that left one is asked for its own courses alone or with its new organisation's. An
 *  organisation accounts can't answer for keeps its audiences until its items' next push. */
export async function askChangedOrganisations(
  env: Env,
  events: readonly Changed[],
  organisationTeams: OrganisationTeams = accountsOrganisationTeams(env),
): Promise<void> {
  const organisations = new Set<string>();
  const left = new Set<string>();
  for (const { type, detail } of events) {
    if (type !== 'organisation_changed' || !detail || !TEAMS_CHANGED.has(detail.change)) continue;
    if (detail.teamId) organisations.add(detail.teamId);
    if (detail.change === 'team_moved_out' && detail.targetTeamId) left.add(detail.targetTeamId);
  }
  for (const organisationId of organisations) {
    const teams = await organisationTeams({ organisationId });
    if (teams && teams.length > 0) await askExactly(env.INDEX_DB, teams);
  }
  for (const teamId of left) {
    const teams = await organisationTeams({ teamId });
    if (teams) await askExactly(env.INDEX_DB, [...new Set([teamId, ...teams])]);
  }
}
