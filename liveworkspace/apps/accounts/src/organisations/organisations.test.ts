import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';
import {
  answerInvitation,
  INVITATION_TTL_MS,
  leaveAllTeams,
  listMyTeams,
  teamsClaim,
} from '../teams.ts';
import { organisationBilling } from './reads.ts';
import { mergeOrganisations } from './writes.ts';

// Organisations (liveworkspace/docs/specs/003-accounts/organisations.md), over the session's door, by role: an
// organisation's admin (Ada, in Leadership, not in Engineering), an organisation's member (Dee, in Support alone), a
// team's admin who is not the organisation's (Bea, Engineering's admin), a team's member (Cy, in Engineering), and
// someone outside it (Eve). Each is allowed what the spec's table gives them and refused the rest.

const BASE = 'https://liveworkspace.app';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
  dee: { id: 'user_dee', name: 'Dee', email: 'dee@example.com' },
  eve: { id: 'user_eve', name: 'Eve', email: 'eve@example.com' },
} as const;
type Who = keyof typeof PEOPLE;

let db: D1Database;
let sql: ReturnType<typeof testD1>['sql'];
let env: Env;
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

async function joinTeam(teamId: string, who: Who, role: 'admin' | 'member', by: Who = 'ada') {
  const invited = await as(by, `/teams/${teamId}/members`, 'POST', {
    email: PEOPLE[who].email,
    role,
  });
  expect(invited.status).toBe(201);
  expect((await as(who, `/invitations/${invited.body.id}/accept`, 'POST')).status).toBe(200);
}

let org: string;
let leadership: string;
let engineering: string;
let support: string;

beforeEach(async () => {
  const d1 = testD1();
  db = d1.db;
  sql = d1.sql;
  for (const p of Object.values(PEOPLE)) addUser(d1.sql, p);
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
  } as unknown as Env;
  const made = await as('ada', '/teams', 'POST', { name: 'Leadership', organisation: 'Northwind' });
  expect(made.status).toBe(201);
  leadership = made.body.id;
  org = made.body.organisationId;
  engineering = (await as('ada', '/teams', 'POST', { name: 'Engineering', organisationId: org }))
    .body.id;
  support = (await as('ada', '/teams', 'POST', { name: 'Support', organisationId: org })).body.id;
  await joinTeam(engineering, 'bea', 'admin');
  await joinTeam(engineering, 'cy', 'member');
  await joinTeam(support, 'dee', 'member');
  // Ada runs the organisation but leaves Engineering, so she enters it from now on.
  const members = await as('ada', `/teams/${engineering}/members`);
  const mine = members.body.members.find((m: { userId: string }) => m.userId === PEOPLE.ada.id);
  expect((await as('ada', `/teams/${engineering}/members/${mine.id}`, 'DELETE')).status).toBe(200);
});

describe('making teams in organisations', () => {
  it('makes a new organisation with a team made outside one, its maker its admin', async () => {
    const made = await as('eve', '/teams', 'POST', { name: 'Client Work' });
    expect(made.body).toMatchObject({ organisation: 'Client Work', role: 'admin' });
    const page = await as('eve', `/organisations/${made.body.organisationId}`);
    expect(page.body.organisation).toMatchObject({ name: 'Client Work', myRole: 'admin' });
  });

  it("lets only an organisation's admins make a team in it", async () => {
    expect((await as('dee', '/teams', 'POST', { name: 'X', organisationId: org })).body).toEqual({
      error: 'admin_only',
    });
    expect((await as('bea', '/teams', 'POST', { name: 'X', organisationId: org })).status).toBe(
      403,
    );
    expect((await as('eve', '/teams', 'POST', { name: 'X', organisationId: org })).status).toBe(
      404,
    );
  });
});

