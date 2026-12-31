import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { addUser, testD1 } from './test-d1.ts';

// Community publishing (liveworkspace/docs/specs/003-accounts/organisations.md "Community publishing"): the
// organisation's switch, by role, what the index is told of a team, and what the Community service is told and asks.
// Ada runs the organisation; Bea is a member of its team; Ivy is invited to it; Eve is outside it.

const BASE = 'https://liveworkspace.app';
const KEY = 'index-key';
const PEOPLE = { ada: 'user_ada', bea: 'user_bea', ivy: 'user_ivy', eve: 'user_eve' } as const;
type Who = keyof typeof PEOPLE;

let sql: ReturnType<typeof testD1>['sql'];
let env: Env;
let nudges: string[];
let community: (url: string) => Promise<Response>;

const auth = (who: Who) =>
  ({
    api: {
      getSession: async () => ({
        user: { id: PEOPLE[who], name: who, email: `${who}@example.com`, emailVerified: true },
        session: {},
      }),
    },
  }) as unknown as Auth;

async function ask(
  path: string,
  init: { who?: Who; method?: string; body?: unknown; key?: string } = {},
) {
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method: init.method ?? 'POST',
      headers: {
        'content-type': 'application/json',
        ...(init.key ? { authorization: `Bearer ${init.key}` } : { origin: BASE }),
      },
      ...(init.method === 'GET' ? {} : { body: JSON.stringify(init.body ?? {}) }),
    }),
    env,
    auth(init.who ?? 'ada'),
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, any> };
}

const turn = (who: Who, off: unknown, org = 'org_1') =>
  ask(`/organisations/${org}/community`, { who, method: 'PUT', body: { off } });
const spaces = async (teamIds: unknown, userId?: string, key = KEY) =>
  ask('/index/community-spaces', { key, body: { teamIds, ...(userId ? { userId } : {}) } });
const events = () =>
  (
    sql.prepare('SELECT body FROM index_events_outbox ORDER BY rowid').all() as { body: string }[]
  ).map((r) => JSON.parse(r.body) as Record<string, any>);

beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  for (const [name, id] of Object.entries(PEOPLE))
    addUser(sql, { id, name, email: `${name}@example.com` });
  nudges = [];
  community = async () => new Response(null, { status: 204 });
  env = {
    BASE_URL: BASE,
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    INDEX_MERGE_KEY: KEY,
    COMMUNITY: {
      fetch: async (url: string) => {
        nudges.push(String(url));
        return community(String(url));
      },
    },
  } as unknown as Env;
  const member = sql.prepare(
    `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1)`,
  );
  sql.exec(`INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES ('org_1', 'Northwind', 1, 1);
    INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES ('org_1', 'user_ada', 1);
    INSERT INTO team (id, name, organisationId, createdAt, updatedAt, rev) VALUES ('team_1', 'Design', 'org_1', 1, 1, 1);
    INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES ('my_user_eve', 'eve', 1, 1, 1);
    INSERT INTO team (id, name, createdAt, updatedAt, deletedAt, rev) VALUES ('team_gone', 'Gone', 1, 1, 2, 1);`);
  member.run('m1', 'team_1', 'user_bea', 'bea@example.com', 'member', 'joined');
  member.run('m2', 'team_1', 'user_ivy', 'ivy@example.com', 'admin', 'invited');
  member.run('m3', 'my_user_eve', 'user_eve', 'eve@example.com', 'admin', 'joined');
  member.run('m4', 'my_user_eve', 'user_bea', 'bea@example.com', 'member', 'joined');
});
afterEach(() => vi.restoreAllMocks());

