// The index's door for a space's Courses tab (`POST /api/account/index/space-members`, index-door.ts;
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Courses in a space"): the index's key alone, who is in
// a team or an organisation now and whether the person runs it; and a team's organisation for one person
// (teams/reads.ts `teamOrganisationFor`), with whether they run the team.
import { beforeEach, describe, expect, it } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { teamOrganisationFor } from '../teams/reads.ts';
import { addUser, testD1 } from '../test-d1.ts';

const BASE = 'https://liveworkspace.app';

let env: Env;
let sql: ReturnType<typeof testD1>['sql'];

let rows = 0;
const team = (
  id: string,
  name: string,
  organisationId: string | null,
  deletedAt: number | null = null,
) =>
  sql
    .prepare(
      `INSERT INTO team (id, name, organisationId, createdAt, updatedAt, deletedAt, rev) VALUES (?, ?, ?, 1, 1, ?, 1)`,
    )
    .run(id, name, organisationId, deletedAt);
const member = (
  teamId: string,
  userId: string,
  role: 'admin' | 'member' = 'member',
  status: 'joined' | 'invited' | 'removed' = 'joined',
) =>
  sql
    .prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1)`,
    )
    .run(`tm_${rows++}`, teamId, userId, `${userId}@example.com`, role, status);
const organisation = (id: string, name: string, admins: string[] = []) => {
  sql
    .prepare(`INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES (?, ?, 1, 1)`)
    .run(id, name);
  for (const a of admins) {
    sql
      .prepare(
        `INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)`,
      )
      .run(id, a);
  }
};

// Acme runs two live teams and one deleted: Platform (Ada its admin, Bea, Cy invited), Sales (Dan), Gone (Bea).
// Oz runs Acme and is in none of its teams. Eve is in no team of it. Solo is a team on its own (Eve its admin).
beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  for (const id of ['user_ada', 'user_bea', 'user_cy', 'user_dan', 'user_oz', 'user_eve']) {
    addUser(sql, { id, email: `${id}@example.com` });
  }
  organisation('org_acme', 'Acme', ['user_oz']);
  team('team_platform', 'Platform', 'org_acme');
  team('team_sales', 'Sales', 'org_acme');
  team('team_gone', 'Gone', 'org_acme', 5);
  team('team_solo', 'Solo', null);
  member('team_platform', 'user_ada', 'admin');
  member('team_platform', 'user_bea');
  member('team_platform', 'user_cy', 'member', 'invited');
  member('team_sales', 'user_dan');
  member('team_gone', 'user_bea');
  member('team_solo', 'user_eve', 'admin');
  env = {
    BASE_URL: BASE,
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    INDEX_MERGE_KEY: 'merge-key',
  } as unknown as Env;
});

const ask = (body: unknown, key: string | null = 'merge-key', method = 'POST') =>
  handleAccountApi(
    new Request(`${BASE}/api/account/index/space-members`, {
      method,
      headers: {
        ...(key === null ? {} : { authorization: `Bearer ${key}` }),
        'content-type': 'application/json',
      },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    env,
    {} as Auth,
  );
const answer = async (body: unknown) => {
  const res = await ask(body);
  expect(res.status).toBe(200);
  return res.json();
};

describe('POST /api/account/index/space-members', () => {
  it('answers the index’s key alone, to a POST alone', async () => {
    const body = { userId: 'user_bea', teamId: 'team_platform' };
    expect((await ask(body, null)).status).toBe(401);
    expect((await ask(body, 'nope')).status).toBe(401);
    expect((await ask(undefined, 'merge-key', 'GET')).status).toBe(404);
    expect((await ask(body)).status).toBe(200);
  });

  it('refuses a malformed person or space', async () => {
    expect((await ask({ userId: 'robert', teamId: 'team_platform' })).status).toBe(400);
    expect((await ask({ teamId: 'team_platform' })).status).toBe(400);
    const none = await ask({ userId: 'user_bea' });
    expect(none.status).toBe(400);
    expect(await none.json()).toMatchObject({ error: 'invalid_space' });
    expect((await ask({ userId: 'user_bea', organisationId: 'not one' })).status).toBe(400);
  });

  it('names a team’s joined members to one of them, who does not run it', async () => {
    expect(await answer({ userId: 'user_bea', teamId: 'team_platform' })).toEqual({
      admin: false,
      // Cy, only invited, is not listed.
      teams: [{ id: 'team_platform', name: 'Platform', members: ['user_ada', 'user_bea'] }],
    });
  });

  it('says a team’s admin and its organisation’s admin run it', async () => {
    expect(await answer({ userId: 'user_ada', teamId: 'team_platform' })).toMatchObject({
      admin: true,
    });
    // Oz is in none of its teams, and still reads it as its organisation's admin.
    expect(await answer({ userId: 'user_oz', teamId: 'team_sales' })).toEqual({
      admin: true,
      teams: [{ id: 'team_sales', name: 'Sales', members: ['user_dan'] }],
    });
    expect(await answer({ userId: 'user_eve', teamId: 'team_solo' })).toMatchObject({
      admin: true,
    });
  });

  it('answers 404 to someone not in the team, only invited to it, or for a deleted team', async () => {
    expect((await ask({ userId: 'user_eve', teamId: 'team_platform' })).status).toBe(404);
    expect((await ask({ userId: 'user_cy', teamId: 'team_platform' })).status).toBe(404);
    expect((await ask({ userId: 'user_bea', teamId: 'team_gone' })).status).toBe(404);
    expect((await ask({ userId: 'user_bea', teamId: 'team_nobody' })).status).toBe(404);
    // Another organisation's admin does not run this one's teams.
    organisation('org_other', 'Other', ['user_eve']);
    expect((await ask({ userId: 'user_eve', teamId: 'team_sales' })).status).toBe(404);
  });

  it('names every live team of an organisation to a member of one of them, by name', async () => {
    expect(await answer({ userId: 'user_dan', organisationId: 'org_acme' })).toEqual({
      admin: false,
      teams: [
        { id: 'team_platform', name: 'Platform', members: ['user_ada', 'user_bea'] },
        { id: 'team_sales', name: 'Sales', members: ['user_dan'] },
      ],
    });
    // Admin of one of its teams, not of the organisation.
    expect(await answer({ userId: 'user_ada', organisationId: 'org_acme' })).toMatchObject({
      admin: false,
    });
  });

  it('says the organisation’s admin runs it, though in none of its teams', async () => {
    const got = (await answer({ userId: 'user_oz', organisationId: 'org_acme' })) as {
      admin: boolean;
      teams: { id: string }[];
    };
    expect(got.admin).toBe(true);
    expect(got.teams.map((t) => t.id)).toEqual(['team_platform', 'team_sales']);
  });

  it('answers 404 to someone in none of an organisation’s live teams', async () => {
    expect((await ask({ userId: 'user_eve', organisationId: 'org_acme' })).status).toBe(404);
    // Only invited.
    expect((await ask({ userId: 'user_cy', organisationId: 'org_acme' })).status).toBe(404);
    // In its deleted team alone.
    sql
      .prepare(`DELETE FROM team_member WHERE teamId = 'team_platform' AND userId = 'user_bea'`)
      .run();
    expect((await ask({ userId: 'user_bea', organisationId: 'org_acme' })).status).toBe(404);
    expect((await ask({ userId: 'user_oz', organisationId: 'org_nobody' })).status).toBe(404);
  });

  it('leaves out members who were removed', async () => {
    member('team_sales', 'user_eve', 'member', 'removed');
    expect(await answer({ userId: 'user_dan', teamId: 'team_sales' })).toMatchObject({
      teams: [{ members: ['user_dan'] }],
    });
  });
});

describe('teamOrganisationFor', () => {
  it('says a joined admin of the team runs it, and a member does not', async () => {
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_platform', 'user_ada')).toEqual({
      organisation: { id: 'org_acme', name: 'Acme' },
      admin: false,
      teamAdmin: true,
    });
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_platform', 'user_bea')).toEqual({
      organisation: { id: 'org_acme', name: 'Acme' },
      admin: false,
      teamAdmin: false,
    });
  });

  it('says the organisation’s admin runs each of its teams', async () => {
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_sales', 'user_oz')).toEqual({
      organisation: { id: 'org_acme', name: 'Acme' },
      admin: true,
      teamAdmin: true,
    });
  });

  it('does not count an invited admin', async () => {
    member('team_sales', 'user_cy', 'admin', 'invited');
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_sales', 'user_cy')).toMatchObject({
      teamAdmin: false,
    });
  });

  it('answers a team on its own with no organisation, its admin still running it', async () => {
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_solo', 'user_eve')).toEqual({
      organisation: null,
      admin: false,
      teamAdmin: true,
    });
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_solo', 'user_ada')).toEqual({
      organisation: null,
      admin: false,
      teamAdmin: false,
    });
  });

  it('answers null for a deleted or unknown team', async () => {
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_gone', 'user_bea')).toBeNull();
    expect(await teamOrganisationFor(env.AUTH_DB, 'team_nobody', 'user_bea')).toBeNull();
  });
});

// ending-a-space.md: where a new file goes, and a space of their own for whoever is due files.
describe('the index’s doors on a person’s own space', () => {
  const door = (name: string, body: unknown, key: string | null = 'merge-key') =>
    handleAccountApi(
      new Request(`${BASE}/api/account/index/${name}`, {
        method: 'POST',
        headers: key === null ? {} : { authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
      }),
      env,
      {} as Auth,
    );

  it('answer the index’s key alone, about people alone', async () => {
    for (const [name, body] of [
      ['new-file-space', { userId: 'user_ada' }],
      ['own-spaces', { ids: ['user_ada'] }],
      ['spaces-ended', { ids: ['my_user_ada'] }],
    ] as const) {
      expect((await door(name, body, null)).status).toBe(401);
      expect((await door(name, body)).status).toBe(200);
    }
    for (const userId of ['robert', 7])
      expect((await door('new-file-space', { userId })).status).toBe(400);
    expect((await door('own-spaces', { ids: 'user_ada' })).status).toBe(400);
    expect((await door('own-spaces', { ids: Array(5_000).fill('user_ada') })).status).toBe(400);
    expect((await door('spaces-ended', { ids: 'my_user_ada' })).status).toBe(400);
    expect((await door('spaces-ended', { ids: Array(101).fill('t') })).status).toBe(400);
    // Nobody here is converted, so nobody has a space to name, or needs one made.
    expect(await (await door('own-spaces', { ids: ['user_ada', 'robert', 7] })).json()).toEqual({
      people: [],
    });
    expect(await (await door('new-file-space', { userId: 'user_ada' })).json()).toEqual({
      spaceId: null,
      ask: false,
      own: 'my_user_ada',
    });
  });
});