describe('reading an organisation', () => {
  it('shows its admins everything, its members the directory, and nothing to anyone else', async () => {
    const admin = await as('ada', `/organisations/${org}`);
    expect(admin.status).toBe(200);
    expect(admin.body.organisation).toMatchObject({
      name: 'Northwind',
      myRole: 'admin',
      people: 4,
    });
    expect(admin.body.teams.map((t: { name: string }) => t.name)).toEqual([
      'Engineering',
      'Leadership',
      'Support',
    ]);
    const eng = admin.body.teams.find((t: { id: string }) => t.id === engineering);
    expect(eng).toMatchObject({ memberCount: 2, admins: ['Bea'], myRole: null });
    expect(admin.body.people.map((p: { userId: string }) => p.userId).sort()).toEqual(
      ['user_ada', 'user_bea', 'user_cy', 'user_dee'].sort(),
    );
    const dee = await as('dee', `/organisations/${org}`);
    expect(dee.body.organisation.myRole).toBe('member');
    expect(dee.body.teams).toHaveLength(3);
    expect(dee.body.people).toEqual([]);
    expect((await as('eve', `/organisations/${org}`)).status).toBe(404);
  });

  it("lists the organisations in /teams, and a team's organisation with each team", async () => {
    const mine = await as('dee', '/teams');
    expect(mine.body.organisations).toEqual([{ id: org, name: 'Northwind', role: 'member' }]);
    expect(mine.body.teams[0]).toMatchObject({
      id: support,
      organisationId: org,
      organisation: 'Northwind',
      role: 'member',
    });
    // Each team carries the person's role in it, so Add a Team offers only the teams they run.
    const beas = await as('bea', '/teams');
    expect(beas.body.teams).toEqual([expect.objectContaining({ id: engineering, role: 'admin' })]);
  });
});

describe('entering a team you are not in', () => {
  it("lets the organisation's admin run the team without joining it, and keeps it out of their teams", async () => {
    const page = await as('ada', `/teams/${engineering}/members`);
    expect(page.status).toBe(200);
    expect(page.body.team).toMatchObject({
      myRole: 'admin',
      myMemberId: null,
      via: 'organisation',
    });
    expect((await as('ada', `/teams/${engineering}`, 'PATCH', { name: 'Platform' })).status).toBe(
      200,
    );
    expect(
      (await as('ada', `/teams/${engineering}/members`, 'POST', { email: 'new@example.com' }))
        .status,
    ).toBe(201);
    // Not in her teams (the sidebar), nor in a token she is minted; in the index's "now" answer, as an admin.
    expect((await listMyTeams(db, PEOPLE.ada.id)).map((t) => t.id)).not.toContain(engineering);
    expect((await teamsClaim(db, PEOPLE.ada.id)).map((t) => t.id)).not.toContain(engineering);
    expect(await teamsClaim(db, PEOPLE.ada.id, { entered: true })).toContainEqual({
      id: engineering,
      name: 'Platform',
      role: 'admin',
      via: 'organisation',
    });
  });

  it("refuses the organisation's members, the team's members and outsiders what its admins may do", async () => {
    expect((await as('dee', `/teams/${engineering}/members`)).status).toBe(404);
    expect((await as('dee', `/teams/${engineering}`, 'PATCH', { name: 'X' })).status).toBe(404);
    expect((await as('cy', `/teams/${engineering}`, 'PATCH', { name: 'X' })).status).toBe(403);
    expect((await as('eve', `/teams/${engineering}`, 'DELETE')).status).toBe(404);
    expect((await teamsClaim(db, PEOPLE.dee.id, { entered: true })).map((t) => t.id)).toEqual([
      support,
    ]);
  });

  it('stops the moment they stop being its admin', async () => {
    await as('ada', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.dee.id });
    expect((await as('dee', `/teams/${engineering}/members`)).status).toBe(200);
    expect(
      (await as('ada', `/organisations/${org}/admins/${PEOPLE.dee.id}`, 'DELETE')).status,
    ).toBe(200);
    expect((await as('dee', `/teams/${engineering}/members`)).status).toBe(404);
  });

  it('joins the team from the banner, as a member it runs as an admin', async () => {
    expect(
      (await as('ada', `/organisations/${org}/teams/${engineering}/join`, 'POST')).status,
    ).toBe(200);
    expect((await listMyTeams(db, PEOPLE.ada.id)).map((t) => t.id)).toContain(engineering);
    expect((await teamsClaim(db, PEOPLE.ada.id)).find((t) => t.id === engineering)?.role).toBe(
      'admin',
    );
    expect(
      (await as('bea', `/organisations/${org}/teams/${engineering}/join`, 'POST')).status,
    ).toBe(403);
  });

  it("lets the organisation's admin delete a team in it, through the team's own delete", async () => {
    expect((await as('ada', `/teams/${engineering}`, 'DELETE')).status).toBe(200);
    expect((await as('bea', `/teams/${engineering}/members`)).status).toBe(404);
  });
});

