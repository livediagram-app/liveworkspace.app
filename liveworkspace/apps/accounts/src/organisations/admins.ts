// An organisation's admins (liveworkspace/docs/specs/003-accounts/organisations.md): making someone in it one, and taking
// the role away, never the last one's. Every check is the database's word now.

import { leavingStatements, NOTHING_TO_STOP, type StopBefore } from '../teams/leaving.ts';
import { type Actor, fail, ok, type Result } from '../teams/shared.ts';
import { asAdmin, organisationEvent, organisationStanding } from './shared.ts';

type Done = Result<{ ok: true }>;
const DONE: Done = ok({ ok: true });

/** Makes someone in the organisation (in one of its teams) its admin. */
export async function addOrganisationAdmin(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  userId: unknown,
  now = Date.now(),
): Promise<Done> {
  if (typeof userId !== 'string' || !userId) return fail(400, 'user_invalid');
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const target = await organisationStanding(db, organisationId, userId);
  if (!target?.role) return fail(404, 'not_member');
  if (target.role === 'admin') return DONE;
  const name = await personName(db, userId);
  await db.batch([
    db
      .prepare(
        'INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, ?)',
      )
      .bind(organisationId, userId, now),
    organisationEvent(db, {
      organisationId,
      organisationName: org.value.name,
      change: 'admin_added',
      actor,
      at: now,
      detail: { personId: userId, memberName: name },
    }),
  ]);
  return DONE;
}

/** Takes an admin's role away (anyone's, their own included), never the last admin's: the count is checked inside
 *  the delete, so two admins removing each other at once can't both pass. What they run in the organisation's teams they
 *  are not in themselves stops first (teams/leaving.ts), as their place in those ends with the role. */
export async function removeOrganisationAdmin(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  userId: string,
  now = Date.now(),
  stopBefore: StopBefore = NOTHING_TO_STOP,
): Promise<Done> {
  const org = await asAdmin(db, organisationId, actor);
  if (!org.ok) return org;
  const held = await db
    .prepare(
      `SELECT createdAt, (SELECT COUNT(*) FROM organisation_admin c WHERE c.organisationId = ?1) AS admins
       FROM organisation_admin WHERE organisationId = ?1 AND userId = ?2`,
    )
    .bind(organisationId, userId)
    .first<{ createdAt: number; admins: number }>();
  if (!held) return fail(404, 'not_found');
  if (held.admins <= 1) return fail(409, 'last_admin');
  const { results: teams } = await db
    .prepare(
      `SELECT t.id, t.name, EXISTS (SELECT 1 FROM ai_key k WHERE k.owner_kind = 'team' AND k.owner_id = t.id
         AND k.set_by = ?2) AS keyed FROM team t WHERE t.organisationId = ?1 AND t.deletedAt IS NULL AND NOT EXISTS
         (SELECT 1 FROM team_member m WHERE m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined')`,
    )
    .bind(organisationId, userId)
    .all<{ id: string; name: string; keyed: number }>();
  const stopped = await stopBefore({
    userId,
    spaces: teams.map((team) => team.id),
    reason: 'left',
    actorId: actor.id,
    place: `${organisationId}:${held.createdAt}`,
  });
  if (!stopped.ok) return stopped;
  const name = await personName(db, userId);
  const gone = {
    sql: 'NOT EXISTS (SELECT 1 FROM organisation_admin WHERE organisationId = ? AND userId = ?)',
    args: [organisationId, userId],
  };
  // An AI key they added to a team they never joined goes with the role (teams/leaving.ts).
  const theirs: D1PreparedStatement[] = [];
  for (const team of teams.filter(({ keyed }) => keyed))
    theirs.push(
      ...(await leavingStatements(
        db,
        { teamId: team.id, teamName: team.name, userId, actor, at: now },
        gone,
      )),
    );
  const [removed] = await db.batch([
    db
      .prepare(
        `DELETE FROM organisation_admin WHERE organisationId = ?1 AND userId = ?2
           AND (SELECT COUNT(*) FROM organisation_admin c WHERE c.organisationId = ?1) > 1`,
      )
      .bind(organisationId, userId),
    organisationEvent(
      db,
      {
        organisationId,
        organisationName: org.value.name,
        change: 'admin_removed',
        actor,
        at: now,
        detail: { personId: userId, memberName: name },
      },
      gone,
    ),
    ...theirs,
  ]);
  if (!removed?.meta.changes) return fail(409, 'last_admin');
  await stopped.value();
  return DONE;
}

async function personName(db: D1Database, userId: string): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT COALESCE(NULLIF(p.name, ''), NULLIF(u.name, ''), u.email) AS name
       FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?`,
    )
    .bind(userId)
    .first<{ name: string | null }>();
  return row?.name ?? null;
}
