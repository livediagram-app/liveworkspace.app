// Brand kits (liveworkspace/docs/specs/003-accounts/brand-kit.md): a person's and a team's logos, colours and faces,
// kept as three rows of the settings table under their own scopes (no table of their own, no migration), and the
// account API's routes on both doors: `brand-kit` (the person's own) and `teams/:id/brand-kit` (every member reads,
// its admins change it). Both doors have refused a guest, an API token and a cross-origin write before these run.
import {
  BRAND_KIT_BODY_MAX,
  BRAND_KIT_SCOPE,
  BRAND_LOGO_SCOPES,
  brandKitOwner,
  isBrandLogo,
  isEmptyBrandKit,
  parseBrandKit,
  type BrandKit,
} from '@liveworkspace/settings/brand-kit';
import { isSquareLogo, TEAM_LOGO_SCOPE } from '@liveworkspace/settings/square-logo';
import { error, json } from './account-api/http.ts';
import { readOrganisationLogos } from './space-logos.ts';
import { getTeamAuthority } from './teams/reads.ts';

const SCOPES = [BRAND_KIT_SCOPE, BRAND_LOGO_SCOPES.light, BRAND_LOGO_SCOPES.dark] as const;
const IN_SCOPES = `scope IN ('${SCOPES.join("', '")}')`;

type Row = { scope: string; prefs: string };

const readJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

/** An owner's kit, or null when it has none. */
export async function readBrandKit(db: D1Database, owner: string): Promise<BrandKit | null> {
  const { results } = await db
    .prepare(`SELECT scope, prefs FROM settings WHERE owner_id = ? AND ${IN_SCOPES}`)
    .bind(owner)
    .all<Row>();
  const rows = new Map(results.map((r) => [r.scope, readJson(r.prefs)]));
  const kit = rows.get(BRAND_KIT_SCOPE);
  if (!kit || typeof kit !== 'object') return null;
  const url = (scope: string) => (rows.get(scope) as { url?: unknown } | undefined)?.url ?? null;
  return parseBrandKit({
    ...kit,
    logos: { light: url(BRAND_LOGO_SCOPES.light), dark: url(BRAND_LOGO_SCOPES.dark) },
  });
}

/** Removes an owner's kit, all three rows. */
export const deleteBrandKitStatement = (db: D1Database, owner: string): D1PreparedStatement =>
  db.prepare(`DELETE FROM settings WHERE owner_id = ? AND ${IN_SCOPES}`).bind(owner);

/** A team's kit goes in the batch that deletes the team (teams/manage.ts deleteTeamRows), once it is deleted. */
export const deleteTeamBrandKitStatement = (db: D1Database, teamId: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM settings WHERE owner_id = ? AND ${IN_SCOPES}
         AND EXISTS (SELECT 1 FROM team WHERE id = ? AND deletedAt IS NOT NULL)`,
    )
    .bind(brandKitOwner('team', teamId), teamId);

/** The same for every team `closed` (SQL and its binds) answers. */
export const closeTeamsBrandKitsStatement = (
  db: D1Database,
  closed: string,
  args: unknown[],
): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM settings WHERE owner_id IN (SELECT '${brandKitOwner('team', '')}' || id FROM (${closed})) AND ${IN_SCOPES}`,
    )
    .bind(...args);

const upsert = (db: D1Database, owner: string, scope: string, value: unknown, now: number) =>
  db
    .prepare(
      `INSERT INTO settings (owner_id, scope, prefs, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (owner_id, scope) DO UPDATE SET prefs = excluded.prefs, updated_at = excluded.updated_at`,
    )
    .bind(owner, scope, JSON.stringify(value), now);

/** The statements that save `kit` whole for `owner`: the kit's row, each logo's row (or its removal), one batch. An
 *  empty kit is no kit: its rows go. */
export function saveBrandKitStatements(
  db: D1Database,
  owner: string,
  kit: BrandKit,
  now = Date.now(),
): D1PreparedStatement[] {
  if (isEmptyBrandKit(kit)) return [deleteBrandKitStatement(db, owner)];
  const { logos, ...rest } = kit;
  const statements = [upsert(db, owner, BRAND_KIT_SCOPE, rest, now)];
  for (const side of ['light', 'dark'] as const) {
    const url = logos[side];
    const scope = BRAND_LOGO_SCOPES[side];
    statements.push(
      url
        ? upsert(db, owner, scope, { url }, now)
        : db.prepare('DELETE FROM settings WHERE owner_id = ? AND scope = ?').bind(owner, scope),
    );
  }
  return statements;
}

/** A team's logos: its kit's for light and dark pages, and its own square logo (`own`, accounts.md "The team's
 *  logo"), any of them null. */