describe('admins', () => {
  it('makes and removes admins, and never removes the last', async () => {
    expect(
      (await as('bea', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.cy.id })).status,
    ).toBe(403);
    expect(
      (await as('cy', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.cy.id })).status,
    ).toBe(403);
    expect(
      (await as('eve', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.eve.id })).status,
    ).toBe(404);
    // Someone outside the organisation can't be made its admin.
    expect(
      (await as('ada', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.eve.id })).body,
    ).toEqual({
      error: 'not_member',
    });
    expect(
      (await as('ada', `/organisations/${org}/admins/${PEOPLE.ada.id}`, 'DELETE')).body,
    ).toEqual({
      error: 'last_admin',
    });
    expect(
      (await as('ada', `/organisations/${org}/admins`, 'POST', { userId: PEOPLE.bea.id })).status,
    ).toBe(200);
    expect(
      (await as('bea', `/organisations/${org}/admins/${PEOPLE.ada.id}`, 'DELETE')).status,
    ).toBe(200);
    expect(
      (await as('bea', `/organisations/${org}/admins/${PEOPLE.bea.id}`, 'DELETE')).status,
    ).toBe(409);
  });

  it('renames the organisation for its admins alone', async () => {
    expect((await as('dee', `/organisations/${org}`, 'PATCH', { name: 'X' })).status).toBe(403);
    expect(
      (await as('ada', `/organisations/${org}`, 'PATCH', { name: 'Northwind Ltd' })).body,
    ).toEqual({
      id: org,
      name: 'Northwind Ltd',
    });
    expect((await listMyTeams(db, PEOPLE.cy.id))[0]?.organisation).toBe('Northwind Ltd');
  });

  it('hands the organisation on when its only admin closes their account', async () => {
    await leaveAllTeams(db, PEOPLE.ada.id);
    const page = await as('bea', `/organisations/${org}`);
    expect(page.body.organisation.myRole).toBe('admin');
  });
});