describe('the organisation’s switch', () => {
  it('is on for every organisation until an admin turns it off, and its page says so to everyone in it', async () => {
    const page = (who: Who) => ask('/organisations/org_1', { who, method: 'GET' });
    expect((await page('bea')).body.organisation.communityOff).toBe(false);
    expect(await turn('ada', true)).toEqual({ status: 200, body: { off: true } });
    expect((await page('bea')).body.organisation.communityOff).toBe(true);
    expect((await page('ada')).body.organisation.communityOff).toBe(true);
    await turn('ada', false);
    expect((await page('bea')).body.organisation.communityOff).toBe(false);
  });

  it('is an organisation admin’s alone', async () => {
    expect(await turn('bea', true)).toEqual({ status: 403, body: { error: 'admin_only' } });
    // Invited to a team as its admin: not in the organisation yet.
    expect((await turn('ivy', true)).status).toBe(404);
    expect((await turn('eve', true)).status).toBe(404);
    expect((await turn('ada', 'yes')).body).toEqual({ error: 'invalid_off' });
    expect((await turn('ada', true, 'org_none')).status).toBe(404);
    expect((await spaces(['team_1'])).body.spaces[0].off).toBe(false);
    expect(nudges).toEqual([]);
  });

  it('logs each change once in the organisation’s audit log', async () => {
    await turn('ada', true);
    await turn('ada', true);
    await turn('ada', false);
    const changes = events().filter((e) => e.detail?.change === 'community_off_changed');
    expect(changes.map((e) => [e.type, e.detail.teamId, e.detail.off, e.actorId])).toEqual([
      ['organisation_changed', 'org_1', 'true', 'user_ada'],
      ['organisation_changed', 'org_1', 'false', 'user_ada'],
    ]);
  });

  it('tells the Community service before it answers, and is saved when that can’t be told', async () => {
    await turn('ada', true);
    expect(nudges).toHaveLength(1);
    expect(new URL(nudges[0]!).pathname).toBe('/api/community/organisations/org_1/publishing');
    community = async () => {
      throw new Error('down');
    };
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await turn('ada', false)).status).toBe(200);
    // Asked twice; the service's sweep catches what is still lost.
    expect(nudges).toHaveLength(3);
    expect((await spaces(['team_1'])).body.spaces[0].off).toBe(false);
    delete (env as { COMMUNITY?: unknown }).COMMUNITY;
    expect((await turn('ada', true)).status).toBe(200);
  });
});

describe('POST /api/account/index/community-spaces', () => {
  it('says who is in a team and runs it now, its organisation, and whether publishing is off there', async () => {
    await turn('ada', true);
    const of = async (who: Who) => (await spaces(['team_1'], PEOPLE[who])).body.spaces[0];
    const team = {
      id: 'team_1',
      name: 'Design',
      organisation: 'org_1',
      organisationName: 'Northwind',
      off: true,
    };
    expect(await of('bea')).toEqual({ ...team, joined: true, admin: false });
    // Runs the organisation without being in the team: its admin, never its member.
    expect(await of('ada')).toEqual({ ...team, joined: false, admin: true });
    // Invited, as an admin at that: neither yet.
    expect(await of('ivy')).toEqual({ ...team, joined: false, admin: false });
    expect(await of('eve')).toEqual({ ...team, joined: false, admin: false });
  });

  it('answers a shared My Work, in no organisation, and leaves out a team it does not know', async () => {
    const res = await spaces(['my_user_eve', 'team_gone', 'nope'], PEOPLE.bea);
    expect(res.body.spaces).toEqual([
      {
        id: 'my_user_eve',
        name: 'eve',
        organisation: null,
        organisationName: null,
        off: false,
        joined: true,
        admin: false,
      },
    ]);
    expect((await spaces(['my_user_eve'], PEOPLE.eve)).body.spaces[0]).toMatchObject({
      joined: true,
      admin: true,
    });
  });

  it('refuses a caller without the index’s key, and a bad or too long list', async () => {
    expect((await spaces(['team_1'], undefined, 'wrong')).status).toBe(401);
    expect((await spaces('team_1')).status).toBe(400);
    expect((await spaces(Array.from({ length: 101 }, (_, i) => `t${i}`))).status).toBe(400);
    expect((await spaces(['team_1'], 'guest_1')).status).toBe(400);
  });
});

describe('POST /api/account/community/organisations', () => {
  const read = (organisations: unknown) =>
    ask('/community/organisations', { body: { organisations } });

  it('answers a yes or no and when it last changed, for the organisations it knows', async () => {
    await turn('ada', true);
    const { body } = await read(['org_1', 'org_none']);
    expect(body.organisations).toEqual([{ id: 'org_1', off: true, at: expect.any(Number) }]);
    await turn('ada', false);
    const again = (await read(['org_1'])).body.organisations[0];
    expect(again.off).toBe(false);
    expect(again.at).toBeGreaterThanOrEqual(body.organisations[0].at);
  });

  it('answers an organisation that closed as on, so its teams’ old posts are not held by it', async () => {
    await turn('ada', true);
    sql.exec(`UPDATE organisation SET deletedAt = 99, updatedAt = 99 WHERE id = 'org_1'`);
    expect((await read(['org_1'])).body.organisations[0].off).toBe(false);
  });

  it('refuses a bad or too long list, and any other method', async () => {
    expect((await read('org_1')).status).toBe(400);
    expect((await read(Array.from({ length: 101 }, () => 'o'))).status).toBe(400);
    expect((await ask('/community/organisations', { method: 'GET' })).status).not.toBe(200);
  });
});
