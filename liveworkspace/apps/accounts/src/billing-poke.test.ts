import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import { storeDeletionCode } from './deletion-code.ts';
import type { Env } from './env.ts';
import { addClient, addUser, testD1 } from './test-d1.ts';

// What someone paid for ends when they go (liveworkspace/docs/specs/003-accounts/accounts.md "Telling billing"): every
// way an account, a team or an organisation is deleted names it to the subscription service, whose question back
// (`owners/gone`) is then answered `gone`, and nothing that service does can touch the deletion.

const BASE = 'https://liveworkspace.app';
const SERVICE = `Basic ${btoa('billing:secret')}`;
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea', email: 'bea@example.com' },
} as const;

let env: Env;
let sql: DatabaseSync;
let signedIn: keyof typeof PEOPLE;
let after: Promise<unknown>[];
let pokes: { url: string; init: RequestInit; owners?: string[]; people?: string[] }[];
let service: () => Promise<Response>;

const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
  handler: async (request: Request) =>
    request.headers.get('authorization') === SERVICE
      ? Response.json({ active: false })
      : new Response(null, { status: 401 }),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;

beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  for (const person of Object.values(PEOPLE)) addUser(sql, person);
  addClient(sql, 'billing', null);
  signedIn = 'ada';
  after = [];
  pokes = [];
  service = async () => Response.json({ received: true }, { status: 202 });
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    EMAIL: { send: async () => ({ messageId: 'm' }) },
    SUBSCRIPTION: {
      fetch: async (url: string, init: RequestInit) => {
        // What a closing account pays for is another question (billing-notice.test.ts).
        if (url.endsWith('/internal/pays')) return Response.json({ spaces: [] });
        pokes.push({ url, init, ...JSON.parse(String(init.body)) });
        return service();
      },
    },
  } as unknown as Env;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function as(who: keyof typeof PEOPLE, method: string, path: string, body?: unknown) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
    auth,
    (promise) => void after.push(promise),
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