describe('asking to join a team', () => {
  it("waits for the team's admins or the organisation's, never its members", async () => {
    const asked = await as('dee', `/organisations/${org}/requests`, 'POST', {
      kind: 'join_team',
      teamId: engineering,
    });
    expect(asked.status).toBe(201);
    expect(
      (
        await as('dee', `/organisations/${org}/requests`, 'POST', {
          kind: 'join_team',
          teamId: engineering,
        })
      ).body,
    ).toEqual({ error: 'already_requested' });
    expect(
      (
        await as('eve', `/organisations/${org}/requests`, 'POST', {
          kind: 'join_team',
          teamId: engineering,
        })
      ).status,
    ).toBe(404);
    // Bea runs Engineering, so she sees it; Cy, its member, does not and may not answer it.
    expect((await as('bea', `/organisations/${org}`)).body.requests).toHaveLength(1);
    expect((await as('cy', `/organisations/${org}`)).body.requests).toHaveLength(0);
    expect(
      (await as('cy', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).status,
    ).toBe(403);
    expect(
      (await as('bea', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).body,
    ).toEqual({
      id: asked.body.id,
      status: 'accepted',
    });
    expect((await listMyTeams(db, PEOPLE.dee.id)).map((t) => t.id)).toContain(engineering);
    expect(
      (await as('ada', `/organisations/${org}/requests/${asked.body.id}/refuse`, 'POST')).status,
    ).toBe(404);
  });

  it('joins as a member, never taking up an invitation past its 28 days, role and all', async () => {
    const invited = await as('bea', `/teams/${engineering}/members`, 'POST', {
      email: PEOPLE.dee.email,
      role: 'admin',
    });
    expect(invited.status).toBe(201);
    // Its 28 days ran out before the hourly sweep marked it.
    sql
      .prepare('UPDATE team_member SET clockStartedAt = ? WHERE id = ?')
      .run(Date.now() - INVITATION_TTL_MS - 60_000, invited.body.id);
    const asked = await as('dee', `/organisations/${org}/requests`, 'POST', {
      kind: 'join_team',
      teamId: engineering,
    });
    expect(
      (await as('bea', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).status,
    ).toBe(200);
    expect((await listMyTeams(db, PEOPLE.dee.id)).find((t) => t.id === engineering)?.role).toBe(
      'member',
    );
  });

  it('is answered when they accept an invitation of their own as it is accepted', async () => {
    const asked = await as('dee', `/organisations/${org}/requests`, 'POST', {
      kind: 'join_team',
      teamId: engineering,
    });
    const invited = await as('bea', `/teams/${engineering}/members`, 'POST', {
      email: PEOPLE.dee.email,
      role: 'member',
    });
    const batch = db.batch.bind(db);
    const racing = vi.spyOn(db, 'batch').mockImplementationOnce(async (statements) => {
      const { id, email, name } = PEOPLE.dee;
      await answerInvitation(db, { id, email, name }, invited.body.id, true);
      return batch(statements) as never;
    });
    expect(
      (await as('bea', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).status,
    ).toBe(200);
    racing.mockRestore();
    expect((await as('bea', `/organisations/${org}`)).body.requests).toEqual([]);
  });

  it("is refused by the organisation's admin, and joins nobody", async () => {
    const asked = await as('dee', `/organisations/${org}/requests`, 'POST', {
      kind: 'join_team',
      teamId: leadership,
    });
    expect(
      (await as('ada', `/organisations/${org}/requests/${asked.body.id}/refuse`, 'POST')).body
        .status,
    ).toBe('refused');
    expect((await listMyTeams(db, PEOPLE.dee.id)).map((t) => t.id)).not.toContain(leadership);
  });
});

describe('a team joining an organisation', () => {
  it("moves at once for an admin of both, and is asked for by a team's admin otherwise", async () => {
    const side = (await as('ada', '/teams', 'POST', { name: 'Side' })).body;
    expect(
      (await as('bea', `/organisations/${org}/teams`, 'POST', { teamId: side.id })).status,
    ).toBe(403);
    expect(
      (await as('ada', `/organisations/${org}/teams`, 'POST', { teamId: side.id })).status,
    ).toBe(200);
    expect(
      (await listMyTeams(db, PEOPLE.ada.id)).find((t) => t.id === side.id)?.organisationId,
    ).toBe(org);

    // Eve runs a team elsewhere, outside Northwind: she asks all the same (organisations.md "Changing a team's
    // organisation"), learning nothing of it; Dee, a member, may not answer.
    const outside = (await as('eve', '/teams', 'POST', { name: 'Outside' })).body;
    expect((await as('eve', `/organisations/${org}`)).status).toBe(404);
    const asked = await as('eve', `/organisations/${org}/requests`, 'POST', {
      kind: 'add_team',
      teamId: outside.id,
    });
    expect(asked.status).toBe(201);
    expect(
      (await as('dee', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).status,
    ).toBe(403);
    expect(
      (await as('ada', `/organisations/${org}/requests/${asked.body.id}/accept`, 'POST')).status,
    ).toBe(200);
    expect(
      (await as('ada', `/organisations/${org}`)).body.teams.map((t: { id: string }) => t.id),
    ).toContain(outside.id);
  });

  it("lists Merge Organisations' choices with their teams and people, for an admin alone", async () => {
    // Ada runs Acme (two teams, Bea in both, counted once) and Globex; Eve runs Initech, which Ada isn't in.
    const acme = (await as('ada', '/teams', 'POST', { name: 'Client Work', organisation: 'Acme' }))
      .body;
    const acmeTwo = (
      await as('ada', '/teams', 'POST', { name: 'Ops', organisationId: acme.organisationId })
    ).body;
    await joinTeam(acme.id, 'bea', 'member');
    await joinTeam(acmeTwo.id, 'bea', 'member');
    const globex = (await as('ada', '/teams', 'POST', { name: 'Labs', organisation: 'Globex' }))
      .body;
    await as('eve', '/teams', 'POST', { name: 'Desk', organisation: 'Initech' });

    const listed = await as('ada', `/organisations/${org}/merge`);
    expect(listed.status).toBe(200);
    expect(listed.body).toEqual({
      choices: [
        { id: acme.organisationId, name: 'Acme', teams: 2, people: 2 },
        { id: globex.organisationId, name: 'Globex', teams: 1, people: 1 },
      ],
    });
    // A member of the organisation is refused; someone outside it learns nothing of it.
    expect(await as('dee', `/organisations/${org}/merge`)).toEqual({
      status: 403,
      body: { error: 'admin_only' },
    });
    expect((await as('eve', `/organisations/${org}/merge`)).status).toBe(404);
    // A merged organisation is no longer offered.
    await as('ada', `/organisations/${org}/merge`, 'POST', { from: globex.organisationId });
    expect(
      (await as('ada', `/organisations/${org}/merge`)).body.choices.map(
        (c: { name: string }) => c.name,
      ),
    ).toEqual(['Acme']);
  });

  it('merges another organisation in for an admin of both, and no one else', async () => {
    const acme = (await as('ada', '/teams', 'POST', { name: 'Client Work', organisation: 'Acme' }))
      .body;
    expect(
      (await as('dee', `/organisations/${org}/merge`, 'POST', { from: acme.organisationId }))
        .status,
    ).toBe(403);
    expect(
      (await as('ada', `/organisations/${org}/merge`, 'POST', { from: acme.organisationId })).body,
    ).toEqual({
      id: org,
      merged: acme.organisationId,
    });
    expect((await as('ada', `/organisations/${acme.organisationId}`)).status).toBe(404);
    expect(
      (await listMyTeams(db, PEOPLE.ada.id)).find((t) => t.id === acme.id)?.organisationId,
    ).toBe(org);
  });
});

describe('a merge another write lands beside', () => {
  // The database with `other` landing just before the merge's batch: after every read, before the write.
  const merging = (into: string, from: string, other: () => unknown) => {
    let landed = false;
    const racing = new Proxy(db, {
      get(target, key) {
        const value = Reflect.get(target, key) as unknown;
        if (key !== 'batch') return value;
        return async (statements: D1PreparedStatement[]) => {
          if (!landed) {
            landed = true;
            await other();
          }
          return target.batch(statements);
        };
      },
    });
    return mergeOrganisations(racing, PEOPLE.ada, into, from);
  };
  const live = (id: string) =>
    (
      sql.prepare('SELECT deletedAt FROM organisation WHERE id = ?').get(id) as {
        deletedAt: unknown;
      }
    ).deletedAt === null;

  it('leaves one organisation standing when each is merged into the other at once', async () => {
    const acme = (await as('ada', '/teams', 'POST', { name: 'Client Work', organisation: 'Acme' }))
      .body;
    const lost = await merging(org, acme.organisationId, () =>
      mergeOrganisations(db, PEOPLE.ada, acme.organisationId, org),
    );
    expect(lost).toMatchObject({ ok: false, status: 404 });
    expect(live(acme.organisationId)).toBe(true);
    const teams = await listMyTeams(db, PEOPLE.ada.id);
    expect(new Set(teams.map((t) => t.organisationId))).toEqual(new Set([acme.organisationId]));
  });

  it('changes nothing when teams made meanwhile take it past the cap, its requests kept', async () => {
    const acme = (await as('ada', '/teams', 'POST', { name: 'Client Work', organisation: 'Acme' }))
      .body;
    sql
      .prepare(
        `INSERT INTO organisation_request (id, organisationId, kind, teamId, userId, status, createdAt)
         VALUES ('r1', ?, 'add_team', ?, 'user_bea', 'open', 1)`,
      )
      .run(acme.organisationId, engineering);
    const refused = await merging(org, acme.organisationId, () => {
      const add = sql.prepare(
        'INSERT INTO team (id, name, organisationId, rev, createdAt, updatedAt) VALUES (?, ?, ?, 1, 1, 1)',
      );
      for (let i = 0; i < 200; i++) add.run(`team_x${i}`, `X${i}`, org);
    });
    expect(refused).toMatchObject({ ok: false, status: 409, error: 'organisation_team_limit' });
    expect(live(acme.organisationId)).toBe(true);
    expect(
      sql.prepare(`SELECT organisationId FROM organisation_request WHERE id = 'r1'`).get(),
    ).toEqual({ organisationId: acme.organisationId });
  });
});

describe('an organisation left empty', () => {
  it('is deleted as its last team leaves, and one with teams is never deleted', async () => {
    // Side starts in an organisation of its own, Ada its admin; moving it into Northwind leaves that one empty.
    const side = (await as('ada', '/teams', 'POST', { name: 'Side' })).body;
    const empty = side.organisationId as string;
    await joinTeam(side.id, 'bea', 'member');
    expect(
      (await as('ada', `/organisations/${org}/teams`, 'POST', { teamId: side.id })).status,
    ).toBe(200);
    // Northwind still has teams: never deleted, by anyone. Its member (Dee) and a team's admin (Bea) are refused.
    expect((await as('ada', `/organisations/${org}`, 'DELETE')).status).toBe(409);
    expect((await as('dee', `/organisations/${org}`, 'DELETE')).status).toBe(403);
    expect((await as('bea', `/organisations/${org}`, 'DELETE')).status).toBe(403);
    // The empty one went in the same save as the move (owner, 2026-12-12): gone from Ada's list, nothing to delete.
    expect(
      ((await as('ada', '/teams')).body.organisations as { id: string }[]).map((o) => o.id),
    ).not.toContain(empty);
    expect((await as('ada', `/organisations/${empty}`, 'DELETE')).status).toBe(404);
  });
});

describe('billing seats', () => {
  it('counts each person once across the covered teams, under the first team by name', async () => {
    await joinTeam(support, 'cy', 'member');
    const all = await organisationBilling(db, org, 'all');
    expect(all?.seats).toBe(5 - 1); // Ada, Bea, Cy, Dee (Eve is outside)
    expect(all?.teams).toEqual([
      { id: engineering, name: 'Engineering', members: 2, seats: 2 },
      { id: leadership, name: 'Leadership', members: 1, seats: 1 },
      { id: support, name: 'Support', members: 3, seats: 1 },
    ]);
    expect(all?.admins).toEqual([PEOPLE.ada.id]);
    const chosen = await organisationBilling(db, org, [support]);
    expect(chosen?.seats).toBe(3);
    expect(await organisationBilling(db, 'org_none', 'all')).toBeNull();
  });
});
