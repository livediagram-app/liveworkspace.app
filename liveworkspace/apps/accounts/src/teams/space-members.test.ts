// Who a space may hold, and a My Work with other people in it, through the account API as the pages call it
// (liveworkspace/docs/specs/019-subscription/subscription.md "Tiers and limits"; accounts.md "Sharing My Work"). The
// subscription service is a stand-in behind the binding: `plans` is what it says of each payer.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  forgetEntitlementsForTests,
  freeEntitlement,
  limitsFor,
  type OwnerScope,
} from '@liveworkspace/subscription';
import { handleAccountApi } from '../account-api.ts';
import { SPACE_MEMBERS_MAX } from '../account-api/index-door.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { teamMemberCounts } from '../notify.ts';
import { organisationBilling } from '../organisations/reads.ts';
import { writeProfile } from '../profiles.ts';
import { readyToClose } from '../own-spaces/settle.ts';
import { isOwnSpaceUnsettled, leaveAllTeams, teamsClaim } from '../teams.ts';
import { addUser, testD1 } from '../test-d1.ts';

const BASE = 'https://liveworkspace.app';
const people = ['ada', 'bea', 'cy', 'dee', 'eli', 'fay', 'gus'] as const;
type Name = (typeof people)[number];
const idOf = (name: Name) => `user_${name}`;
const mailOf = (name: Name) => `${name}@example.com`;
const MY_WORK = `my_${idOf('ada')}`;

let db: D1Database;
let sql: DatabaseSync;
let env: Env;
let plans: Record<string, 'free' | 'pro' | 'down'>;
let organisations: Record<string, { covered: boolean; all: boolean } | 'down'>;
let asked: string[];
// Each test's service has an address of its own: what an isolate knows of one that was down is kept by address.
let made = 0;

const service = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.pathname.endsWith('/internal/organisation')) {
    const { organisation } = JSON.parse(String(init?.body)) as { organisation: string };
    asked.push(organisation);
    const answer = organisations[organisation] ?? { covered: false, all: false };
    if (answer === 'down') return new Response(null, { status: 503 });
    if (answer.covered)
      for (const row of sql
        .prepare('SELECT id FROM team WHERE organisationId = ?')
        .all(organisation.slice(2)))
        plans[`t:${row.id}`] = 'pro';
    return Response.json(answer);
  }
  const { owner } = JSON.parse(String(init?.body)) as { owner: OwnerScope };
  asked.push(owner);
  const plan = plans[owner] ?? 'free';
  if (plan === 'down') return new Response(null, { status: 503 });
  return Response.json(
    plan === 'free'
      ? freeEntitlement(owner)
      : { owner, tier: 'pro', seats: 5, limits: limitsFor('pro', 5) },
  );
};

beforeEach(() => {
  forgetEntitlementsForTests();
  ({ db, sql } = testD1());
  for (const name of people)
    addUser(sql, {
      id: idOf(name),
      email: mailOf(name),
      name: name[0]!.toUpperCase() + name.slice(1),
    });
  plans = {};
  organisations = {};
  asked = [];
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    EMAIL: { send: async () => ({ messageId: 'm' }) } as unknown as SendEmail,
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    PRO_ENABLED: 'true',
    SUBSCRIPTION_KEY: 'key',
    SUBSCRIPTION_URL: `https://subscription${made++}.test/api/subscription`,
    SUBSCRIPTION: { fetch: service } as unknown as Fetcher,
  } as unknown as Env;
});

async function as(name: Name, method: string, path: string, body?: unknown) {
  const auth = {
    api: {
      getSession: async () => ({
        user: { id: idOf(name), name, email: mailOf(name), emailVerified: true },
        session: {},
      }),
    },
  } as unknown as Auth;
  const response = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
    auth,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, body: (await response.json()) as any };
}

const invite = (by: Name, teamId: string, who: Name, role = 'member') =>
  as(by, 'POST', `/teams/${teamId}/members`, { email: mailOf(who), role });

async function join(by: Name, teamId: string, who: Name, role = 'member'): Promise<string> {
  const invited = await invite(by, teamId, who, role);
  expect(invited.status).toBe(201);
  const accepted = await as(who, 'POST', `/invitations/${invited.body.id}/accept`);
  expect(accepted.status).toBe(200);
  return invited.body.id;
}

