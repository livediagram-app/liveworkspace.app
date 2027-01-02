// A person's own space from end to end (liveworkspace/docs/specs/003-accounts/own-space.md), with accounts' and the
// index's own routes and databases wired to each other as their service bindings do: tokens are signed here with what
// accounts says is in them, so who may open a file is what a real request would find.
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import index from '../../../index/src/index';
import { clearFreshTeamsForTests } from '../../../index/src/fresh-teams';
import { testDb, type TestDb } from '../../../index/src/test-sqlite-d1';
import { handleAccountApi } from '../../src/account-api.ts';
import type { Auth } from '../../src/auth.ts';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import type { Env } from '../../src/env.ts';
import { noteGuestSeen, sweepIdleGuests, GUEST_IDLE_MS } from '../../src/guest-sweep.ts';
import { mergeGuestInto } from '../../src/guests.ts';
import { retryPendingPurges } from '../../src/index-purge.ts';
import { startNewAccount } from '../../src/new-account.ts';
import { callOwnSpace, type OwnSpaceCall } from '../../src/own-spaces/services.ts';
import { tellWaitingOwnSpaces } from '../../src/own-spaces/tell.ts';
import { writeProfile } from '../../src/profiles.ts';
import { teamsClaim } from '../../src/teams/reads.ts';
import {
  makeMissedSpaces,
  ownSpaceStatements,
  TOKENS_RUN_OUT_MS,
} from '../../src/teams/own-space.ts';
import { addUser, testD1 } from '../../src/test-d1.ts';

const BASE = 'https://liveworkspace.app';
const ISSUER = `${BASE}/api/auth`;
const AUDIENCE = 'https://liveplanner.app/api';
const START = Date.UTC(2027, 0, 10, 12);
const GUEST = 'guest_11111111-2222-4333-8444-555555555555';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada Byron', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea Lee', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
} as const;
type Who = keyof typeof PEOPLE;
const ADA = PEOPLE.ada.id;
const SPACE = `my_${ADA}`;

let signing: CryptoKey;
let jwk: JWK;
let grantKey: string;
beforeAll(async () => {
  const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  signing = pair.privateKey;
  jwk = { ...(await exportJWK(pair.publicKey)), kid: 'acc1', alg: 'EdDSA' };
  const grants = await generateKeyPair('ES256', { extractable: true });
  grantKey = JSON.stringify({ ...(await exportJWK(grants.privateKey)), kid: 'grant-1' });
});

let accounts: Env;
let sql: DatabaseSync;
let idx: TestDb;
let signedIn: Who;
let after: Promise<unknown>[];
let now: number;
/** Accounts' word to the index for real; media and subscription, which are not here, take it. */
let call: OwnSpaceCall;

const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
  handler: async () => Response.json({ active: false }),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;
const waitUntil = (promise: Promise<unknown>) => void after.push(promise);
const settle = async () => {
  while (after.length > 0) await Promise.all(after.splice(0));
};
const ctx = { waitUntil, passThroughOnException: () => {} } as unknown as ExecutionContext;

