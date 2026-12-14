import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BRAND_KIT_BODY_MAX } from '@liveworkspace/settings/brand-kit';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import { brandKitRoutes, isBrandKitPath, readBrandKit } from './brand-kit.ts';
import type { Env } from './env.ts';
import { resetSettings, writeSettings } from './settings.ts';
import { deleteTeam } from './teams.ts';
import { addUser, testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const LOGO = `data:image/png;base64,${'A'.repeat(64)}`;
const KIT = {
  name: 'Northwind Studio',
  logos: { light: LOGO, dark: null },
  colours: [
    { name: 'Navy', hex: '#1E3A5F', role: 'primary' },
    { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
  ],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: true,
};

let db: D1Database;
let sql: ReturnType<typeof testD1>['sql'];

beforeEach(() => {
  ({ db, sql } = testD1());
  addUser(sql, { id: 'user_ada', email: 'ada@example.com', name: 'Ada' });
  addUser(sql, { id: 'user_bea', email: 'bea@example.com', name: 'Bea' });
  addUser(sql, { id: 'user_cy', email: 'cy@example.com', name: 'Cy' });
  sql
    .prepare(
      `INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES ('t1', 'North', 1, 1, 1)`,
    )
    .run();
  for (const [userId, role] of [
    ['user_ada', 'admin'],
    ['user_bea', 'member'],
  ] as const) {
    sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
         VALUES (?, 't1', ?, ?, ?, 'joined', 1, 1, 1)`,
      )
      .run(`m-${userId}`, userId, `${userId}@example.com`, role);
  }
});

afterEach(() => vi.restoreAllMocks());

const send = (
  actor: string,
  path: string,
  method = 'GET',
  body?: unknown,
  headers: Record<string, string> = {},
) =>
  brandKitRoutes(
    new Request(`${BASE}/api/account/${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
    db,
    actor,
    path.split('/'),
    () => 5_000,
  );

async function answer(actor: string, path: string, method = 'GET', body?: unknown) {
  const res = await send(actor, path, method, body);
  if (!res) throw new Error('no route');
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe('the routes', () => {
  it('knows its paths', () => {
    expect(isBrandKitPath(['brand-kit'])).toBe(true);
    expect(isBrandKitPath(['teams', 't1', 'brand-kit'])).toBe(true);
    expect(isBrandKitPath(['teams', '', 'brand-kit'])).toBe(false);
    expect(isBrandKitPath(['teams', 't1'])).toBe(false);
    expect(isBrandKitPath(['brand-kit', 'team-logos'])).toBe(true);
    expect(isBrandKitPath(['brand-kit', 'other'])).toBe(false);
    expect(isBrandKitPath(['settings'])).toBe(false);
  });

  it('answers nothing for another route or method', async () => {
    expect(await send('user_ada', 'settings')).toBeNull();
    expect(await send('user_ada', 'brand-kit', 'POST', { kit: KIT })).toBeNull();
  });

  it('keeps a person’s own kit, read back through the parser', async () => {
    expect((await answer('user_ada', 'brand-kit')).body).toEqual({ kit: null, canEdit: true });
    const saved = await answer('user_ada', 'brand-kit', 'PUT', { kit: KIT });
    expect(saved.status).toBe(200);
    expect(saved.body.kit).toMatchObject({
      name: 'Northwind Studio',
      logos: { light: LOGO, dark: null },
      colours: [
        { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
        { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
      ],
      fonts: { heading: 'space-grotesk', body: 'inter' },
    });
    // Three rows: the kit, and the light logo; no dark one.
    const scopes = sql
      .prepare(`SELECT scope FROM settings WHERE owner_id = 'user_ada' ORDER BY scope`)
      .all()
      .map((r) => (r as { scope: string }).scope);
    expect(scopes).toEqual(['brand-kit', 'brand-kit-logo-light']);
    // Bea's is her own.
    expect((await answer('user_bea', 'brand-kit')).body.kit).toBeNull();
  });

  it('drops a logo row when the logo goes, and the whole kit when it is emptied or deleted', async () => {
    await answer('user_ada', 'brand-kit', 'PUT', { kit: KIT });
    await answer('user_ada', 'brand-kit', 'PUT', {
      kit: { ...KIT, logos: { light: null, dark: LOGO } },
    });
    expect((await readBrandKit(db, 'user_ada'))?.logos).toEqual({ light: null, dark: LOGO });
    await answer('user_ada', 'brand-kit', 'PUT', { kit: {} });
    expect(await readBrandKit(db, 'user_ada')).toBeNull();
    await answer('user_ada', 'brand-kit', 'PUT', { kit: KIT });
    expect((await answer('user_ada', 'brand-kit', 'DELETE')).body).toEqual({
      kit: null,
      canEdit: true,
    });
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM settings`).get()).toEqual({ n: 0 });
  });

  it('refuses a body that is no kit, or too large', async () => {
    expect((await answer('user_ada', 'brand-kit', 'PUT', { kit: 'x' })).body).toEqual({
      error: 'brand_kit_invalid',
    });
    expect((await answer('user_ada', 'brand-kit', 'PUT', 'not json')).status).toBe(400);
    const big = await send(
      'user_ada',
      'brand-kit',
      'PUT',
      { kit: KIT },
      {
        'content-length': String(BRAND_KIT_BODY_MAX + 1),
      },
    );
    expect(big?.status).toBe(413);
    const long = await answer('user_ada', 'brand-kit', 'PUT', {
      kit: { ...KIT, name: 'x'.repeat(BRAND_KIT_BODY_MAX) },
    });
    expect(long).toEqual({ status: 413, body: { error: 'brand_kit_too_large' } });
  });

  it('lets every member read a team’s kit and only its admins change it', async () => {
    expect((await answer('user_bea', 'teams/t1/brand-kit')).body).toEqual({
      kit: null,
      canEdit: false,
    });
    expect((await answer('user_bea', 'teams/t1/brand-kit', 'PUT', { kit: KIT })).body).toEqual({
      error: 'admin_only',
    });
    expect((await answer('user_bea', 'teams/t1/brand-kit', 'DELETE')).status).toBe(403);
    const saved = await answer('user_ada', 'teams/t1/brand-kit', 'PUT', { kit: KIT });
    expect(saved.body).toMatchObject({ canEdit: true, kit: { startBranded: true } });
    expect((await answer('user_bea', 'teams/t1/brand-kit')).body.kit).toMatchObject({
      name: 'Northwind Studio',
    });
    // Kept under the team, never the admin.
    expect(await readBrandKit(db, 'team:t1')).not.toBeNull();
    expect(await readBrandKit(db, 'user_ada')).toBeNull();
  });

  it('answers 404 to anyone outside the team', async () => {
    expect((await answer('user_cy', 'teams/t1/brand-kit')).status).toBe(404);
    expect((await answer('user_cy', 'teams/t1/brand-kit', 'PUT', { kit: KIT })).status).toBe(404);
    expect((await answer('user_ada', 'teams/nope/brand-kit')).status).toBe(404);
  });
});

describe('team logos', () => {
  const DARK = `data:image/webp;base64,${'B'.repeat(32)}`;
  const addTeam = (id: string, deletedAt: number | null = null) => {
    sql
      .prepare(
        `INSERT INTO team (id, name, createdAt, updatedAt, rev, deletedAt) VALUES (?, ?, 1, 1, 1, ?)`,
      )
      .run(id, id, deletedAt);
    sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
         VALUES (?, ?, 'user_ada', 'ada@example.com', 'admin', 'joined', 1, 1, 1)`,
      )
      .run(`m-ada-${id}`, id);
  };

  it('answers every joined team with a logo in one read, and no other', async () => {
    expect((await answer('user_ada', 'brand-kit/team-logos')).body).toEqual({
      logos: {},
      organisations: {},
    });
    await answer('user_ada', 'teams/t1/brand-kit', 'PUT', { kit: KIT });
    addTeam('t2');
    await answer('user_ada', 'teams/t2/brand-kit', 'PUT', {
      kit: { ...KIT, logos: { light: LOGO, dark: DARK } },
    });
    // A team whose kit has no logo, a deleted team's, the person's own kit and a team they left are not in it.
    addTeam('t3');
    await answer('user_ada', 'teams/t3/brand-kit', 'PUT', { kit: { ...KIT, logos: {} } });
    addTeam('t4');
    await answer('user_ada', 'teams/t4/brand-kit', 'PUT', { kit: KIT });
    sql.prepare(`UPDATE team SET deletedAt = 9 WHERE id = 't4'`).run();
    await answer('user_ada', 'brand-kit', 'PUT', { kit: KIT });
    const read = await answer('user_ada', 'brand-kit/team-logos');
    expect(read).toEqual({
      status: 200,
      body: {
        logos: {
          t1: { light: LOGO, dark: null, own: null },
          t2: { light: LOGO, dark: DARK, own: null },
        },
        organisations: {},
      },
    });
    // Bea, a member of t1 only, sees its logo; Cy, in no team, none.
    expect((await answer('user_bea', 'brand-kit/team-logos')).body).toEqual({
      logos: { t1: { light: LOGO, dark: null, own: null } },
      organisations: {},
    });
    expect((await answer('user_cy', 'brand-kit/team-logos')).body).toEqual({
      logos: {},
      organisations: {},
    });
    sql.prepare(`UPDATE team_member SET status = 'declined' WHERE id = 'm-user_bea'`).run();
    expect((await answer('user_bea', 'brand-kit/team-logos')).body).toEqual({
      logos: {},
      organisations: {},
    });
  });

  it('skips a logo row with no kit row, and a stored logo that is no logo', async () => {
    addTeam('t2');
    sql
      .prepare(
        `INSERT INTO settings (owner_id, scope, prefs, updated_at) VALUES
           ('team:t1', 'brand-kit-logo-light', ?, 1),
           ('team:t2', 'brand-kit', '{}', 1), ('team:t2', 'brand-kit-logo-dark', ?, 1)`,
      )
      .run(JSON.stringify({ url: LOGO }), JSON.stringify({ url: 'https://example.com/x.png' }));
    expect((await answer('user_ada', 'brand-kit/team-logos')).body).toEqual({
      logos: {},
      organisations: {},
    });
  });

  it('answers only a read', async () => {
    expect(await send('user_ada', 'brand-kit/team-logos', 'PUT', { kit: KIT })).toBeNull();
  });
});

describe('where kits go', () => {
  it('survives Reset All Settings, which takes every other row', async () => {
    await answer('user_ada', 'brand-kit', 'PUT', { kit: KIT });
    await writeSettings(db, 'user_ada', 'livedocuments.app', {
      all: { theme: 'dark' },
      app: { a: 1 },
    });
    await resetSettings(db, 'user_ada');
    expect(await readBrandKit(db, 'user_ada')).toMatchObject({ name: 'Northwind Studio' });
    const left = sql
      .prepare(
        `SELECT scope FROM settings WHERE owner_id = 'user_ada' AND scope NOT LIKE 'brand-kit%'`,
      )
      .all();
    expect(left).toEqual([]);
  });

  it('goes with its team', async () => {
    await answer('user_ada', 'teams/t1/brand-kit', 'PUT', { kit: KIT });
    const result = await deleteTeam(db, { id: 'user_ada', email: 'ada@example.com' }, 't1');
    expect(result.ok).toBe(true);
    expect(await readBrandKit(db, 'team:t1')).toBeNull();
  });

  it('reads a stored kit with a broken part, and none with only a logo row', async () => {
    sql
      .prepare(
        `INSERT INTO settings (owner_id, scope, prefs, updated_at) VALUES ('user_cy', 'brand-kit', ?, 1)`,
      )
      .run(JSON.stringify({ name: 'Cy', colours: [{ hex: 'red' }], fonts: { body: 'Bad Font' } }));
    expect(await readBrandKit(db, 'user_cy')).toMatchObject({
      name: 'Cy',
      colours: [],
      fonts: { body: 'inter' },
    });
    // A logo row without a kit row is no kit.
    sql
      .prepare(`UPDATE settings SET scope = 'brand-kit-logo-dark' WHERE owner_id = 'user_cy'`)
      .run();
    expect(await readBrandKit(db, 'user_cy')).toBeNull();
  });
});

describe('on the doors', () => {
  const env = () => ({ BASE_URL: BASE, AUTH_DB: db, ENVIRONMENT: 'production' }) as unknown as Env;
  const auth = {
    api: {
      getSession: async () => ({
        user: { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true },
        session: {},
      }),
    },
  } as unknown as Auth;

  it('answers the session on liveworkspace.app', async () => {
    const put = await handleAccountApi(
      new Request(`${BASE}/api/account/brand-kit`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', origin: BASE },
        body: JSON.stringify({ kit: KIT }),
      }),
      env(),
      auth,
      () => {},
    );
    expect(put.status).toBe(200);
    const get = await handleAccountApi(
      new Request(`${BASE}/api/account/teams/t1/brand-kit`),
      env(),
      auth,
      () => {},
    );
    expect(await get.json()).toEqual({ kit: null, canEdit: true });
  });
});
