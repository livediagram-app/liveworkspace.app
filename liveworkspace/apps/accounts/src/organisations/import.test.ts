import { beforeEach, describe, expect, it } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';
import {
  type ImportContext,
  type ImportRowInput,
  MAX_IMPORT_ROWS,
  planImport,
  readImportOptions,
  readImportRows,
  roleOf,
} from './import.ts';
import { IMPORT_EMAIL_GROUP } from './routes.ts';

// Import From CSV (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV"), over the
// session's door, by role: the organisation's admin (Ada), its member (Dee, in Support), a team's admin who doesn't run
// the organisation (Bea, Engineering's admin), and someone outside it (Eve). Only Ada may import.

const BASE = 'https://liveworkspace.app';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada', email: 'ada@northwind.com' },
  bea: { id: 'user_bea', name: 'Bea', email: 'bea@northwind.com' },
  dee: { id: 'user_dee', name: 'Dee', email: 'dee@northwind.com' },
  eve: { id: 'user_eve', name: 'Eve', email: 'eve@example.com' },
  olivia: { id: 'user_olivia', name: 'Olivia', email: 'olivia@northwind.com' },
} as const;
type Who = keyof typeof PEOPLE;

let db: D1Database;
let sql: ReturnType<typeof testD1>['sql'];
let env: Env;
let mail: string[];
let signedIn: Who = 'ada';
const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
} as unknown as Auth;

async function as(who: Who, path: string, method = 'GET', body?: unknown) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(method === 'GET' ? {} : { origin: BASE }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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

let org: string;
let engineering: string;
let support: string;

const row = (
  n: number,
  email: string,
  team: string,
  role = 'Member',
  first = 'P',
  last = `${n}`,
) => ({
  row: n,
  firstName: first,
  lastName: last,
  email,
  team,
  role,
});

const importAs = (who: Who, body: Record<string, unknown>) =>
  as(who, `/organisations/${org}/import`, 'POST', body);

const memberRows = () =>
  sql.prepare('SELECT COUNT(*) AS n FROM team_member').get() as { n: number };

beforeEach(async () => {
  const d1 = testD1();
  db = d1.db;
  sql = d1.sql;
  for (const p of Object.values(PEOPLE)) addUser(d1.sql, p);
  mail = [];
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    EMAIL: {
      send: async (m: { to: string }) => {
        mail.push(m.to);
        return { messageId: 'm' };
      },
    } as unknown as SendEmail,
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
  } as unknown as Env;
  const made = await as('ada', '/teams', 'POST', { name: 'Leadership', organisation: 'Northwind' });
  org = made.body.organisationId;
  engineering = (await as('ada', '/teams', 'POST', { name: 'Engineering', organisationId: org }))
    .body.id;
  support = (await as('ada', '/teams', 'POST', { name: 'Support', organisationId: org })).body.id;
  await joinTeam(engineering, 'bea', 'admin');
  await joinTeam(support, 'dee', 'member');
  mail = [];
});

describe('who may import', () => {
  it("lets the organisation's admins alone import, refusing its members, a team's admin and outsiders", async () => {
    const body = { rows: [row(2, 'new@northwind.com', 'Support')], check: true };
    expect((await importAs('dee', body)).status).toBe(403);
    expect((await importAs('bea', body)).status).toBe(403);
    expect((await importAs('eve', body)).status).toBe(404);
    const before = memberRows().n;
    expect((await importAs('dee', { ...body, check: false })).status).toBe(403);
    expect(memberRows().n).toBe(before);
    expect((await importAs('ada', body)).status).toBe(200);
  });

  it('refuses more than 1,000 rows, and rows it cannot read', async () => {
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) =>
      row(i + 2, `p${i}@northwind.com`, 'Support'),
    );
    const big = await importAs('ada', { rows: many, check: true });
    expect(big.status).toBe(413);
    expect(big.body.error).toBe('too_many_rows');
    expect((await importAs('ada', { rows: 'nope', check: true })).body.error).toBe('rows_invalid');
    expect((await importAs('ada', { rows: [7], check: true })).body.error).toBe('rows_invalid');
    expect((await importAs('ada', { rows: [], check: true })).body.error).toBe('rows_invalid');
  });
});

