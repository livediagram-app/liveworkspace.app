import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { closeEmptyOrganisations, EMPTY_ORGANISATION_GRACE_MS } from './organisations/shared.ts';
import { addUser, testD1 } from './test-d1.ts';

// A team's and an organisation's square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo",
// organisations.md "The organisation's logo"), over the session's door, by role: an organisation's admin (Ada, who
// entered Engineering without joining it), a team's admin who is not the organisation's (Bea, Engineering's admin), a
// team's member (Cy, in Engineering), an organisation's member (Dee, in Support alone) and someone outside it (Eve).

const BASE = 'https://liveworkspace.app';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
  dee: { id: 'user_dee', name: 'Dee', email: 'dee@example.com' },
  eve: { id: 'user_eve', name: 'Eve', email: 'eve@example.com' },
} as const;
type Who = keyof typeof PEOPLE;

/** A PNG's first bytes, `width` by `height`, as a data URL: the header is all accounts reads. */
function png(width: number, height = width, pad = 40): string {
  const bytes = Buffer.alloc(24 + pad);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'ascii');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

const LOGO = png(256);
const OTHER = png(192);

let db: D1Database;
let sql: DatabaseSync;
let env: Env;
let signedIn: Who = 'ada';
const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
} as unknown as Auth;

async function as(
  who: Who,
  path: string,
  method = 'GET',
  body?: unknown,
  headers: Record<string, string> = {},
) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(method === 'GET' ? {} : { origin: BASE }),
        ...headers,
      },
      ...(body === undefined
        ? {}
        : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
    env,
    auth,
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, any> };
}

async function joinTeam(teamId: string, who: Who, role: 'admin' | 'member') {
  const invited = await as('ada', `/teams/${teamId}/members`, 'POST', {
    email: PEOPLE[who].email,
    role,
  });
  expect(invited.status).toBe(201);
  expect((await as(who, `/invitations/${invited.body.id}/accept`, 'POST')).status).toBe(200);
}

/** The audit events waiting in the outbox of a type, oldest first. */
const events = (type: string) =>
  (sql.prepare('SELECT body FROM index_events_outbox ORDER BY rowid').all() as { body: string }[])
    .map((row) => JSON.parse(row.body) as { type: string; detail: Record<string, string> })
    .filter((e) => e.type === type);

const logoRows = () =>
  sql
    .prepare(`SELECT owner_id, scope FROM settings WHERE scope LIKE '%logo' ORDER BY owner_id`)
    .all();

let org: string;
let engineering: string;
let support: string;

beforeEach(async () => {
  const d1 = testD1();
  db = d1.db;
  sql = d1.sql;
  for (const p of Object.values(PEOPLE)) addUser(sql, p);
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
  } as unknown as Env;
  const made = await as('ada', '/teams', 'POST', { name: 'Leadership', organisation: 'Northwind' });
  org = made.body.organisationId;
  engineering = (await as('ada', '/teams', 'POST', { name: 'Engineering', organisationId: org }))
    .body.id;
  support = (await as('ada', '/teams', 'POST', { name: 'Support', organisationId: org })).body.id;
  await joinTeam(engineering, 'bea', 'admin');
  await joinTeam(engineering, 'cy', 'member');
  await joinTeam(support, 'dee', 'member');
  const members = await as('ada', `/teams/${engineering}/members`);
  const mine = members.body.members.find((m: { userId: string }) => m.userId === PEOPLE.ada.id);
  expect((await as('ada', `/teams/${engineering}/members/${mine.id}`, 'DELETE')).status).toBe(200);
});

