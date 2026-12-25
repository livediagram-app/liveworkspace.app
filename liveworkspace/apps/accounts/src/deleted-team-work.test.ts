// A deleted team's work goes to whoever made it, or to whoever deleted the team (accounts.md "How the index learns a
// team is gone"): the index is told after every way a team ends, never failing or holding up any of them, and its door
// answers only teams that are deleted, with who deleted each where that is known.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import { MAX_DELETED_TEAM_IDS, type DeletedTeam } from './deleted-team-work.ts';
import { storeDeletionCode } from './deletion-code.ts';
import type { Env } from './env.ts';
import { addUser, testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const ADA = 'user_ada';
const BEA = 'user_bea';
const CY = 'user_cy';

let env: Env;
let sql: DatabaseSync;
let indexCalls: { path: string; body: Record<string, unknown>; authorization: string | null }[];
let indexAnswer: () => Response;
let pending: Promise<unknown>[];
let clock: number;

const auth = {
  api: { getSession: async () => ({ user: signedIn, session: {} }) },
  handler: async () => new Response(null, { status: 401 }),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;
let signedIn: { id: string; name: string; email: string; emailVerified: boolean };

beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  for (const id of [ADA, BEA, CY]) addUser(sql, { id, email: `${id}@example.com`, name: id });
  indexCalls = [];
  indexAnswer = () => Response.json({ done: true, items: 1 });
  pending = [];
  clock = 1_790_000_000_000;
  // Each change its own moment, as in life.
  vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1_000));
  env = {
    BASE_URL: BASE,
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    INDEX_URL: `${BASE}/api/index`,
    INDEX_MERGE_KEY: 'merge-key',
    INDEX: {
      fetch: async (url: string, init: RequestInit) => {
        indexCalls.push({
          path: new URL(url).pathname,
          body: JSON.parse(String(init.body)) as Record<string, unknown>,
          authorization: new Headers(init.headers).get('authorization'),
        });
        return indexAnswer();
      },
    } as unknown as Fetcher,
  } as unknown as Env;
});
afterEach(() => vi.restoreAllMocks());

async function as(id: string, method: string, path: string, body?: unknown) {
  signedIn = { id, name: id, email: `${id}@example.com`, emailVerified: true };
  const response = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
    auth,
    (promise) => void pending.push(promise),
  );
  return { status: response.status, body: (await response.json().catch(() => null)) as never };
}
const settle = async () => {
  while (pending.length > 0) await Promise.all(pending.splice(0));
};

const makeTeam = async (id: string, name: string, more: Record<string, unknown> = {}) =>
  ((await as(id, 'POST', '/teams', { name, ...more })).body as { id: string }).id;
const memberId = (team: string, user: string) =>
  (
    sql.prepare('SELECT id FROM team_member WHERE teamId = ? AND userId = ?').get(team, user) as {
      id: string;
    }
  ).id;