async function ask(body: unknown, authorization = SERVICE) {
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account/internal/owners/gone`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization },
      body: JSON.stringify(body),
    }),
    env,
    auth,
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

/** The owners named since the last look, once everything after the answers is done. */
async function named(): Promise<string[]> {
  await Promise.all(after);
  return pokes.splice(0).flatMap((poke) => poke.owners ?? []);
}

const makeTeam = async (name: string, where: Record<string, unknown> = {}) =>
  (await as('ada', 'POST', '/teams', { name, ...where })).body as {
    id: string;
    organisationId: string;
  };
const myMember = async (team: string) =>
  (await as('ada', 'GET', `/teams/${team}/members`)).body.members.find(
    (m: { userId: string }) => m.userId === 'user_ada',
  ).id as string;
/** Organisations closed by now were closed long ago, as far as the next poke can tell. */
const aWhileLater = () =>
  sql
    .prepare('UPDATE organisation SET deletedAt = deletedAt - 120000 WHERE deletedAt IS NOT NULL')
    .run();

describe('telling billing who was deleted', () => {
  it('names a closed account, and the teams and organisations that closed with it', async () => {
    const team = await makeTeam('Solo');
    await named();
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    // Refused: nobody went.
    expect((await as('ada', 'POST', '/close', { code: '000000' })).status).toBe(403);
    expect(await named()).toEqual([]);
    expect((await as('ada', 'POST', '/close', { code: '123456' })).status).toBe(200);
    const owners = ['p:user_ada', `o:${team.organisationId}`, `t:${team.id}`];
    await Promise.all(after);
    expect(pokes[0]!.url).toBe('https://subscription/api/subscription/owners-gone');
    expect(new Headers(pokes[0]!.init.headers).has('authorization')).toBe(false);
    expect(await named()).toEqual(owners);
    expect((await ask({ owners })).body.owners).toEqual({
      [owners[0]!]: 'gone',
      [owners[1]!]: 'gone',
      [owners[2]!]: 'gone',
    });
  });

  it('names a deleted team, and its organisation once that has no other', async () => {
    const first = await makeTeam('First');
    const second = await makeTeam('Second', { organisationId: first.organisationId });
    expect(await named()).toEqual([]);
    await as('ada', 'DELETE', `/teams/${second.id}`);
    expect(await named()).toEqual([`t:${second.id}`]);
    await as('ada', 'DELETE', `/teams/${first.id}`);
    expect(await named()).toEqual([`o:${first.organisationId}`, `t:${first.id}`]);
  });

  it('names a team its last member left, and none that someone merely left', async () => {
    const team = await makeTeam('Pair');
    const invited = await as('ada', 'POST', `/teams/${team.id}/members`, {
      email: PEOPLE.bea.email,
    });
    await as('bea', 'POST', `/invitations/${invited.body.id}/accept`, {});
    await as('ada', 'DELETE', `/teams/${team.id}/members/${invited.body.id}`);
    expect(await named()).toEqual([]);
    await as('ada', 'DELETE', `/teams/${team.id}/members/${await myMember(team.id)}`);
    expect(await named()).toEqual([`o:${team.organisationId}`, `t:${team.id}`]);
  });

  it('names an organisation its last team left, whichever way, and the team is still here', async () => {
    const team = await makeTeam('Mover');
    const other = await makeTeam('Other');
    // Into a new organisation.
    const moved = await as('ada', 'POST', `/teams/${team.id}/organisation`, { name: 'New Home' });
    expect(moved.status).toBe(201);
    // The team too, though it is still here: whoever pays for it may be no part of it now.
    expect(await named()).toEqual([`o:${team.organisationId}`, `t:${team.id}`]);
    aWhileLater();
    // Into one that exists, by someone who runs both.
    const home = (await ask({ owners: [`t:${team.id}`] })).body.owners;
    expect(home).toEqual({ [`t:${team.id}`]: 'here' });
    await as('ada', 'POST', `/teams/${team.id}/organisation`, {
      organisationId: other.organisationId,
    });
    expect(await named()).toEqual([expect.stringMatching(/^o:/), `t:${team.id}`]);
    aWhileLater();
    // On its own.
    await as('ada', 'DELETE', `/teams/${other.id}`);
    await named();
    await as('ada', 'DELETE', `/teams/${team.id}/organisation`);
    expect(await named()).toEqual([`o:${other.organisationId}`, `t:${team.id}`]);
  });

  it('names a team taken into an organisation from its own page, whichever way, and no other', async () => {
    const team = await makeTeam('Mover');
    const other = await makeTeam('Other');
    const into = `/organisations/${other.organisationId}`;
    const alone = async () => {
      sql.prepare('UPDATE team SET organisationId = NULL WHERE id = ?').run(team.id);
      await named();
      aWhileLater();
    };
    for (const move of [
      () => as('ada', 'POST', `${into}/teams`, { teamId: team.id }),
      () => as('ada', 'POST', `${into}/requests`, { kind: 'add_team', teamId: team.id }),
    ]) {
      await alone();
      expect((await move()).status).toBeLessThan(300);
      expect(await named()).toContain(`t:${team.id}`);
    }
    // Something else changed about the organisation: no team is named.
    await as('ada', 'PATCH', into, { name: 'Renamed' });
    expect(await named()).toEqual([]);
  });

  it('names an organisation deleted by its admin', async () => {
    const team = await makeTeam('Only');
    const id = team.organisationId;
    // One left with no team by an older path.
    sql.prepare('UPDATE team SET organisationId = NULL WHERE id = ?').run(team.id);
    const gone = await as('ada', 'DELETE', `/organisations/${id}`);
    expect(gone.status).toBe(200);
    expect(await named()).toEqual([`o:${id}`]);
  });

  it('never fails or holds up a deletion', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    service = async () => {
      throw new TypeError('down');
    };
    let team = await makeTeam('One');
    expect((await as('ada', 'DELETE', `/teams/${team.id}`)).status).toBe(200);
    await named();
    expect(warn).toHaveBeenCalledWith('[accounts] billing poke failed', { error: 'TypeError' });
    service = async () => new Response(null, { status: 503 });
    team = await makeTeam('Two');
    expect((await as('ada', 'DELETE', `/teams/${team.id}`)).status).toBe(200);
    await named();
    expect(warn).toHaveBeenCalledWith('[accounts] billing poke not taken', { status: 503 });
    // Pro off there is no failure.
    warn.mockClear();
    service = async () => new Response(null, { status: 404 });
    team = await makeTeam('Three');
    await as('ada', 'DELETE', `/teams/${team.id}`);
    await named();
    expect(warn).not.toHaveBeenCalled();
    // One that never answers: the deletion has long since.
    service = () => new Promise(() => {});
    team = await makeTeam('Four');
    expect((await as('ada', 'DELETE', `/teams/${team.id}`)).status).toBe(200);
    after = [];
    // With no binding nothing is sent.
    pokes = [];
    env.SUBSCRIPTION = undefined;
    team = await makeTeam('Five');
    expect((await as('ada', 'DELETE', `/teams/${team.id}`)).status).toBe(200);
    expect(await named()).toEqual([]);
  });
});

describe('POST /api/account/internal/owners/gone', () => {
  it('says gone only of what was deleted, and unknown of what it never had', async () => {
    const team = await makeTeam('Kept');
    const owners = {
      'p:user_ada': 'here',
      'p:user_closed': 'gone',
      'p:guest_1': 'unknown',
      'p:': 'unknown',
      [`t:${team.id}`]: 'here',
      't:never': 'unknown',
      [`o:${team.organisationId}`]: 'here',
      'o:org_never': 'unknown',
      'x:user_closed': 'unknown',
      user_closed: 'unknown',
    };
    const answer = await ask({ owners: Object.keys(owners) });
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ owners });
  });

  it('says gone of no account when the database has none', async () => {
    sql.exec('DELETE FROM "user"');
    expect((await ask({ owners: ['p:user_ada'] })).body.owners).toEqual({
      'p:user_ada': 'unknown',
    });
  });

  it('is for a client with its secret, and reads up to 100 owners', async () => {
    expect((await ask({ owners: ['p:user_ada'] }, 'Basic nope')).status).toBe(401);
    for (const body of [{}, { owners: 'p:user_ada' }, { owners: [7] }])
      expect(await ask(body)).toEqual({ status: 400, body: { error: 'owners_required' } });
    const many = Array.from({ length: 101 }, (_, n) => `t:${n}`);
    expect(await ask({ owners: many })).toEqual({
      status: 400,
      body: { error: 'too_many_owners' },
    });
  });
});