beforeEach(() => {
  now = START;
  vi.useFakeTimers({ now, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error', 'log'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
  clearFreshTeamsForTests();
  after = [];
  const d1 = testD1();
  sql = d1.sql;
  for (const person of Object.values(PEOPLE)) addUser(sql, person);
  idx = testDb({
    GRANT_SIGNING_KEY: grantKey,
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const request = new Request(input as Request, init);
        if (new URL(request.url).pathname.endsWith('/jwks')) return Response.json({ keys: [jwk] });
        return handleAccountApi(request, accounts, auth, waitUntil);
      },
    } as unknown as Fetcher,
  });
  accounts = {
    BASE_URL: BASE,
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'x'.repeat(40),
    INDEX_URL: `${BASE}/api/index`,
    INDEX_MERGE_KEY: 'merge-key',
    INDEX: {
      fetch: async (input: string, init?: RequestInit) =>
        index.fetch(new Request(input, init), idx.env, ctx),
    },
  } as unknown as Env;
  const real = callOwnSpace(accounts);
  call = async (service, op, who) => (service === 'index' ? real(service, op, who) : {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const later = (ms: number) => {
  now += ms;
  vi.setSystemTime(now);
};

/** One of accounts' routes, from the site. */
async function asks(who: Who, method: string, path: string, body?: unknown) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    accounts,
    auth,
    waitUntil,
  );
  await settle();
  return { status: res.status, body: (await res.json()) as Record<string, never> };
}

/** A token as accounts mints it this moment. */
async function token(who: Who | 'guest') {
  const guest = who === 'guest';
  return new SignJWT(
    guest ? { kind: 'guest' } : { teams: await teamsClaim(accounts.AUTH_DB, PEOPLE[who].id) },
  )
    .setProtectedHeader({ alg: 'EdDSA', kid: 'acc1' })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(guest ? GUEST : PEOPLE[who].id)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(signing);
}
async function opens(bearer: string, method: string, path: string, body?: unknown) {
  const res = await index.fetch(
    new Request(`${BASE}/api/index${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${bearer}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    idx.env,
    ctx,
  );
  await settle();
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const makes = async (who: Who | 'guest', input: Record<string, unknown> = {}) => {
  const res = await opens(await token(who), 'POST', '/items', { app: 'liveplanner', ...input });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.item.id as string;
};
const reads = async (who: Who | 'guest', id: string) =>
  (await opens(await token(who), 'GET', `/items/${id}`)).status;
const rowOf = (id: string) =>
  idx.sql.prepare('SELECT owner_id, team_id, scope FROM items WHERE id = ?').get(id);

/** An account's space is made, and nothing of theirs has moved yet. */
const makesSpace = (id: string = ADA) =>
  accounts.AUTH_DB.batch(
    ownSpaceStatements(accounts.AUTH_DB, id, `my_${id}`, {
      now,
      readyAt: now + TOKENS_RUN_OUT_MS,
      renamed: true,
    }),
  );
/** An account converted, start to finish. */
async function converts(id: string = ADA) {
  await makesSpace(id);
  later(TOKENS_RUN_OUT_MS + 1);
  expect(await tellWaitingOwnSpaces(accounts.AUTH_DB, call)).toEqual({ told: 1, waiting: 0 });
}
async function joins(who: Who, space: string, by: Who = 'ada', role = 'member') {
  const sent = await asks(by, 'POST', `/teams/${space}/members`, {
    email: PEOPLE[who].email,
    role,
  });
  expect(sent.status, JSON.stringify(sent.body)).toBeLessThan(300);
  expect((await asks(who, 'POST', `/invitations/${sent.body['id']}/accept`)).status).toBe(200);
}
const memberId = (who: Who, space: string) =>
  sql
    .prepare(`SELECT id FROM team_member WHERE teamId = ? AND userId = ? AND status = 'joined'`)
    .get(space, PEOPLE[who].id)?.['id'] as string;
const ownOf = async (who: Who) =>
  (await asks(who, 'GET', '/teams')).body['own'] as unknown as {
    id: string;
    name: string;
    role: string;
    memberCount: number;
    renamed: boolean;
  } | null;

describe('signing up', () => {
  const signUp = async (who: Who) => {
    await startNewAccount(accounts.AUTH_DB, PEOPLE[who], null);
    await tellWaitingOwnSpaces(accounts.AUTH_DB, call);
  };

  it('makes an ordinary space, named after them, them its first admin and nobody its owner', async () => {
    await signUp('ada');
    expect(await ownOf('ada')).toMatchObject({
      id: SPACE,
      name: 'Ada’s Space',
      role: 'admin',
      memberCount: 1,
      renamed: false,
    });
    // Told apart from the rest, so no list shows it twice, and first in a token.
    expect((await asks('ada', 'GET', '/teams')).body['teams']).toEqual([]);
    expect(await teamsClaim(accounts.AUTH_DB, ADA)).toEqual([
      { id: SPACE, name: 'Ada’s Space', role: 'admin', own: true },
    ]);
    const id = await makes('ada');
    expect(rowOf(id)).toEqual({ owner_id: ADA, team_id: SPACE, scope: `t:${SPACE}` });
    expect(await reads('ada', id)).toBe(200);
    expect(await reads('bea', id)).toBe(404);
  });

  it('is My Space until they give a first name, once, and never follows it after', async () => {
    sql.prepare(`UPDATE "user" SET name = '' WHERE id = ?`).run(ADA);
    await signUp('ada');
    expect((await ownOf('ada'))?.name).toBe('My Space');
    await writeProfile(accounts.AUTH_DB, ADA, { name: 'Ada Byron' });
    expect((await ownOf('ada'))?.name).toBe('Ada’s Space');
    await writeProfile(accounts.AUTH_DB, ADA, { name: 'Countess' });
    expect((await ownOf('ada'))?.name).toBe('Ada’s Space');
  });

  it('keeps a name an admin gave it before they had one', async () => {
    sql.prepare(`UPDATE "user" SET name = '' WHERE id = ?`).run(ADA);
    await signUp('ada');
    expect((await asks('ada', 'PATCH', `/teams/${SPACE}`, { name: 'Engines' })).status).toBe(200);
    await writeProfile(accounts.AUTH_DB, ADA, { name: 'Ada' });
    expect((await ownOf('ada'))?.name).toBe('Engines');
  });

  it('that couldn’t make it works meanwhile, and gets it from the cron once older tokens have run out', async () => {
    const old = await token('ada');
    const id = await makes('ada');
    later(60_000);
    // Everyone without one, whenever they signed up, and nobody twice.
    expect(await makeMissedSpaces(accounts.AUTH_DB)).toBe(3);
    expect(await makeMissedSpaces(accounts.AUTH_DB)).toBe(0);
    expect(await tellWaitingOwnSpaces(accounts.AUTH_DB, call)).toEqual({ told: 0, waiting: 0 });
    expect((await opens(old, 'GET', `/items/${id}`)).status).toBe(200);
    later(TOKENS_RUN_OUT_MS);
    expect(await tellWaitingOwnSpaces(accounts.AUTH_DB, call)).toEqual({ told: 3, waiting: 0 });
    expect(rowOf(id)).toMatchObject({ team_id: SPACE });
    expect(await reads('ada', id)).toBe(200);
  });
});

describe('converting', () => {
  it('keeps everyone in a My Work already shared as they were, and renames it for all of them', async () => {
    const id = await makes('ada');
    await asks('ada', 'POST', '/my-work/share', { accepted: true });
    await joins('bea', SPACE);
    expect(await reads('bea', id)).toBe(200);
    await converts();
    expect(await ownOf('ada')).toMatchObject({ name: 'Ada’s Space', renamed: true });
    expect((await asks('ada', 'POST', '/own-space/name-seen')).status).toBe(200);
    expect(await ownOf('ada')).toMatchObject({ renamed: false });
    for (const who of ['ada', 'bea'] as const) expect(await reads(who, id)).toBe(200);
    expect(await reads('cy', id)).toBe(404);
    expect((await asks('bea', 'GET', '/teams')).body['teams']).toMatchObject([
      { id: SPACE, name: 'Ada’s Space', role: 'member', memberCount: 2 },
    ]);
  });
});

describe('a space made for someone is as any other', () => {
  beforeEach(() => converts());

  it('is renamed, takes people and gives them roles, by any admin; its first has no more say than another', async () => {
    const id = await makes('ada');
    await joins('bea', SPACE, 'ada', 'admin');
    expect((await asks('bea', 'PATCH', `/teams/${SPACE}`, { name: 'Engines' })).status).toBe(200);
    expect((await ownOf('ada'))?.name).toBe('Engines');
    await writeProfile(accounts.AUTH_DB, ADA, { name: 'Countess' });
    expect((await ownOf('ada'))?.name).toBe('Engines');
    const hers = memberId('ada', SPACE);
    expect(
      (await asks('bea', 'PATCH', `/teams/${SPACE}/members/${hers}`, { role: 'member' })).status,
    ).toBe(200);
    expect(await ownOf('ada')).toMatchObject({ id: SPACE, role: 'member' });
    expect((await asks('ada', 'PATCH', `/teams/${SPACE}`, { name: 'Mine' })).status).toBe(403);
    // A member still opens everything in it.
    expect(await reads('ada', id)).toBe(200);
  });

  it('may have its first person removed: out at once, with a new empty space of their own', async () => {
    const id = await makes('ada');
    await joins('bea', SPACE, 'ada', 'admin');
    const hers = memberId('ada', SPACE);
    expect((await asks('bea', 'DELETE', `/teams/${SPACE}/members/${hers}`)).status).toBe(200);
    const own = await ownOf('ada');
    expect(own).toMatchObject({
      name: 'Ada’s Space',
      role: 'admin',
      memberCount: 1,
      renamed: false,
    });
    expect(own!.id).not.toBe(SPACE);
    expect(await reads('ada', id)).toBe(404);
    expect(await reads('bea', id)).toBe(200);
    const fresh = await makes('ada');
    expect(rowOf(fresh)).toMatchObject({ team_id: own!.id, scope: `t:${own!.id}` });
    expect(await reads('bea', fresh)).toBe(404);
    expect((await asks('ada', 'PATCH', `/teams/${SPACE}`, { name: 'x' })).status).toBe(404);
    // The new one is made for them too: in no organisation, whatever its id, and not to be deleted until every service
    // has heard of it (two of them are not here).
    const works = await asks('ada', 'POST', '/teams', { name: 'Works', organisation: 'Works Ltd' });
    const { organisationId } = works.body;
    for (const body of [{ name: 'Another Ltd' }, { organisationId }])
      await asks('ada', 'POST', `/teams/${own!.id}/organisation`, body);
    expect(sql.prepare('SELECT organisationId FROM team WHERE id = ?').get(own!.id)).toEqual({
      organisationId: null,
    });
    expect((await asks('ada', 'DELETE', `/teams/${own!.id}`)).body['error']).toBe(
      'own_space_not_ready',
    );
    expect((await asks('ada', 'GET', `/teams/${own!.id}/members`)).body['team']).toMatchObject({
      madeForPerson: true,
    });
    // Asked back in, it is a space they are in, and theirs is still theirs.
    await joins('ada', SPACE, 'bea');
    expect(await reads('ada', id)).toBe(200);
    expect((await ownOf('ada'))?.id).toBe(own!.id);
    expect((await asks('ada', 'GET', '/teams')).body['teams']).toMatchObject([
      { id: SPACE },
      { name: 'Works' },
    ]);
  });

  it('can’t be deleted or left by someone with no other; anyone else in it leaves', async () => {
    await joins('bea', SPACE, 'ada', 'admin');
    const refusal = async (who: Who, method: string, path: string, body?: unknown) => {
      const res = await asks(who, method, path, body);
      return [res.status, res.body['error']];
    };
    expect(await refusal('ada', 'DELETE', `/teams/${SPACE}`)).toEqual([409, 'last_space']);
    expect(
      await refusal('ada', 'DELETE', `/teams/${SPACE}/members/${memberId('ada', SPACE)}`),
    ).toEqual([409, 'last_space']);
    expect(
      (await asks('bea', 'DELETE', `/teams/${SPACE}/members/${memberId('bea', SPACE)}`)).status,
    ).toBe(200);
  });

  it('goes in no organisation, by any door', async () => {
    const made = await asks('ada', 'POST', '/teams', { name: 'Works', organisation: 'Works Ltd' });
    const organisationId = made.body['organisationId'];
    for (const [method, path, body] of [
      ['POST', `/teams/${SPACE}/organisation`, { name: 'Another' }],
      ['POST', `/teams/${SPACE}/organisation`, { organisationId }],
      ['POST', `/organisations/${organisationId}/teams`, { teamId: SPACE }],
      ['POST', `/organisations/${organisationId}/teams/${SPACE}`, {}],
    ] as const)
      expect(
        (await asks('ada', method, path, body)).status,
        `${method} ${path}`,
      ).toBeGreaterThanOrEqual(400);
    expect(sql.prepare('SELECT organisationId FROM team WHERE id = ?').get(SPACE)).toEqual({
      organisationId: null,
    });
  });

  it('takes no place of the fifty a token carries', async () => {
    const add = sql.prepare(
      `INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES (?, 'T', 1, 1, 1)`,
    );
    const join = sql.prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES (?, ?, ?, 'ada@example.com', 'member', 'joined', 1, 1, 1)`,
    );
    for (let i = 0; i < 50; i++) {
      const id = `a${String(i).padStart(2, '0')}`;
      add.run(id);
      join.run(`m${id}`, id, ADA);
    }
    const claim = await teamsClaim(accounts.AUTH_DB, ADA);
    expect(claim).toHaveLength(51);
    expect(claim[0]).toMatchObject({ id: SPACE, own: true });
    expect(claim.filter((t) => !t.own)).toHaveLength(50);
  });
});