describe('a team’s logo', () => {
  it('is set by the team’s admin and shown on its page and in the logo read, never to outsiders', async () => {
    expect(await as('bea', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO })).toEqual({
      status: 200,
      body: { logo: LOGO },
    });
    expect((await as('cy', `/teams/${engineering}/members`)).body.team.logo).toBe(LOGO);
    const read = await as('cy', '/brand-kit/team-logos');
    expect(read.body.logos[engineering]).toEqual({ light: null, dark: null, own: LOGO });
    // Eve is in no team of it; Dee is in another team of the organisation: neither reads it.
    expect((await as('eve', '/brand-kit/team-logos')).body.logos).toEqual({});
    expect((await as('dee', '/brand-kit/team-logos')).body.logos[engineering]).toBeUndefined();
  });

  it('is replaced and removed by its organisation’s admin, who entered the team without joining it', async () => {
    await as('bea', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO });
    expect((await as('ada', `/teams/${engineering}/logo`, 'PUT', { logo: OTHER })).status).toBe(
      200,
    );
    expect((await as('ada', `/teams/${engineering}/members`)).body.team.logo).toBe(OTHER);
    expect(await as('ada', `/teams/${engineering}/logo`, 'DELETE')).toEqual({
      status: 200,
      body: { logo: null },
    });
    expect((await as('bea', `/teams/${engineering}/members`)).body.team.logo).toBeNull();
  });

  it('is refused to a team’s member and to anyone outside the team', async () => {
    expect(await as('cy', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO })).toEqual({
      status: 403,
      body: { error: 'admin_only' },
    });
    expect((await as('cy', `/teams/${engineering}/logo`, 'DELETE')).status).toBe(403);
    expect((await as('dee', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO })).status).toBe(404);
    expect((await as('eve', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO })).status).toBe(404);
    expect(logoRows()).toEqual([]);
  });

  it('writes each change to the team’s audit log, and nothing for removing none', async () => {
    await as('bea', `/teams/${engineering}/logo`, 'DELETE');
    expect(events('team_logo_changed')).toEqual([]);
    await as('bea', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO });
    await as('bea', `/teams/${engineering}/logo`, 'DELETE');
    expect(events('team_logo_changed').map((e) => e.detail)).toEqual([
      { teamId: engineering, removed: 'false' },
      { teamId: engineering, removed: 'true' },
    ]);
  });

  it('goes with the team when it is deleted', async () => {
    await as('bea', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO });
    expect((await as('bea', `/teams/${engineering}`, 'DELETE')).status).toBe(200);
    expect(logoRows()).toEqual([]);
  });

  it('wears its own logo beside its brand kit’s in the one read', async () => {
    const kitLogo = `data:image/png;base64,${'A'.repeat(64)}`;
    await as('bea', `/teams/${engineering}/brand-kit`, 'PUT', {
      kit: {
        name: '',
        logos: { light: kitLogo, dark: null },
        colours: [],
        fonts: { heading: 'inter', body: 'inter' },
        startBranded: false,
      },
    });
    await as('bea', `/teams/${engineering}/logo`, 'PUT', { logo: LOGO });
    expect((await as('bea', '/brand-kit/team-logos')).body.logos[engineering]).toEqual({
      light: kitLogo,
      dark: null,
      own: LOGO,
    });
  });
});

describe('what a logo may be', () => {
  const put = (logo: unknown, headers?: Record<string, string>) =>
    as('bea', `/teams/${engineering}/logo`, 'PUT', { logo }, headers);

  it('refuses anything but a square PNG or WebP of 64 to 256 pixels whose bytes are that type', async () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload="x()"/>').toString('base64')}`;
    const jpeg = `data:image/jpeg;base64,${Buffer.alloc(40, 0xff).toString('base64')}`;
    const lying = `data:image/webp;base64,${png(256).split(',')[1]}`;
    for (const logo of [
      svg,
      jpeg,
      lying,
      png(256, 200),
      png(32),
      png(512),
      'https://x.test/a.png',
      7,
    ]) {
      expect(await put(logo)).toEqual({ status: 400, body: { error: 'logo_invalid' } });
    }
    // A PUT's `null` is no logo, never a removal.
    expect((await put(null)).body).toEqual({ error: 'logo_invalid' });
    expect(logoRows()).toEqual([]);
  });

  it('refuses a logo over the cap, and a body over the cap before it is read', async () => {
    const long = `${png(256)}${'A'.repeat(15_000)}`;
    expect(await put(long)).toEqual({ status: 413, body: { error: 'logo_too_large' } });
    expect((await as('bea', `/teams/${engineering}/logo`, 'PUT', 'x'.repeat(30_000))).body).toEqual(
      { error: 'logo_too_large' },
    );
    expect((await put(LOGO, { 'content-length': '999999' })).status).toBe(413);
  });
});

