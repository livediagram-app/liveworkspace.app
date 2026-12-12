// Brand kits (liveworkspace/docs/specs/003-accounts/brand-kit.md): a person's and a team's logos, colours and faces,
// kept as three rows of the settings table under their own scopes (no table of their own, no migration), and the
// account API's routes on both doors: `brand-kit` (the person's own) and `teams/:id/brand-kit` (every member reads,
// its admins change it). Both doors have refused a guest, an API token and a cross-origin write before these run.
import {
  BRAND_KIT_BODY_MAX,
  BRAND_KIT_SCOPE,
  BRAND_LOGO_SCOPES,
  brandKitOwner,
  isEmptyBrandKit,
  parseBrandKit,
  type BrandKit,
} from '@liveworkspace/settings/brand-kit';
import { error, json } from './account-api/http.ts';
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

/** A team's kit goes in the batch that deletes the team (teams/manage.ts deleteTeamRows). */
export const deleteTeamBrandKitStatement = (db: D1Database, teamId: string): D1PreparedStatement =>
  deleteBrandKitStatement(db, brandKitOwner('team', teamId));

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

/** Whether `parts` is a brand kit route (`['brand-kit']`, `['teams', id, 'brand-kit']`). */
export const isBrandKitPath = (parts: string[]): boolean =>
  (parts.length === 1 && parts[0] === 'brand-kit') ||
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