describe('closing an account', () => {
  const closes = async (who: Who) => {
    await storeDeletionCode(accounts.AUTH_DB, PEOPLE[who].id, '123456');
    const res = await asks(who, 'POST', '/close', { code: '123456' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const items = () => idx.sql.prepare('SELECT id, owner_id, team_id FROM items').all();

  it('takes the space with every file when nobody else is in it, converted or not', async () => {
    await makes('ada');
    await closes('ada');
    expect(items()).toEqual([]);
    await makes('bea');
    await converts(PEOPLE.bea.id);
    await makes('bea');
    await closes('bea');
    expect(items()).toEqual([]);
    expect(sql.prepare('SELECT * FROM own_space').all()).toEqual([]);
  });

  it('leaves it to the others, the longest there running it', async () => {
    const id = await makes('ada');
    await converts();
    await joins('bea', SPACE);
    await closes('ada');
    expect(items()).toEqual([{ id, owner_id: 'deleted', team_id: SPACE }]);
    expect(await reads('bea', id)).toBe(200);
    expect((await asks('bea', 'GET', '/teams')).body['teams']).toMatchObject([
      { id: SPACE, role: 'admin' },
    ]);
  });

  it('between its space being made and its files moving takes them all the same', async () => {
    await makes('ada');
    await makesSpace();
    await closes('ada');
    expect(items()).toEqual([]);
    later(TOKENS_RUN_OUT_MS + 1);
    await tellWaitingOwnSpaces(accounts.AUTH_DB, call);
    expect(items()).toEqual([]);
  });
});

describe('a guest', () => {
  const merges = (who: Who) =>
    mergeGuestInto(
      {
        db: accounts.AUTH_DB,
        indexUrl: accounts.INDEX_URL,
        indexMergeKey: 'merge-key',
        indexService: accounts.INDEX,
      } as Parameters<typeof mergeGuestInto>[0],
      GUEST,
      PEOPLE[who].id,
    );
  const arrives = async () => {
    await noteGuestSeen(accounts.AUTH_DB, GUEST);
    await tellWaitingOwnSpaces(accounts.AUTH_DB, call);
  };

  it('has a space called My Work that nobody can be added to, by any request', async () => {
    await arrives();
    const id = await makes('guest');
    expect(rowOf(id)).toMatchObject({ team_id: `my_${GUEST}` });
    expect(sql.prepare('SELECT name, madeForPerson FROM team').all()).toEqual([
      { name: 'My Work', madeForPerson: 1 },
    ]);
    for (const [method, path, body] of [
      ['POST', 'members', { email: 'cy@example.com' }],
      ['POST', 'invite-link', {}],
      ['PATCH', '', { name: 'Mine' }],
      ['GET', 'members', undefined],
    ] as const)
      expect(
        (await asks('cy', method, `/teams/my_${GUEST}${path && `/${path}`}`, body)).status,
        path,
      ).toBe(404);
    expect(await reads('cy', id)).toBe(404);
  });

  it('who signs up keeps everything, in a space with their own name', async () => {
    await arrives();
    const id = await makes('guest');
    await startNewAccount(accounts.AUTH_DB, PEOPLE.ada, null);
    // The merge comes before the index has heard of the new space.
    expect(await merges('ada')).toBe(true);
    expect(await reads('ada', id)).toBe(200);
    await tellWaitingOwnSpaces(accounts.AUTH_DB, call);
    expect(rowOf(id)).toEqual({ owner_id: ADA, team_id: SPACE, scope: `t:${SPACE}` });
    expect(await reads('ada', id)).toBe(200);
    expect(await reads('guest', id)).toBe(404);
    expect(sql.prepare('SELECT id FROM team').all()).toEqual([{ id: SPACE }]);
  });

  it('who signs in while the account converts loses nothing', async () => {
    await arrives();
    const id = await makes('guest');
    await makesSpace();
    await merges('ada');
    expect(await reads('ada', id)).toBe(200);
    later(TOKENS_RUN_OUT_MS + 1);
    expect(await tellWaitingOwnSpaces(accounts.AUTH_DB, call)).toMatchObject({ told: 1 });
    expect(rowOf(id)).toMatchObject({ owner_id: ADA, team_id: SPACE });
    expect(await reads('ada', id)).toBe(200);
  });

  it('with work from before they had a space keeps it as they come back, and a merge that fails keeps their space', async () => {
    const id = await makes('guest');
    expect(rowOf(id)).toMatchObject({ team_id: null });
    await arrives();
    expect(rowOf(id)).toMatchObject({ team_id: `my_${GUEST}` });
    const real = accounts.INDEX;
    accounts.INDEX = {
      fetch: async () => new Response(null, { status: 503 }),
    } as unknown as Fetcher;
    expect(await merges('ada')).toBe(false);
    accounts.INDEX = real;
    expect(sql.prepare('SELECT id FROM team').all()).toEqual([{ id: `my_${GUEST}` }]);
    expect(await reads('guest', id)).toBe(200);
  });

  it('who never comes back leaves nothing', async () => {
    await arrives();
    await makes('guest');
    later(GUEST_IDLE_MS + 1);
    await sweepIdleGuests(accounts.AUTH_DB);
    await retryPendingPurges(accounts.AUTH_DB, {
      indexUrl: accounts.INDEX_URL,
      indexService: accounts.INDEX,
      indexKey: 'merge-key',
    });
    await settle();
    expect(idx.sql.prepare('SELECT * FROM items').all()).toEqual([]);
    for (const table of ['team', 'own_space', 'guest_seen'])
      expect(sql.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
  });
});