async function space(name = 'Design'): Promise<string> {
  const made = await as('ada', 'POST', '/teams', { name });
  expect(made.status).toBe(201);
  return made.body.id;
}

/** Fills a space with people straight into the table, as it held them before the limit was 5. */
function fill(teamId: string, count: number, status = 'joined') {
  for (let i = 0; i < count; i++) {
    const id = `user_x${teamId.slice(-4)}${i}`;
    addUser(sql, { id, email: `${id}@example.com` });
    sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev,
           declineTokenHashes, clockStartedAt)
         VALUES (?, ?, ?, ?, 'member', ?, NULL, 1, 1, 1, '', NULL)`,
      )
      .run(`m-${id}`, teamId, status === 'joined' ? id : null, `${id}@example.com`, status);
  }
}

const linkOf = async (teamId: string, by: Name = 'ada') => {
  const made = await as(by, 'POST', `/teams/${teamId}/invite-link`);
  expect(made.status).toBeLessThan(300);
  return new URL(made.body.url).searchParams.get('token')!;
};
const joinLink = (who: Name, token: string) => as(who, 'POST', `/join/${token}`);
const joined = (teamId: string) =>
  (
    sql
      .prepare("SELECT COUNT(*) AS n FROM team_member WHERE teamId = ? AND status = 'joined'")
      .get(teamId) as { n: number }
  ).n;

const FULL = { status: 409, body: { error: 'member_limit_reached', limit: 5 } };

describe('how many people a space holds', () => {
  it('is 5 on Free, an open invitation counted, and asks nothing below it', async () => {
    const id = await space();
    for (const who of ['bea', 'cy'] as const) await join('ada', id, who);
    expect((await invite('ada', id, 'dee')).status).toBe(201);
    expect((await invite('ada', id, 'eli')).status).toBe(201);
    expect(asked).toEqual([]);
    expect(await invite('ada', id, 'fay')).toEqual(FULL);
    expect(asked).toContain(`t:${id}`);
    // Someone already asked still gets in: they were counted.
    const waiting = await as('dee', 'GET', '/teams');
    const accepted = await as(
      'dee',
      'POST',
      `/invitations/${waiting.body.invitations[0].id}/accept`,
    );
    expect(accepted.status).toBe(200);
  });

  it('refuses a sixth by the join link too', async () => {
    const id = await space();
    const token = await linkOf(id);
    for (const who of ['bea', 'cy', 'dee', 'eli'] as const)
      expect((await joinLink(who, token)).status).toBe(200);
    expect(await joinLink('fay', token)).toEqual(FULL);
    expect(joined(id)).toBe(5);
  });

  it('refuses a sixth from its organisation', async () => {
    const made = await as('bea', 'POST', '/teams', { name: 'Hers', organisation: 'Acme' });
    const id = made.body.id;
    fill(id, 4);
    const org = (
      sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(id) as { o: string }
    ).o;
    sql
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .run(org, idOf('ada'));
    expect(await as('ada', 'POST', `/organisations/${org}/teams/${id}/join`)).toEqual(FULL);
    const rows = [{ row: 2, email: mailOf('cy'), team: 'Hers', role: 'member' }];
    const checked = await as('ada', 'POST', `/organisations/${org}/import`, { rows, check: true });
    expect(checked.body.rows[0]).toMatchObject({ outcome: 'skip', reason: 'team_full' });
    // Paid for by its organisation, the same space has no limit, though its own plan was read as Free a moment ago.
    organisations[`o:${org}`] = { covered: true, all: true };
    expect((await as('ada', 'POST', `/organisations/${org}/teams/${id}/join`)).status).toBe(200);
    organisations[`o:${org}`] = 'down';
    plans[`t:${id}`] = 'down';
    forgetEntitlementsForTests();
    const unknown = await as('ada', 'POST', `/organisations/${org}/import`, { rows, check: true });
    expect(unknown).toEqual({ status: 503, body: { error: 'plan_unavailable' } });
  });

  it('is unlimited on Pro, past the 200 every space once had', async () => {
    const id = await space();
    plans[`t:${id}`] = 'pro';
    fill(id, 204);
    expect((await invite('ada', id, 'bea')).status).toBe(201);
    expect((await joinLink('cy', await linkOf(id))).status).toBe(200);
    expect(joined(id)).toBe(206);
    expect(await teamMemberCounts(db, [id])).toEqual({ [id]: 206 });
  });

  it('counts and knows everyone in a very large space, past where the Courses tab stops counting', async () => {
    const made = await as('ada', 'POST', '/teams', { name: 'Huge', organisation: 'Acme' });
    const id = made.body.id;
    fill(id, SPACE_MEMBERS_MAX + 50);
    expect(await teamMemberCounts(db, [id])).toEqual({ [id]: SPACE_MEMBERS_MAX + 51 });
    const org = (
      sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(id) as { o: string }
    ).o;
    expect(await organisationBilling(db, org, 'all')).toMatchObject({
      seats: SPACE_MEMBERS_MAX + 51,
      teams: [{ id, members: SPACE_MEMBERS_MAX + 51 }],
    });
    const last = `user_x${id.slice(-4)}${SPACE_MEMBERS_MAX + 49}`;
    expect(await teamsClaim(db, last)).toMatchObject([{ id }]);
  });

  it('imports past 5 only into a space on Pro, a new one included', async () => {
    const made = await as('ada', 'POST', '/teams', { name: 'Ours', organisation: 'Acme' });
    const org = (
      sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(made.body.id) as {
        o: string;
      }
    ).o;
    const rows = Array.from({ length: 14 }, (_, i) => ({
      row: i + 2,
      email: `p${i}@example.com`,
      team: i < 7 ? 'Ours' : 'New',
      role: 'member',
    }));
    const go = (check: boolean) =>
      as('ada', 'POST', `/organisations/${org}/import`, { rows, check, createMissingTeams: true });
    // The space holds Ada already, so 4 more; a new one holds 5.
    expect((await go(true)).body.counts).toMatchObject({ add: 9, skipped: 5 });
    organisations[`o:${org}`] = 'down';
    expect((await go(true)).status).toBe(503);
    organisations[`o:${org}`] = { covered: true, all: true };
    const done = await go(false);
    expect(done.body).toMatchObject({ counts: { add: 14, skipped: 0 }, failedTeams: [] });
  });

  it('lets people in the moment a space goes Pro', async () => {
    const id = await space();
    fill(id, 4);
    expect(await invite('ada', id, 'bea')).toEqual(FULL);
    plans[`t:${id}`] = 'pro';
    expect((await invite('ada', id, 'bea')).status).toBe(201);
  });

  it('keeps everyone in a space over 5 on Free, and takes nobody else, a waiting invitation included', async () => {
    const id = await space();
    plans[`t:${id}`] = 'pro';
    fill(id, 7);
    const waiting = (await invite('ada', id, 'bea')).body.id;
    plans[`t:${id}`] = 'free';
    forgetEntitlementsForTests();
    expect(await invite('ada', id, 'cy')).toEqual(FULL);
    expect(await as('bea', 'POST', `/invitations/${waiting}/accept`)).toEqual(FULL);
    expect(await joinLink('bea', await linkOf(id))).toEqual(FULL);
    expect(joined(id)).toBe(8);
    // Back on Pro, the same invitation still stands.
    plans[`t:${id}`] = 'pro';
    expect((await as('bea', 'POST', `/invitations/${waiting}/accept`)).status).toBe(200);
  });

  it('says so when nobody can say what plan it is on, and never guesses', async () => {
    const id = await space();
    fill(id, 4);
    plans[`t:${id}`] = 'down';
    expect(await invite('ada', id, 'bea')).toEqual({
      status: 503,
      body: { error: 'plan_unavailable' },
    });
    expect(joined(id)).toBe(5);
  });

  it('is 200 where there is no Pro', async () => {
    env.PRO_ENABLED = 'false';
    const id = await space();
    fill(id, 198);
    expect((await invite('ada', id, 'bea')).status).toBe(201);
    expect((await invite('ada', id, 'cy')).body).toEqual({
      error: 'member_limit_reached',
      limit: 200,
    });
    expect(asked).toEqual([]);
  });
});

const share = (body: unknown = { accepted: true }) => as('ada', 'POST', '/my-work/share', body);

describe('sharing My Work', () => {
  it('adds nobody before its owner accepts the warning', async () => {
    expect((await as('ada', 'GET', '/teams')).body.myWork).toBeNull();
    expect(await invite('ada', MY_WORK, 'bea')).toEqual({
      status: 409,
      body: { error: 'my_work_not_shared' },
    });
    expect((await as('ada', 'POST', `/teams/${MY_WORK}/invite-link`)).status).toBe(409);
    for (const body of [{}, { accepted: false }, { accepted: 'true' }, { accepted: 1 }])
      expect(await share(body)).toEqual({
        status: 400,
        body: { error: 'warning_not_accepted' },
      });
    expect(sql.prepare('SELECT COUNT(*) AS n FROM team').get()).toEqual({ n: 0 });
    // Nor can anybody else share it, or learn whether it is shared.
    expect((await invite('bea', MY_WORK, 'cy')).status).toBe(404);
    expect((await as('bea', 'GET', `/teams/${MY_WORK}/members`)).status).toBe(404);
  });

  it('is asked of its owner once, then takes people as any space does', async () => {
    expect(await share()).toEqual({ status: 200, body: { id: MY_WORK, members: 1, invited: 0 } });
    expect((await share()).body.members).toBe(1);
    await join('ada', MY_WORK, 'bea');
    await invite('ada', MY_WORK, 'cy');
    const mine = (await as('ada', 'GET', '/teams')).body;
    expect(mine.myWork).toEqual({ id: MY_WORK, members: 2, invited: 1 });
    expect(mine.teams).toEqual([]);
    const hers = (await as('bea', 'GET', '/teams')).body;
    expect(hers.myWork).toBeNull();
    expect(hers.teams).toMatchObject([
      {
        id: MY_WORK,
        name: 'Ada’s My Work',
        role: 'member',
        myWorkOf: { id: idOf('ada'), name: 'Ada' },
      },
    ]);
    // The token names it for the person in it, never for its owner, whose own work it is.
    expect(await teamsClaim(db, idOf('ada'))).toEqual([]);
    expect(await teamsClaim(db, idOf('bea'))).toMatchObject([{ id: MY_WORK, role: 'member' }]);
    // Logged once, for the audit log.
    expect(
      sql
        .prepare("SELECT COUNT(*) AS n FROM index_events_outbox WHERE id LIKE 'my_work_shared:%'")
        .get(),
    ).toEqual({ n: 1 });
  });

  it('holds 5 on Free and any number on Pro, by its owner’s own plan', async () => {
    await share();
    for (const who of ['bea', 'cy', 'dee', 'eli'] as const) await join('ada', MY_WORK, who);
    expect(await invite('ada', MY_WORK, 'fay')).toEqual(FULL);
    expect(asked).toContain(`t:my_${idOf('ada')}`);
    plans[`t:my_${idOf('ada')}`] = 'pro';
    expect((await invite('ada', MY_WORK, 'fay')).status).toBe(201);
  });

  it('keeps its owner its admin, whoever asks', async () => {
    await share();
    await join('ada', MY_WORK, 'bea', 'admin');
    const members = (await as('bea', 'GET', `/teams/${MY_WORK}/members`)).body.members;
    const owner = members.find((m: { email: string }) => m.email === mailOf('ada')).id;
    const refused = { status: 409, body: { error: 'owner_of_my_work' } };
    for (const who of ['ada', 'bea'] as const) {
      expect(await as(who, 'DELETE', `/teams/${MY_WORK}/members/${owner}`)).toEqual(refused);
      expect(
        await as(who, 'PATCH', `/teams/${MY_WORK}/members/${owner}`, { role: 'member' }),
      ).toEqual(refused);
    }
  });

  it('lets admins run its people, members only see them, and nobody outside see anything', async () => {
    await share();
    const bea = await join('ada', MY_WORK, 'bea');
    const cy = await join('ada', MY_WORK, 'cy');
    expect((await as('bea', 'GET', `/teams/${MY_WORK}/members`)).status).toBe(200);
    expect((await invite('bea', MY_WORK, 'dee')).status).toBe(403);
    expect((await as('bea', 'DELETE', `/teams/${MY_WORK}/members/${cy}`)).status).toBe(403);
    expect((await as('dee', 'GET', `/teams/${MY_WORK}/members`)).status).toBe(404);
    expect((await as('dee', 'DELETE', `/teams/${MY_WORK}/members/${cy}`)).status).toBe(404);
    // Made an admin, she can.
    await as('ada', 'PATCH', `/teams/${MY_WORK}/members/${bea}`, { role: 'admin' });
    expect((await as('bea', 'DELETE', `/teams/${MY_WORK}/members/${cy}`)).status).toBe(200);
    // Removed, there is nothing of it left for them.
    expect((await as('cy', 'GET', `/teams/${MY_WORK}/members`)).status).toBe(404);
    expect((await as('cy', 'GET', '/teams')).body.teams).toEqual([]);
    expect(await teamsClaim(db, idOf('cy'))).toEqual([]);
  });

  it('has no name, logo, kit, AI switch or organisation of its own to change, and can’t be deleted', async () => {
    await share();
    await join('ada', MY_WORK, 'bea', 'admin');
    const fixed = { status: 409, body: { error: 'my_work_fixed' } };
    for (const [method, path] of [
      ['PATCH', ''],
      ['DELETE', ''],
      ['PUT', '/logo'],
      ['PUT', '/organisation'],
      ['PUT', '/ai-off'],
      ['PUT', '/brand-kit'],
    ] as const) {
      for (const who of ['ada', 'bea'] as const)
        expect(await as(who, method, `/teams/${MY_WORK}${path}`, { name: 'X' })).toEqual(fixed);
      expect((await as('cy', method, `/teams/${MY_WORK}${path}`, { name: 'X' })).status).toBe(404);
    }
  });

  it('never joins an organisation, by any door', async () => {
    await share();
    const made = await as('ada', 'POST', '/teams', { name: 'Ours', organisation: 'Acme' });
    const org = (
      sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(made.body.id) as {
        o: string;
      }
    ).o;
    for (const [path, body] of [
      [`/organisations/${org}/teams`, { teamId: MY_WORK }],
      [`/organisations/${org}/requests`, { kind: 'add_team', teamId: MY_WORK }],
    ] as const)
      expect((await as('ada', 'POST', path, body)).status).toBeGreaterThanOrEqual(400);
    expect(sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(MY_WORK)).toEqual({
      o: null,
    });
  });

  it('is called by its owner’s name now', async () => {
    await share();
    await join('ada', MY_WORK, 'bea');
    await writeProfile(db, idOf('ada'), { name: 'Ada Lovelace' });
    expect((await as('bea', 'GET', '/teams')).body.teams[0]).toMatchObject({
      name: 'Ada Lovelace’s My Work',
      myWorkOf: { name: 'Ada Lovelace' },
    });
  });

  it('is made an ordinary space before its owner’s account leaves it to the others', async () => {
    await share();
    await join('ada', MY_WORK, 'bea');
    const refused = await leaveAllTeams(db, idOf('ada')).catch((error: unknown) => error);
    expect(isOwnSpaceUnsettled(refused)).toBe(true);
    expect((await as('bea', 'GET', '/teams')).body.teams).toHaveLength(1);
    expect(await readyToClose(db, async () => ({}), idOf('ada'))).toBe(true);
    expect(await leaveAllTeams(db, idOf('ada'))).toEqual([]);
    expect((await as('bea', 'GET', '/teams')).body.teams).toMatchObject([
      { id: MY_WORK, role: 'admin' },
    ]);
  });

  it('does not count among the 50 spaces its owner may be in, and counts one person before it is shared', async () => {
    expect(await teamMemberCounts(db, [MY_WORK, 'nope'])).toEqual({ [MY_WORK]: 1 });
    await share();
    for (let i = 0; i < 50; i++)
      expect((await as('ada', 'POST', '/teams', { name: `S${i}` })).status).toBe(201);
    expect((await as('ada', 'POST', '/teams', { name: 'One more' })).status).toBe(409);
  });
});
