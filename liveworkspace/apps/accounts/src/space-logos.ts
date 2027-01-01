// A team's and an organisation's square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo",
// organisations.md "The organisation's logo"): one row of the settings table each, under the team's or the
// organisation's own owner (no table of their own, no migration), set and removed by their admins, each change in the
// audit log. The bytes are checked here (`squareLogoProblem`), so only a square PNG or WebP is ever kept: an SVG was
// drawn to pixels by the crop step, and anything else is refused.

import {
  ORGANISATION_LOGO_SCOPE,
  SQUARE_LOGO_BODY_MAX,
  TEAM_LOGO_SCOPE,
  isSquareLogo,
  organisationLogoOwner,
  squareLogoProblem,
  teamLogoOwner,
} from '@liveworkspace/settings/square-logo';
import { organisationEvent, organisationStanding } from './organisations/shared.ts';
import { getTeamAuthority } from './teams/reads.ts';
import { type Actor, fail, ok, type Result, teamEvent } from './teams/shared.ts';

const readUrl = (prefs: string | null | undefined): string | null => {
  if (!prefs) return null;
  try {
    const url = (JSON.parse(prefs) as { url?: unknown } | null)?.url;
    return isSquareLogo(url) ? url : null;
  } catch {
    return null;
  }
};

async function readLogo(db: D1Database, owner: string, scope: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT prefs FROM settings WHERE owner_id = ? AND scope = ?')
    .bind(owner, scope)
    .first<{ prefs: string }>();
  return readUrl(row?.prefs);
}

/** A team's logo, or null. */
export const readTeamLogo = (db: D1Database, teamId: string) =>
  readLogo(db, teamLogoOwner(teamId), TEAM_LOGO_SCOPE);

/** An organisation's logo, or null. */
export const readOrganisationLogo = (db: D1Database, organisationId: string) =>
  readLogo(db, organisationLogoOwner(organisationId), ORGANISATION_LOGO_SCOPE);

const upsert = (db: D1Database, owner: string, scope: string, url: string, now: number) =>
  db
    .prepare(
      `INSERT INTO settings (owner_id, scope, prefs, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (owner_id, scope) DO UPDATE SET prefs = excluded.prefs, updated_at = excluded.updated_at`,
    )
    .bind(owner, scope, JSON.stringify({ url }), now);

const remove = (db: D1Database, owner: string, scope: string) =>
  db.prepare('DELETE FROM settings WHERE owner_id = ? AND scope = ?').bind(owner, scope);

/** A team's logo, taken off by its admins. */
const removeTeamLogoStatement = (db: D1Database, teamId: string) =>
  remove(db, teamLogoOwner(teamId), TEAM_LOGO_SCOPE);

/** A team's logo goes in the batch that deletes the team (teams/manage.ts deleteTeamRows), once it is deleted. */
export const deleteTeamLogoStatement = (db: D1Database, teamId: string) =>
  db
    .prepare(
      `DELETE FROM settings WHERE owner_id = ? AND scope = ?
         AND EXISTS (SELECT 1 FROM team WHERE id = ? AND deletedAt IS NOT NULL)`,
    )
    .bind(teamLogoOwner(teamId), TEAM_LOGO_SCOPE, teamId);

/** The same for every team `closed` (SQL and its binds) answers. */
export const closeTeamsLogosStatement = (db: D1Database, closed: string, args: unknown[]) =>
  db
    .prepare(
      `DELETE FROM settings WHERE owner_id IN (SELECT '${teamLogoOwner('')}' || id FROM (${closed}))
         AND scope = '${TEAM_LOGO_SCOPE}'`,
    )
    .bind(...args);

/** An organisation's logo goes when it is deleted or merged into another. */
export const deleteOrganisationLogoStatement = (db: D1Database, organisationId: string) =>
  remove(db, organisationLogoOwner(organisationId), ORGANISATION_LOGO_SCOPE);

/** The sweep's statement (closeEmptyOrganisations): the logos of closed organisations, however they closed. A range on
 *  the settings key, so it reads only organisations' rows. */
export const deleteClosedOrganisationLogosStatement = (db: D1Database) =>
  db
    .prepare(
      `DELETE FROM settings
       WHERE owner_id >= 'organisation:' AND owner_id < 'organisation;' AND scope = ?
         AND substr(owner_id, 14) IN (SELECT id FROM organisation WHERE deletedAt IS NOT NULL)`,
    )
    .bind(ORGANISATION_LOGO_SCOPE);