describe('an organisation’s logo', () => {
  it('is set by its admins and shown on its page and in the logo read of everyone in it', async () => {
    expect(await as('ada', `/organisations/${org}/logo`, 'PUT', { logo: LOGO })).toEqual({
      status: 200,
      body: { logo: LOGO },
    });
    expect((await as('dee', `/organisations/${org}`)).body.organisation.logo).toBe(LOGO);
    for (const who of ['ada', 'bea', 'cy', 'dee'] as const) {
      expect((await as(who, '/brand-kit/team-logos')).body.organisations).toEqual({ [org]: LOGO });
    }
    expect((await as('eve', '/brand-kit/team-logos')).body.organisations).toEqual({});
  });

  it('is refused to a team’s admin who is not the organisation’s, its members and outsiders', async () => {
    for (const who of ['bea', 'cy', 'dee'] as const) {
      expect(await as(who, `/organisations/${org}/logo`, 'PUT', { logo: LOGO })).toEqual({
        status: 403,
        body: { error: 'admin_only' },
      });
      expect((await as(who, `/organisations/${org}/logo`, 'DELETE')).status).toBe(403);
    }
    expect((await as('eve', `/organisations/${org}/logo`, 'PUT', { logo: LOGO })).status).toBe(404);
    expect(logoRows()).toEqual([]);
  });

  it('checks what it is as a team’s is', async () => {
    expect(
      (await as('ada', `/organisations/${org}/logo`, 'PUT', { logo: png(100, 90) })).body,
    ).toEqual({
      error: 'logo_invalid',
    });
  });

  it('writes each change to the organisation’s audit log', async () => {
    await as('ada', `/organisations/${org}/logo`, 'DELETE');
    await as('ada', `/organisations/${org}/logo`, 'PUT', { logo: LOGO });
    await as('ada', `/organisations/${org}/logo`, 'DELETE');
    expect(
      events('organisation_changed')
        .filter((e) => e.detail.change === 'logo_changed')
        .map((e) => e.detail.removed),
    ).toEqual(['false', 'true']);
    expect((await as('ada', `/organisations/${org}`)).body.organisation.logo).toBeNull();
  });

  it('goes when the organisation is deleted, or closes another way and the sweep runs', async () => {
    await as('ada', `/organisations/${org}/logo`, 'PUT', { logo: LOGO });
    // A second organisation of Ada's, emptied and closed by the sweep, its logo with it.
    const other = (await as('ada', '/teams', 'POST', { name: 'Labs', organisation: 'Labs Co' }))
      .body;
    await as('ada', `/organisations/${other.organisationId}/logo`, 'PUT', { logo: OTHER });
    sql.prepare('UPDATE team SET deletedAt = 1 WHERE id = ?').run(other.id);
    const now = Date.now() + EMPTY_ORGANISATION_GRACE_MS + 60_000;
    expect(await closeEmptyOrganisations(db, now)).toBe(1);
    expect(logoRows()).toEqual([{ owner_id: `organisation:${org}`, scope: 'organisation-logo' }]);
    // Northwind left with no team, then deleted by its admin.
    sql.prepare('UPDATE team SET deletedAt = 1 WHERE organisationId = ?').run(org);
    expect((await as('ada', `/organisations/${org}`, 'DELETE')).status).toBe(200);
    expect(logoRows()).toEqual([]);
  });
});