function join(team: string, user: string, role: 'admin' | 'member' = 'member') {
  sql
    .prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES (?, ?, ?, ?, ?, 'joined', 1, 1, 1)`,
    )
    .run(`m-${team}-${user}`, team, user, `${user}@example.com`, role);
}
const organisationOf = (team: string) =>
  (sql.prepare('SELECT organisationId AS id FROM team WHERE id = ?').get(team) as { id: string })
    .id;

const told = () => indexCalls.filter((c) => c.path === '/api/index/internal/teams-deleted');

async function close(id: string) {
  await storeDeletionCode(env.AUTH_DB, id, '123456');
  return as(id, 'POST', '/close', { code: '123456' });
}

const door = (body: unknown, key = 'merge-key', method = 'POST') =>
  handleAccountApi(
    new Request(`${BASE}/api/account/index/teams-deleted`, {
      method,
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    env,
    auth,
  );
const answered = async (...ids: string[]) =>
  ((await (await door({ ids })).json()) as { deleted: DeletedTeam[] }).deleted;
// The organisation's event has reached the index, so accounts no longer holds it.
const delivered = () => sql.exec('DELETE FROM index_events_outbox');

describe('telling the index', () => {
  it('names a team an admin deleted, after the answer, and no team anyone could not delete', async () => {
    const team = await makeTeam(ADA, 'Design');
    join(team, BEA);
    expect((await as(BEA, 'DELETE', `/teams/${team}`)).status).toBe(403);
    await settle();
    expect(told()).toEqual([]);
    expect((await as(ADA, 'DELETE', `/teams/${team}`)).status).toBe(200);
    await settle();
    expect(told()).toEqual([
      {
        path: '/api/index/internal/teams-deleted',
        // It names the team alone: who deleted it is for the index to ask.
        body: { teamIds: [team] },
        authorization: 'Bearer merge-key',
      },
    ]);
  });

  it('names a team its last member left, never one a member left or was removed from', async () => {
    const team = await makeTeam(ADA, 'Design');
    join(team, BEA);
    join(team, CY);
    expect((await as(BEA, 'DELETE', `/teams/${team}/members/${memberId(team, BEA)}`)).status).toBe(
      200,
    );
    expect((await as(ADA, 'DELETE', `/teams/${team}/members/${memberId(team, CY)}`)).status).toBe(
      200,
    );
    await settle();
    expect(told()).toEqual([]);
    expect((await as(ADA, 'DELETE', `/teams/${team}/members/${memberId(team, ADA)}`)).status).toBe(
      200,
    );
    await settle();
    expect(told().map((c) => c.body)).toEqual([{ teamIds: [team] }]);
  });

  it('names the teams that closed with an account, once the index has purged the account', async () => {
    const alone = await makeTeam(ADA, 'Alone');
    const shared = await makeTeam(ADA, 'Shared');
    join(shared, BEA);
    expect((await close(ADA)).status).toBe(200);
    await settle();
    expect(indexCalls.map((c) => c.path.split('/').at(-1))).toEqual([
      'purge-person',
      'teams-deleted',
    ]);
    expect(indexCalls[0]!.body).toMatchObject({ personId: ADA, teamIds: [alone] });
    expect(told()[0]!.body).toEqual({ teamIds: [alone] });
  });

  it('says nothing when an account closes with no team', async () => {
    const shared = await makeTeam(ADA, 'Shared');
    join(shared, BEA);
    await close(BEA);
    await settle();
    expect(told()).toEqual([]);
  });

  it("names a team an organisation's admin deleted without being in it", async () => {
    const team = await makeTeam(ADA, 'Design');
    sql
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .run(organisationOf(team), CY);
    expect((await as(CY, 'DELETE', `/teams/${team}`)).status).toBe(200);
    await settle();
    expect(told()).toHaveLength(1);
  });

  it.each([
    ['refuses', () => new Response(null, { status: 503 })],
    [
      'is unreachable',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])('deletes the team and closes the account when the index %s', async (_, how) => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const team = await makeTeam(ADA, 'Design');
    await makeTeam(ADA, 'Alone');
    indexAnswer = how;
    expect((await as(ADA, 'DELETE', `/teams/${team}`)).status).toBe(200);
    expect((await close(ADA)).status).toBe(200);
    await settle();
    expect(told()).toHaveLength(2);
    expect(warned).toHaveBeenCalled();
    expect(await answered(team)).toHaveLength(1);
  });

  it('sends nothing with no index set up', async () => {
    env = { ...env, INDEX_MERGE_KEY: undefined } as Env;
    const team = await makeTeam(ADA, 'Design');
    expect((await as(ADA, 'DELETE', `/teams/${team}`)).status).toBe(200);
    await settle();
    expect(indexCalls).toEqual([]);
  });
});

describe('POST /api/account/index/teams-deleted', () => {
  it("answers the index's key alone, for a list of at most 100", async () => {
    expect((await door({ ids: [] }, 'nope')).status).toBe(401);
    expect((await door(undefined, 'merge-key', 'GET')).status).toBe(404);
    expect((await door({ ids: 'x' })).status).toBe(400);
    const many = Array.from({ length: MAX_DELETED_TEAM_IDS + 1 }, (_, i) => `t${i}`);
    expect((await door({ ids: many })).status).toBe(400);
    expect(await answered()).toEqual([]);
  });

  it('leaves out a live team and an id that is no team', async () => {
    const live = await makeTeam(ADA, 'Live');
    const gone = await makeTeam(ADA, 'Gone');
    await as(ADA, 'DELETE', `/teams/${gone}`);
    expect((await answered(live, gone, 'nobody')).map((t) => t.id)).toEqual([gone]);
  });

  it('names whoever pressed Delete Team among its admins, before and after the event is sent', async () => {
    const team = await makeTeam(ADA, 'Design');
    join(team, BEA, 'admin');
    join(team, CY);
    const organisation = organisationOf(team);
    await as(BEA, 'DELETE', `/teams/${team}`);
    expect(await answered(team)).toEqual([
      { id: team, deletedBy: BEA, organisations: [organisation], admin: BEA },
    ]);
    delivered();
    expect(await answered(team)).toEqual([
      { id: team, deletedBy: null, organisations: [organisation], admin: BEA },
    ]);
  });

  it('names nobody else once the account that deleted it closes', async () => {
    const team = await makeTeam(ADA, 'Design');
    join(team, BEA, 'admin');
    await as(ADA, 'DELETE', `/teams/${team}`);
    delivered();
    await close(ADA);
    delivered();
    expect((await answered(team))[0]).toMatchObject({ deletedBy: null, admin: null });
    // Nor when its nameless row is swept.
    sql.exec('DELETE FROM team_member WHERE userId IS NULL');
    expect((await answered(team))[0]).toMatchObject({ admin: null });
  });

  it('names the last member who left, an invitation still open or not', async () => {
    const team = await makeTeam(ADA, 'Design');
    await as(ADA, 'POST', `/teams/${team}/members`, { email: 'new@example.com', role: 'admin' });
    await as(ADA, 'DELETE', `/teams/${team}/members/${memberId(team, ADA)}`);
    expect((await answered(team))[0]).toMatchObject({ deletedBy: null, admin: ADA });
  });

  it("names an organisation's admin from outside the team by the event alone", async () => {
    const team = await makeTeam(ADA, 'Design');
    sql
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .run(organisationOf(team), CY);
    await as(CY, 'DELETE', `/teams/${team}`);
    expect((await answered(team))[0]).toMatchObject({ deletedBy: CY, admin: null });
    delivered();
    // From here the index's audit log says, under the organisation's id: never the team's own admin in their place.
    expect((await answered(team))[0]).toMatchObject({ deletedBy: null, admin: null });
  });

  it('names every organisation the event may be under, merged ones too', async () => {
    const team = await makeTeam(ADA, 'Design');
    const old = organisationOf(team);
    await as(ADA, 'DELETE', `/teams/${team}`);
    sql
      .prepare(
        `INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES ('org_new', 'New', 1, 1)`,
      )
      .run();
    sql.prepare(`UPDATE organisation SET mergedInto = 'org_new' WHERE id = ?`).run(old);
    sql.prepare(`UPDATE team SET organisationId = 'org_new' WHERE id = ?`).run(team);
    expect((await answered(team))[0]!.organisations.sort()).toEqual([old, 'org_new'].sort());
  });

  it('names nobody for a team that closed with an account', async () => {
    const team = await makeTeam(ADA, 'Alone');
    await close(ADA);
    expect((await answered(team))[0]).toMatchObject({ deletedBy: null, admin: null });
  });

  // A team deleted before a deletion marked its rows: every admin's row went at one moment, their roles as they were.
  function deletedBefore(admins: string[]) {
    sql
      .prepare(
        `INSERT INTO team (id, name, createdAt, updatedAt, deletedAt, rev) VALUES ('old', 'Old', 1, 9, 9, 1)`,
      )
      .run();
    for (const user of [...admins, CY])
      join('old', user, admins.includes(user) ? 'admin' : 'member');
    sql
      .prepare(`UPDATE team_member SET status = 'removed', updatedAt = 9 WHERE teamId = 'old'`)
      .run();
  }

  it('names the only admin an older deletion left, and nobody where there were two', async () => {
    deletedBefore([ADA]);
    expect((await answered('old'))[0]).toMatchObject({ admin: ADA });
    // An admin who had left before then is no candidate.
    join('old', BEA, 'admin');
    sql.exec(`UPDATE team_member SET status = 'removed', updatedAt = 5 WHERE id = 'm-old-${BEA}'`);
    expect((await answered('old'))[0]).toMatchObject({ admin: ADA });
    sql.exec(`UPDATE team_member SET updatedAt = 9 WHERE id = 'm-old-${BEA}'`);
    expect((await answered('old'))[0]).toMatchObject({ admin: null });
    // One of the two closing their account does not make the other the one who deleted it.
    await close(BEA);
    expect((await answered('old'))[0]).toMatchObject({ admin: null });
  });
});