/** The logos of the live organisations `userId` runs or is in (a joined member of one of its teams), by id. */
export async function readOrganisationLogos(
  db: D1Database,
  userId: string,
): Promise<Record<string, string>> {
  const { results } = await db
    .prepare(
      `SELECT o.id, s.prefs FROM organisation o
       JOIN settings s ON s.owner_id = 'organisation:' || o.id AND s.scope = ?2
       WHERE o.deletedAt IS NULL AND o.id IN (
         SELECT organisationId FROM organisation_admin WHERE userId = ?1
         UNION
         SELECT t.organisationId FROM team_member m JOIN team t ON t.id = m.teamId
         WHERE m.userId = ?1 AND m.status = 'joined' AND t.deletedAt IS NULL AND t.organisationId IS NOT NULL)`,
    )
    .bind(userId, ORGANISATION_LOGO_SCOPE)
    .all<{ id: string; prefs: string }>();
  const logos: Record<string, string> = {};
  for (const row of results) {
    const url = readUrl(row.prefs);
    if (url) logos[row.id] = url;
  }
  return logos;
}

/** A logo save's body: `{ logo }`, refused before it is read when it says it is too big. */
export async function readLogoBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > SQUARE_LOGO_BODY_MAX) return TOO_LARGE;
  const text = await request.text().catch(() => '');
  if (text.length > SQUARE_LOGO_BODY_MAX) return TOO_LARGE;
  try {
    return (JSON.parse(text) as { logo?: unknown } | null)?.logo;
  } catch {
    return undefined;
  }
}

/** What readLogoBody answers for a body over the cap. */
export const TOO_LARGE = Symbol('too large');

const problemOf = (logo: unknown): Result<never> | null => {
  if (logo === TOO_LARGE) return fail(413, 'logo_too_large');
  const problem = squareLogoProblem(logo);
  return problem ? fail(problem === 'logo_too_large' ? 413 : 400, problem) : null;
};

/** Sets (a logo) or removes (null) a team's logo: its admins, and its organisation's (as getTeamAuthority has them). */
export async function setTeamLogo(
  db: D1Database,
  actor: Actor,
  teamId: string,
  logo: unknown,
  now = Date.now(),
): Promise<Result<{ logo: string | null }>> {
  const me = await getTeamAuthority(db, teamId, actor.id);
  if (!me) return fail(404, 'not_found');
  if (me.role !== 'admin') return fail(403, 'admin_only');
  const removing = logo === null;
  if (!removing) {
    const problem = problemOf(logo);
    if (problem) return problem;
  } else if (!(await readTeamLogo(db, teamId))) {
    // Nothing to remove: nothing changes, nothing is logged.
    return ok({ logo: null });
  }
  await db.batch([
    removing
      ? removeTeamLogoStatement(db, teamId)
      : upsert(db, teamLogoOwner(teamId), TEAM_LOGO_SCOPE, logo as string, now),
    teamEvent(db, {
      id: `team_logo_changed:${teamId}:${now}:${crypto.randomUUID()}`,
      type: 'team_logo_changed',
      teamId,
      teamName: me.teamName,
      actor,
      at: now,
      detail: { removed: removing ? 'true' : 'false' },
    }),
  ]);
  return ok({ logo: removing ? null : (logo as string) });
}

/** Sets (a logo) or removes (null) an organisation's logo: its admins only. */
export async function setOrganisationLogo(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  logo: unknown,
  now = Date.now(),
): Promise<Result<{ logo: string | null }>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  const removing = logo === null;
  if (!removing) {
    const problem = problemOf(logo);
    if (problem) return problem;
  } else if (!(await readOrganisationLogo(db, organisationId))) {
    return ok({ logo: null });
  }
  await db.batch([
    removing
      ? deleteOrganisationLogoStatement(db, organisationId)
      : upsert(
          db,
          organisationLogoOwner(organisationId),
          ORGANISATION_LOGO_SCOPE,
          logo as string,
          now,
        ),
    organisationEvent(db, {
      organisationId,
      organisationName: standing.name,
      change: 'logo_changed',
      actor,
      at: now,
      detail: { removed: removing ? 'true' : 'false' },
    }),
  ]);
  return ok({ logo: removing ? null : (logo as string) });
}