export type TeamLogos = { light: string | null; dark: string | null; own: string | null };

/** The logos of every team `userId` has joined whose kit has one, or that has its own square logo (brand-kit.md "A
 *  team's logo is its icon"), by team id: one statement, each team's logo rows found on the settings key, and a kit
 *  logo row with no kit row is no logo. */
export async function readTeamLogos(
  db: D1Database,
  userId: string,
): Promise<Record<string, TeamLogos>> {
  const { results } = await db
    .prepare(
      `SELECT m.teamId, s.scope, s.prefs
       FROM team_member m JOIN team t ON t.id = m.teamId AND t.deletedAt IS NULL
       JOIN settings s ON s.owner_id = 'team:' || m.teamId AND s.scope IN (?2, ?3, ?5)
       WHERE m.userId = ?1 AND m.status = 'joined'
         AND (s.scope = ?5 OR EXISTS (SELECT 1 FROM settings k WHERE k.owner_id = s.owner_id AND k.scope = ?4))`,
    )
    .bind(userId, BRAND_LOGO_SCOPES.light, BRAND_LOGO_SCOPES.dark, BRAND_KIT_SCOPE, TEAM_LOGO_SCOPE)
    .all<{ teamId: string; scope: string; prefs: string }>();
  const logos: Record<string, TeamLogos> = {};
  for (const row of results) {
    const url = (readJson(row.prefs) as { url?: unknown } | null)?.url;
    const own = row.scope === TEAM_LOGO_SCOPE;
    if (own ? !isSquareLogo(url) : !isBrandLogo(url)) continue;
    const team = (logos[row.teamId] ??= { light: null, dark: null, own: null });
    team[own ? 'own' : row.scope === BRAND_LOGO_SCOPES.dark ? 'dark' : 'light'] = url as string;
  }
  return logos;
}

const isTeamLogosPath = (parts: string[]): boolean =>
  parts.length === 2 && parts[0] === 'brand-kit' && parts[1] === 'team-logos';

/** Whether `parts` is a brand kit route (`['brand-kit']`, `['brand-kit', 'team-logos']`,
 *  `['teams', id, 'brand-kit']`). */
export const isBrandKitPath = (parts: string[]): boolean =>
  (parts.length === 1 && parts[0] === 'brand-kit') ||
  isTeamLogosPath(parts) ||
  (parts.length === 3 && parts[0] === 'teams' && !!parts[1] && parts[2] === 'brand-kit');

// A save's body, read whole only when it is small enough: a kit at its limits is well under BRAND_KIT_BODY_MAX.
async function readKitBody(request: Request): Promise<{ kit: BrandKit } | Response> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > BRAND_KIT_BODY_MAX) return error(413, 'brand_kit_too_large');
  const text = await request.text().catch(() => '');
  if (text.length > BRAND_KIT_BODY_MAX) return error(413, 'brand_kit_too_large');
  const body = readJson(text) as { kit?: unknown } | null;
  const kit = parseBrandKit(body?.kit);
  return kit ? { kit } : error(400, 'brand_kit_invalid');
}

/** The brand kit routes, for the account `actorId`; null for a route that isn't one. */
export async function brandKitRoutes(
  request: Request,
  db: D1Database,
  actorId: string,
  parts: string[],
  now: () => number = Date.now,
): Promise<Response | null> {
  if (!isBrandKitPath(parts)) return null;
  const { method } = request;
  if (isTeamLogosPath(parts)) {
    if (method !== 'GET') return null;
    // The organisations' square logos ride the same request (organisations.md "The organisation's logo").
    const [logos, organisations] = await Promise.all([
      readTeamLogos(db, actorId),
      readOrganisationLogos(db, actorId),
    ]);
    return json({ logos, organisations });
  }
  const teamId = parts.length === 3 ? parts[1]! : null;
  let canEdit = true;
  if (teamId) {
    const me = await getTeamAuthority(db, teamId, actorId);
    if (!me) return error(404, 'not_found');
    canEdit = me.role === 'admin';
  }
  const owner = teamId ? brandKitOwner('team', teamId) : brandKitOwner('account', actorId);
  if (method === 'GET') return json({ kit: await readBrandKit(db, owner), canEdit });
  if (method !== 'PUT' && method !== 'DELETE') return null;
  if (!canEdit) return error(403, 'admin_only');
  if (method === 'DELETE') {
    await deleteBrandKitStatement(db, owner).run();
    return json({ kit: null, canEdit });
  }
  const body = await readKitBody(request);
  if (body instanceof Response) return body;
  await db.batch(saveBrandKitStatements(db, owner, body.kit, now()));
  return json({ kit: await readBrandKit(db, owner), canEdit });
}