describe('the check', () => {
  it('reports every row with its outcome and reason, and writes nothing', async () => {
    const before = memberRows().n;
    const res = await importAs('ada', {
      check: true,
      rows: [
        row(2, 'olivia@northwind.com', 'support', 'admin'),
        row(3, 'not-an-address', 'Support'),
        row(4, 'kwame@northwind.com', ''),
        row(5, 'sofia@northwind.com', 'Support', 'Owner'),
        row(6, 'hannah@northwind.com', 'Partnerships'),
        row(7, 'OLIVIA@northwind.com', ' Support '),
        row(8, 'bea@northwind.com', 'Engineering'),
        row(9, 'arjun@northwind.com', 'Engineering', ''),
      ],
    });
    expect(res.status).toBe(200);
    const outcomes = res.body.rows.map((r: any) => [r.row, r.outcome, r.reason ?? null]);
    expect(outcomes).toEqual([
      [2, 'add', null],
      [3, 'skip', 'email_invalid'],
      [4, 'skip', 'team_missing'],
      [5, 'skip', 'role_invalid'],
      [6, 'skip', 'team_not_found'],
      [7, 'skip', 'duplicate'],
      [8, 'skip', 'already_in_team'],
      [9, 'add', null],
    ]);
    expect(res.body.rows[0]).toMatchObject({ teamName: 'Support', roleValue: 'admin' });
    expect(res.body.rows[5].duplicateOf).toBe(2);
    expect(res.body.rows[7].roleValue).toBe('member');
    expect(res.body.counts).toEqual({ add: 2, teamsCreated: 0, skipped: 6 });
    expect(res.body.newTeams).toEqual([]);
    expect(memberRows().n).toBe(before);
  });

  it('counts someone joined under another address as already in the team', async () => {
    // Olivia was invited at an old address and joined with her account's own.
    sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
         VALUES ('m_olivia', ?, 'user_olivia', 'olivia@old.example', 'member', 'joined', 1, 1, 1)`,
      )
      .run(support);
    const res = await importAs('ada', {
      check: true,
      rows: [row(2, 'olivia@northwind.com', 'Support')],
    });
    expect(res.body.rows[0].reason).toBe('already_in_team');
  });

  it("skips an address off the organisation's domains, naming its domain", async () => {
    expect(
      (await as('ada', `/organisations/${org}/domains`, 'PUT', { domains: ['northwind.com'] }))
        .status,
    ).toBe(200);
    const res = await importAs('ada', {
      check: true,
      rows: [row(2, 'leo@gmail.com', 'Support'), row(3, 'leo@northwind.com', 'Support')],
    });
    expect(res.body.rows[0]).toMatchObject({
      outcome: 'skip',
      reason: 'email_domain_restricted',
      domain: 'gmail.com',
    });
    expect(res.body.rows[1].outcome).toBe('add');
  });

  it('skips a team name two teams share', async () => {
    await as('ada', '/teams', 'POST', { name: 'support', organisationId: org });
    const res = await importAs('ada', {
      check: true,
      rows: [row(2, 'x@northwind.com', 'Support')],
    });
    expect(res.body.rows[0].reason).toBe('team_ambiguous');
  });

  it('plans a missing team with Create Missing Teams, or for the one team named in createTeams', async () => {
    const rows = [
      row(2, 'hannah@northwind.com', 'Partnerships', 'Admin'),
      row(3, 'lucas@northwind.com', 'partnerships'),
      row(4, 'tariq@northwind.com', 'Field'),
    ];
    const all = await importAs('ada', { check: true, createMissingTeams: true, rows });
    expect(all.body.newTeams).toEqual(['Partnerships', 'Field']);
    expect(all.body.counts).toEqual({ add: 3, teamsCreated: 2, skipped: 0 });
    expect(all.body.rows.map((r: any) => r.newTeam)).toEqual([true, true, true]);
    const one = await importAs('ada', { check: true, createTeams: ['PARTNERSHIPS'], rows });
    expect(one.body.newTeams).toEqual(['Partnerships']);
    expect(one.body.rows.map((r: any) => r.reason ?? null)).toEqual([null, null, 'team_not_found']);
  });
});

describe('importing', () => {
  it('adds each person as an invited member, sends no email and no reminder with emails off, and logs it', async () => {
    const res = await importAs('ada', {
      fileName: 'new-starters.csv',
      rows: [
        row(2, 'olivia@northwind.com', 'Support', 'Admin', 'Olivia', 'Bennett'),
        row(3, 'kwame@northwind.com', 'Engineering'),
        row(4, 'bad', 'Support'),
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.counts).toEqual({ add: 2, teamsCreated: 0, skipped: 1 });
    expect(res.body.teams).toEqual([
      { name: 'Support', added: 1, created: false, admins: ['Olivia Bennett'] },
      { name: 'Engineering', added: 1, created: false, admins: [] },
    ]);
    expect(res.body).toMatchObject({ failedTeams: [], emailsSent: false, emailsFailed: 0 });
    expect(res.body.invitations).toBeUndefined();
    expect(mail).toEqual([]);
    const invited = sql
      .prepare(
        `SELECT role, status, invitedBy, reminder1SentAt AS r1, reminder3SentAt AS r3 FROM team_member
         WHERE email = 'olivia@northwind.com'`,
      )
      .get() as Record<string, unknown>;
    expect(invited).toEqual({
      role: 'admin',
      status: 'invited',
      invitedBy: 'user_ada',
      r1: 0,
      r3: 0,
    });
    // Olivia sees it when she signs in, and joins.
    const mine = await as('olivia', '/teams');
    const invitation = mine.body.invitations.find((i: any) => i.teamId === support);
    expect(invitation).toBeTruthy();
    expect((await as('olivia', `/invitations/${invitation.id}/accept`, 'POST')).status).toBe(200);
    // The import is in the organisation's audit log.
    const events = (
      sql.prepare('SELECT body FROM index_events_outbox').all() as { body: string }[]
    ).map((e) => JSON.parse(e.body));
    const imported = events.find((e) => e.detail?.change === 'people_imported');
    expect(imported.detail).toMatchObject({
      teamId: org,
      added: '2',
      teams: '2',
      skipped: '1',
      emails: 'false',
      file: 'new-starters.csv',
      created: null,
    });
  });

  it('emails each person, a few at a time, with Send Email Invitations on', async () => {
    const rows = Array.from({ length: IMPORT_EMAIL_GROUP + 3 }, (_, i) =>
      row(i + 2, `p${i}@northwind.com`, 'Support'),
    );
    const res = await importAs('ada', { sendEmails: true, rows });
    expect(res.body).toMatchObject({ emailsSent: true, emailsFailed: 0 });
    expect(mail).toHaveLength(rows.length);
    const stamp = sql
      .prepare(`SELECT reminder1SentAt AS r1 FROM team_member WHERE email = 'p0@northwind.com'`)
      .get() as { r1: unknown };
    expect(stamp.r1).toBeNull();
  });

  it('counts the emails that fail, the invitations standing', async () => {
    let n = 0;
    env.EMAIL = {
      send: async () => {
        if (++n === 1) throw new Error('quota');
        return { messageId: 'm' };
      },
    } as unknown as SendEmail;
    const res = await importAs('ada', {
      sendEmails: true,
      rows: [row(2, 'a@northwind.com', 'Support'), row(3, 'b@northwind.com', 'Support')],
    });
    expect(res.body).toMatchObject({ emailsFailed: 1, counts: { add: 2 } });
  });

  it('makes a missing team with its people in it, logged as made', async () => {
    const res = await importAs('ada', {
      createMissingTeams: true,
      rows: [
        row(2, 'hannah@northwind.com', 'Partnerships', 'Admin', 'Hannah', 'Lee'),
        row(3, 'lucas@northwind.com', 'Partnerships'),
      ],
    });
    expect(res.body.teams).toEqual([
      { name: 'Partnerships', added: 2, created: true, admins: ['Hannah Lee'] },
    ]);
    expect(res.body.newTeams).toEqual(['Partnerships']);
    const team = sql
      .prepare(`SELECT id FROM team WHERE name = 'Partnerships' AND organisationId = ?`)
      .get(org) as { id: string };
    const members = sql
      .prepare(`SELECT COUNT(*) AS n FROM team_member WHERE teamId = ? AND status = 'invited'`)
      .get(team.id) as { n: number };
    expect(members.n).toBe(2);
    const page = await as('ada', `/organisations/${org}`);
    expect(page.body.teams.map((t: any) => t.name)).toContain('Partnerships');
  });

  it('re-checks on import: someone invited since the check is skipped then', async () => {
    const rows = [row(2, 'olivia@northwind.com', 'Support')];
    expect((await importAs('ada', { check: true, rows })).body.counts.add).toBe(1);
    await as('ada', `/teams/${support}/members`, 'POST', { email: 'olivia@northwind.com' });
    const res = await importAs('ada', { rows });
    expect(res.body.rows[0].reason).toBe('already_in_team');
    expect(res.body.counts.add).toBe(0);
  });

  it('replaces an earlier declined invitation, as Invite People does', async () => {
    const sent = await as('ada', `/teams/${support}/members`, 'POST', {
      email: 'olivia@northwind.com',
    });
    expect((await as('olivia', `/invitations/${sent.body.id}/decline`, 'POST')).status).toBe(200);
    const res = await importAs('ada', { rows: [row(2, 'olivia@northwind.com', 'Support')] });
    expect(res.body.counts.add).toBe(1);
    const statuses = (
      sql
        .prepare(
          `SELECT status FROM team_member WHERE email = 'olivia@northwind.com' ORDER BY createdAt`,
        )
        .all() as { status: string }[]
    ).map((r) => r.status);
    expect(statuses).toEqual(['removed', 'invited']);
  });

  it('never leaves half a team: a team whose batch fails writes nothing, and the others still go', async () => {
    const real = db.batch.bind(db);
    let batches = 0;
    db.batch = (async (statements: D1PreparedStatement[]) => {
      // The first is the check's read; the second, the first team's write.
      if (++batches === 2) throw new Error('D1 is down');
      return real(statements);
    }) as typeof db.batch;
    const res = await importAs('ada', {
      createMissingTeams: true,
      rows: [
        row(2, 'hannah@northwind.com', 'Partnerships'),
        row(3, 'lucas@northwind.com', 'Partnerships'),
        row(4, 'kwame@northwind.com', 'Engineering'),
      ],
    });
    db.batch = real;
    expect(res.body.failedTeams).toEqual(['Partnerships']);
    expect(res.body.rows.map((r: any) => r.reason ?? null)).toEqual([
      'team_failed',
      'team_failed',
      null,
    ]);
    expect(res.body.counts).toEqual({ add: 1, teamsCreated: 0, skipped: 2 });
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM team WHERE name = 'Partnerships'`).get()).toEqual(
      {
        n: 0,
      },
    );
    expect(
      sql
        .prepare(
          `SELECT COUNT(*) AS n FROM team_member WHERE email IN ('hannah@northwind.com', 'lucas@northwind.com')`,
        )
        .get(),
    ).toEqual({ n: 0 });
  });

  it('rolls a team back when the organisation fills up between the check and the write', async () => {
    // Every other team is made while this import runs: its batch refuses the 201st team, and none of it stays.
    const real = db.batch.bind(db);
    let batches = 0;
    db.batch = (async (statements: D1PreparedStatement[]) => {
      if (++batches === 2) {
        sql
          .prepare(
            `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 197)
             INSERT INTO team (id, name, organisationId, createdAt, updatedAt, rev)
             SELECT 'filler' || i, 'Filler ' || i, ?, 1, 1, 1 FROM n`,
          )
          .run(org);
      }
      return real(statements);
    }) as typeof db.batch;
    const res = await importAs('ada', {
      createMissingTeams: true,
      rows: [row(2, 'hannah@northwind.com', 'Partnerships')],
    });
    db.batch = real;
    expect(res.body.failedTeams).toEqual(['Partnerships']);
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM team WHERE name = 'Partnerships'`).get()).toEqual(
      {
        n: 0,
      },
    );
  });
});

describe('planImport', () => {
  const context = (over: Partial<ImportContext> = {}): ImportContext => ({
    teams: [{ id: 't1', name: 'Design', open: 0 }],
    existing: new Set(),
    domains: [],
    ...over,
  });
  const input = (n: number, team = 'Design'): ImportRowInput => ({
    row: n,
    firstName: '',
    lastName: '',
    email: `p${n}@example.com`,
    team,
    role: '',
  });
  const off = { createMissingTeams: false, createTeams: [] };

  it('skips the rows past a full team', () => {
    const plan = planImport(
      [input(2), input(3)],
      context({ teams: [{ id: 't1', name: 'Design', open: 199 }] }),
      off,
    );
    expect(plan.rows.map((r) => r.reason ?? null)).toEqual([null, 'team_full']);
  });

  it("skips new teams past the organisation's 200", () => {
    const teams = Array.from({ length: 199 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, open: 0 }));
    const plan = planImport(
      [input(2, 'New A'), input(3, 'New B'), input(4, 'new a')],
      context({ teams }),
      {
        createMissingTeams: true,
        createTeams: [],
      },
    );
    expect(plan.rows.map((r) => r.reason ?? null)).toEqual([null, 'organisation_team_limit', null]);
    expect(plan.newTeams).toEqual(['New A']);
  });

  it('reads roles in any case, empty as Member', () => {
    expect([roleOf(''), roleOf(' MEMBER '), roleOf('Admin'), roleOf('owner')]).toEqual([
      'member',
      'member',
      'admin',
      null,
    ]);
  });

  it('reads the body loosely: options off unless true, fields cut, row numbers kept or counted', () => {
    expect(
      readImportOptions({ createMissingTeams: 'yes', sendEmails: 1, createTeams: ['A', 3] }),
    ).toEqual({
      createMissingTeams: false,
      createTeams: ['A'],
      sendEmails: false,
      check: false,
      fileName: null,
    });
    const read = readImportRows([{ row: 'x', email: 'a'.repeat(400), team: 5 }, { row: 9 }]);
    expect(read.ok && read.value.map((r) => [r.row, r.email.length, r.team])).toEqual([
      [2, 320, ''],
      [9, 0, ''],
    ]);
  });
});
