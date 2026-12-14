// No AI for a team or an organisation (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI for a team or an
// organisation", owner 2026-12-13): `team.noAi` and `organisation.noAi`. Either on turns AI off in the team's work for
// everyone in it, hidden by every app's page and refused by the key door. Written only by its admins, each change in
// the audit log; a person's own No AI (ai-off.ts) is apart.
import { getTeamAuthority } from '../teams/reads.ts';
import { type Actor, fail, ok, type Result, teamEvent } from '../teams/shared.ts';
import { organisationEvent, organisationStanding } from '../organisations/shared.ts';

/** Who turned AI off in a team's work: its own admins, its organisation's, or nobody. */
export type TeamAiOff = 'team' | 'organisation' | null;

type OffRow = { team: number; organisation: number | null };

const offOf = (row: OffRow | null): TeamAiOff =>
  !row ? null : row.organisation ? 'organisation' : row.team ? 'team' : null;

/** Whether AI is off in a team's work, by the team alone: for work no person's request is behind (an Automation's AI
 *  steps), vouched for by the app that runs it. */
export async function readTeamAiOff(db: D1Database, teamId: string): Promise<TeamAiOff> {
  const row = await db
    .prepare(
      `SELECT t.noAi AS team, o.noAi AS organisation
         FROM team t LEFT JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
        WHERE t.id = ? AND t.deletedAt IS NULL`,
    )
    .bind(teamId)
    .first<OffRow>();
  return offOf(row);
}

/** The same, for a person in the team: null for a team they are not joined to, so its setting never leaks. */
export async function readMemberTeamAiOff(
  db: D1Database,
  userId: string,
  teamId: string,
): Promise<TeamAiOff> {
  const row = await db
    .prepare(
      `SELECT t.noAi AS team, o.noAi AS organisation
         FROM team t JOIN team_member m ON m.teamId = t.id AND m.userId = ?1 AND m.status = 'joined'
         LEFT JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
        WHERE t.id = ?2 AND t.deletedAt IS NULL`,
    )
    .bind(userId, teamId)
    .first<OffRow>();
  return offOf(row);
}

/** Each joined team's switch and its organisation's, for Settings › AI's team rows. */
export async function readTeamsAiOff(
  db: D1Database,
  userId: string,
): Promise<Map<string, { team: boolean; organisation: boolean }>> {
  const { results } = await db
    .prepare(
      `SELECT t.id, t.noAi AS team, o.noAi AS organisation
         FROM team t JOIN team_member m ON m.teamId = t.id AND m.userId = ? AND m.status = 'joined'
         LEFT JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
        WHERE t.deletedAt IS NULL`,
    )
    .bind(userId)
    .all<OffRow & { id: string }>();
  return new Map(
    (results ?? []).map((r) => [r.id, { team: r.team === 1, organisation: r.organisation === 1 }]),
  );
}

/** A team's switch: its admins (or its organisation's) only. */
export async function setTeamAiOff(
  db: D1Database,
  actor: Actor,
  teamId: string,
  off: unknown,
  now = Date.now(),
): Promise<Result<{ off: boolean }>> {
  if (typeof off !== 'boolean') return fail(400, 'invalid_off');
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const flag = off ? 1 : 0;
  // Logged only when this write turned it (updatedAt is this write's own): saving the same again logs nothing.
  const guard = {
    sql: 'EXISTS (SELECT 1 FROM team WHERE id = ? AND noAi = ? AND updatedAt = ?)',
    args: [teamId, flag, now],
  };
  await db.batch([
    db
      .prepare('UPDATE team SET noAi = ?, updatedAt = ? WHERE id = ? AND noAi <> ?')
      .bind(flag, now, teamId, flag),
    teamEvent(
      db,
      {
        id: `team_ai_off_changed:${teamId}:${now}:${crypto.randomUUID()}`,
        type: 'team_ai_off_changed',
        teamId,
        teamName: me.teamName,
        actor,
        at: now,
        detail: { off: off ? 'true' : 'false' },
      },
      guard,
    ),
  ]);
  return ok({ off });
}

/** An organisation's switch, for all of its teams: its admins only. */
export async function setOrganisationAiOff(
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
  await db.batch([
    db
      .prepare('UPDATE organisation SET noAi = ?, updatedAt = ? WHERE id = ? AND noAi <> ?')
      .bind(flag, now, organisationId, flag),
    organisationEvent(
      db,
      {
        organisationId,
        organisationName: standing.name,
        change: 'ai_off_changed',
        actor,
        at: now,
        detail: { off: off ? 'true' : 'false' },
      },
      {
        sql: 'EXISTS (SELECT 1 FROM organisation WHERE id = ? AND noAi = ? AND updatedAt = ?)',
        args: [organisationId, flag, now],
      },
    ),
  ]);
  return ok({ off });
}
