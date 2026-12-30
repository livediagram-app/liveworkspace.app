import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MeResponse,
  OrganisationBilling,
  OwnerScope,
  RedirectResponse,
} from '@liveworkspace/subscription';
import type { Env } from './env';
import { syncOrganisation } from './organisations';
import { sweepSubscriptions } from './sweep';
import { readSubscription } from './subscriptions/store';
import { asApp, call, DAY, fromPage, signer, subscribe, type Signer } from './test-kit';
import { testDb, type TestDb } from './test-sqlite-d1';

// Organisations pay for their teams (liveworkspace/docs/specs/019-subscription/subscription.md "Organisations"), by
// role: an organisation's admin (Ada) runs its billing; an organisation's member (Dee) and a team's admin who is not
// the organisation's (Bea) are refused it; a team's admin (Bea) and member (Cy) of a covered team see it paid by the
// organisation, with no billing of their own.

const NOW = Date.UTC(2026, 11, 11, 12);
const BACK = 'http://localhost:3200/plan/abc';
const ORG = 'org_north';

type Model = {
  name: string;
  admins: string[];
  teams: { id: string; name: string; people: string[] }[];
};

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let db: TestDb;
let model: Record<string, Model>;
let events: { organisationId: string; actorId: string | null; change: string }[];
let accountsDown: boolean;

// Accounts, as the subscription service asks it: the token keys, `organisations/read` worked out from `model` (each
// person counted once, under the first covered team by name), `organisations/event` kept in `events`.
function accounts(): Pick<Env, 'ACCOUNTS' | 'ACCOUNTS_CLIENT_ID' | 'ACCOUNTS_CLIENT_SECRET'> {
  return {
    ACCOUNTS_CLIENT_ID: 'client-1',
    ACCOUNTS_CLIENT_SECRET: 'secret-1',
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.endsWith('/organisations/event')) {
          events.push(JSON.parse(String(init?.body)));
          return Response.json({ ok: true });
        }
        // A team's people, and the teams an account reaches as its organisation's admin, from `model`: the first
        // person of each team is its admin.
        if (url.endsWith('/teams/members')) {
          const { teamId } = JSON.parse(String(init?.body)) as { teamId: string };
          const team = Object.values(model)
            .flatMap((org) => org.teams)
            .find((t) => t.id === teamId);
          if (!team) return Response.json({ error: 'not_found' }, { status: 404 });
          return Response.json({
            team: { id: team.id, name: team.name },
            members: team.people.map((userId, at) => ({
              id: `m${at}`,
              userId,
              email: `${userId}@example.com`,
              name: null,
              role: at === 0 ? 'admin' : 'member',
              status: 'joined',
            })),
          });
        }
        if (url.endsWith('/teams/of')) {
          if (accountsDown) return new Response(null, { status: 503 });
          const { userId } = JSON.parse(String(init?.body)) as { userId: string };
          const teams = Object.values(model).flatMap((org) =>
            org.admins.includes(userId)
              ? org.teams.map((t) => ({
                  id: t.id,
                  name: t.name,
                  role: 'admin',
                  ...(t.people.includes(userId) ? {} : { via: 'organisation' }),
                }))
              : [],
          );
          return Response.json({ teams });
        }
        if (!url.endsWith('/organisations/read')) return keys.env.ACCOUNTS!.fetch(input, init);
        if (accountsDown) return new Response(null, { status: 503 });
        const { organisationId, covered } = JSON.parse(String(init?.body)) as {
          organisationId: string;
          covered: 'all' | string[];
        };
        const org = model[organisationId];
        if (!org) return Response.json({ error: 'not_found' }, { status: 404 });
        const counted = new Set<string>();
        const teams = [...org.teams]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((team) => {
            let seats = 0;
            if (covered === 'all' || covered.includes(team.id)) {
              for (const person of team.people) {
                if (counted.has(person)) continue;
                counted.add(person);
                seats++;
              }
            }
            return { id: team.id, name: team.name, members: team.people.length, seats };
          });
        return Response.json({
          organisation: { id: organisationId, name: org.name },
          admins: org.admins,
          teams,
          seats: counted.size,
        });
      },
    },
  };
}

const token = (who: string, teams: { id: string; name: string; role: string }[] = []) =>
  keys.token(who, { email: `${who}@example.com`, teams });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  events = [];
  accountsDown = false;
  model = {
    [ORG]: {
      name: 'Northwind',
      admins: ['user_ada'],
      teams: [
        // Ada and Bea are in both Design and Engineering: each counts once.
        { id: 'team_design', name: 'Design', people: ['user_ada', 'user_bea', 'user_cy'] },
        { id: 'team_eng', name: 'Engineering', people: ['user_ada', 'user_bea', 'user_fay'] },
        { id: 'team_support', name: 'Support', people: ['user_dee'] },
      ],
    },
  };
  db = testDb({ ...keys.env, ...accounts() });
});
afterEach(() => vi.useRealTimers());

async function as<T>(who: string, path: string, body?: unknown, env: Env = db.env) {
  const res = await call(env, path, fromPage(await token(who), body));
  return { status: res.status, body: (await res.json()) as T & { error?: string } };
}

/** The organisation subscribes through the mock checkout, as its admin. */
async function subscribeOrganisation(): Promise<void> {
  const started = await as<RedirectResponse>('user_ada', '/checkout', {
    owner: `o:${ORG}`,
    returnTo: BACK,
  });
  expect(started.status).toBe(200);
  const session = new URL(started.body.url).searchParams.get('session')!;
  const paid = await call(db.env, `/mock/checkout/${session}`, {
    method: 'POST',
    body: JSON.stringify({ action: 'pay' }),
    headers: { 'Content-Type': 'application/json' },
  });
  expect(paid.status).toBe(200);
}

const row = (owner: string) => readSubscription(db.env.SUBSCRIPTION_DB, owner as OwnerScope);

describe("an organisation's billing", () => {
  it('is for its admins alone, whatever else they are', async () => {
    expect((await as('user_ada', `/organisation?id=${ORG}`)).status).toBe(200);
    // An organisation's member, a team's admin, a team's member, and someone outside it.
    for (const who of ['user_dee', 'user_bea', 'user_cy', 'user_zed']) {
      expect((await as(who, `/organisation?id=${ORG}`)).body.error).toBe('not_organisation_admin');
      expect(
        (await as(who, '/organisation/coverage', { organisation: ORG, all: false })).body.error,
      ).toBe('not_organisation_admin');
      expect((await as(who, '/checkout', { owner: `o:${ORG}`, returnTo: BACK })).body.error).toBe(
        'not_organisation_admin',
      );
    }
    expect((await as('user_ada', '/organisation?id=org_none')).status).toBe(404);
  });

  it("is refused while accounts can't say who its admins are, never let through", async () => {
    accountsDown = true;
    const read = await as('user_ada', `/organisation?id=${ORG}`);
    expect(read.status).toBe(503);
    expect(read.body.error).toBe('accounts_unavailable');
  });

  it('counts each person once across the teams it covers, per team and in all', async () => {
    const { body } = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(body).toMatchObject({ name: 'Northwind', allTeams: true, tier: 'free', seats: 5 });
    expect(body.teams.map((t) => [t.name, t.members, t.seats, t.chosen])).toEqual([
      ['Design', 3, 3, true],
      ['Engineering', 3, 1, true],
      ['Support', 1, 1, true],
    ]);
    expect(body.amount).toBe(body.seats * body.unitAmount);
  });

  for (const people of [1, 2]) {
    it(`charges an organisation of ${people} for ${people}, each person once, with no minimum`, async () => {
      const everyone = ['user_ada', 'user_bea'].slice(0, people);
      model[ORG]!.teams = [
        { id: 'team_design', name: 'Design', people: everyone },
        { id: 'team_eng', name: 'Engineering', people: everyone },
      ];
      const before = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
      expect(before.body).toMatchObject({ seats: people, unitAmount: 6, amount: 6 * people });
      await subscribeOrganisation();
      expect(await row(`o:${ORG}`)).toMatchObject({ seats: people, unit_amount: 6 });
      // Each covered team pools its own members, as a team that pays itself does.
      expect(await row('t:team_eng')).toMatchObject({ seats: people });
      const paid = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
      expect(paid.body).toMatchObject({ tier: 'pro', seats: people, amount: 6 * people });
      expect(paid.body.teams.map((t) => t.seats)).toEqual([people, 0]);
      // Kept by the sweep, which takes it back down to one when the rest leave.
      await sweepSubscriptions(db.env, NOW + 60 * 60 * 1000);
      expect((await row(`o:${ORG}`))?.seats).toBe(people);
      for (const team of model[ORG]!.teams) team.people = ['user_ada'];
      await sweepSubscriptions(db.env, NOW + 2 * 60 * 60 * 1000);
      expect((await row(`o:${ORG}`))?.seats).toBe(1);
    });
  }

  it('is Pro still on the row it had before the two tiers', async () => {
    await subscribe(db.env, `o:${ORG}` as OwnerScope, NOW, { tier: 'team' as never, seats: 5 });
    const { body } = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(body).toMatchObject({ tier: 'pro', seats: 5, amount: 30 });
    await syncOrganisation(db.env, ORG, NOW);
    expect(await row('t:team_design')).toMatchObject({ tier: 'pro', state: 'active' });
  });

  it('reports no team covered before it subscribes, every one once it does, and none once that ends', async () => {
    // Work Tracker 1754: All teams is the choice from the start, but it is not Pro until the organisation pays.
    const before = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(before.body.tier).toBe('free');
    expect(before.body.teams.map((t) => [t.chosen, t.covered])).toEqual([
      [true, false],
      [true, false],
      [true, false],
    ]);
    await subscribeOrganisation();
    const during = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(during.body.tier).toBe('pro');
    expect(during.body.teams.every((t) => t.chosen && t.covered)).toBe(true);
    // Its subscription over (cancelled, its period passed), every team is Free again, and reads so.
    db.sql
      .prepare(
        `UPDATE subscriptions SET state = 'cancelling', cancel_at_period_end = 1 WHERE owner = ?`,
      )
      .run(`o:${ORG}`);
    vi.setSystemTime(NOW + 60 * DAY);
    const after = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(after.body.tier).toBe('free');
    expect(after.body.state).toBe('ended');
    expect(after.body.teams.map((t) => [t.chosen, t.covered])).toEqual([
      [true, false],
      [true, false],
      [true, false],
    ]);
  });

  it('keeps a team that pays itself "Pays itself" whether or not the organisation subscribes', async () => {
    await subscribe(db.env, 't:team_support', NOW - DAY, { period_end: NOW + 20 * DAY });
    const before = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(before.body.teams.find((t) => t.teamId === 'team_support')).toMatchObject({
      paysItself: true,
      covered: false,
    });
    // The team's own row still gives its limits: the organisation's choice never touched it.
    expect(await row('t:team_support')).toMatchObject({ provider: 'mock', state: 'active' });
  });

  it('subscribes once, and every team it covers is Pro, paid by it', async () => {
    await subscribeOrganisation();
    expect(await row(`o:${ORG}`)).toMatchObject({
      tier: 'pro',
      seats: 5,
      unit_amount: 6,
      provider: 'mock',
    });
    for (const id of ['team_design', 'team_eng', 'team_support']) {
      expect(await row(`t:${id}`)).toMatchObject({
        tier: 'pro',
        state: 'active',
        provider: 'organisation',
        provider_ref: `o:${ORG}`,
      });
    }
    expect(events).toContainEqual({
      organisationId: ORG,
      actorId: 'user_ada',
      change: 'subscribed',
    });
    // Design's member sees it paid by the organisation; its admin has no checkout or portal of its own.
    const me = await as<MeResponse>('user_cy', '/me', undefined);
    expect(me.status).toBe(200);
    const bea = [{ id: 'team_design', name: 'Design', role: 'admin' }];
    const beaMe = await call(db.env, '/me', fromPage(await token('user_bea', bea)));
    const design = ((await beaMe.json()) as MeResponse).teams[0]!;
    expect(design).toMatchObject({ tier: 'pro', paidBy: ORG });
    for (const path of ['/checkout', '/portal']) {
      const res = await call(
        db.env,
        path,
        fromPage(await token('user_bea', bea), { owner: 't:team_design', returnTo: BACK }),
      );
      expect(res.status, path).toBe(409);
      expect(((await res.json()) as { error: string }).error).toBe('paid_by_organisation');
    }
  });

  it('pays for the chosen teams only, ends a team switched off at once, and counts seats again', async () => {
    await subscribeOrganisation();
    const off = await as<OrganisationBilling>('user_ada', '/organisation/coverage', {
      organisation: ORG,
      team: 'team_support',
      on: false,
    });
    expect(off.body.allTeams).toBe(false);
    expect(off.body.teams.find((t) => t.teamId === 'team_support')).toMatchObject({
      chosen: false,
      covered: false,
    });
    expect(off.body.teams.find((t) => t.teamId === 'team_design')).toMatchObject({
      chosen: true,
      covered: true,
    });
    expect(await row('t:team_support')).toMatchObject({ state: 'ended' });
    expect(await row('t:team_design')).toMatchObject({ state: 'active' });
    expect((await row(`o:${ORG}`))?.seats).toBe(4);
    expect(events.map((e) => e.change)).toContain('team_off');
    // A new team under Chosen teams waits to be switched on.
    model[ORG]!.teams.push({ id: 'team_new', name: 'New', people: ['user_gus'] });
    await syncOrganisation(db.env, ORG, Date.now());
    expect(await row('t:team_new')).toBeNull();
    // Back to All teams: the new team, and Support, are covered.
    await as('user_ada', '/organisation/coverage', { organisation: ORG, all: true });
    expect(await row('t:team_new')).toMatchObject({ state: 'active', provider: 'organisation' });
    expect(await row('t:team_support')).toMatchObject({ state: 'active' });
  });

  it('takes on a team that pays itself only when what it paid for ends, never charging twice', async () => {
    await subscribe(db.env, 't:team_eng', NOW - 10 * DAY, { period_end: NOW + 20 * DAY });
    await subscribeOrganisation();
    // Engineering keeps its own subscription to the end of its period, set not to renew.
    expect(await row('t:team_eng')).toMatchObject({ provider: 'mock', state: 'cancelling' });
    // Its people are counted under Design anyway, except Fay: 4 people, not 5.
    expect((await row(`o:${ORG}`))?.seats).toBe(4);
    const view = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(view.body.teams.find((t) => t.teamId === 'team_eng')?.paysItself).toBe(true);
    // Its period over, the sweep ends it and the organisation pays for it from then on.
    vi.setSystemTime(NOW + 21 * DAY);
    await sweepSubscriptions(db.env, Date.now());
    expect(await row('t:team_eng')).toMatchObject({ provider: 'organisation', state: 'active' });
    expect((await row(`o:${ORG}`))?.seats).toBe(5);
  });

  it('keeps its seats in step at each hourly run, one that starts a moment early too', async () => {
    await subscribeOrganisation();
    const before = (await row(`o:${ORG}`))!.seats;
    model[ORG]!.teams[0]!.people.push('user_gil');
    await sweepSubscriptions(db.env, NOW + 60 * 60 * 1000 - 5000);
    expect((await row(`o:${ORG}`))!.seats).toBe(before + 1);
  });

  it('says which team pays itself however many teams the organisation has', async () => {
    model[ORG]!.teams = Array.from({ length: 120 }, (_, at) => ({
      id: `team_${String(at).padStart(3, '0')}`,
      name: `Team ${String(at).padStart(3, '0')}`,
      people: ['user_ada'],
    }));
    await subscribe(db.env, 't:team_119', NOW - 10 * DAY, { period_end: NOW + 20 * DAY });
    const view = await as<OrganisationBilling>('user_ada', `/organisation?id=${ORG}`);
    expect(view.body.teams.filter((t) => t.paysItself).map((t) => t.teamId)).toEqual(['team_119']);
  });

  it("ends every team's Pro with the organisation's subscription", async () => {
    await subscribeOrganisation();
    vi.setSystemTime(NOW + 60 * DAY);
    db.sql
      .prepare(
        `UPDATE subscriptions SET state = 'cancelling', cancel_at_period_end = 1 WHERE owner = ?`,
      )
      .run(`o:${ORG}`);
    await sweepSubscriptions(db.env, Date.now());
    expect(await row(`o:${ORG}`)).toMatchObject({ state: 'ended' });
    expect(await row('t:team_design')).toMatchObject({ state: 'ended' });
  });

  it('merges billing only when one of the two pays, for an admin of both', async () => {
    model.org_acme = {
      name: 'Acme',
      admins: ['user_ada'],
      teams: [{ id: 'team_acme', name: 'Client Work', people: ['user_ada'] }],
    };
    await subscribeOrganisation();
    expect(
      (await as('user_dee', '/organisation/merge', { from: ORG, into: 'org_acme', check: true }))
        .body.error,
    ).toBe('not_organisation_admin');
    const check = await as<{ ok: boolean; moves: boolean }>('user_ada', '/organisation/merge', {
      from: ORG,
      into: 'org_acme',
      check: true,
    });
    expect(check.body).toEqual({ ok: true, moves: true });
    await subscribe(db.env, 'o:org_acme' as OwnerScope, NOW);
    expect(
      (await as('user_ada', '/organisation/merge', { from: ORG, into: 'org_acme' })).body.error,
    ).toBe('both_subscribed');
  });

  it('finishes a move Stripe already heard of, one subscription named on both', async () => {
    model.org_acme = { name: 'Acme', admins: ['user_ada'], teams: [] };
    const stripe = { provider: 'stripe', provider_ref: 'sub_1' } as const;
    await subscribe(db.env, `o:${ORG}` as OwnerScope, NOW, stripe);
    await subscribe(db.env, 'o:org_acme' as OwnerScope, NOW, stripe);
    const merge = await as('user_ada', '/organisation/merge', { from: ORG, into: 'org_acme' });
    expect(merge.status).toBe(200);
    expect(await row(`o:${ORG}`)).toBeNull();
    expect(await row('o:org_acme')).toMatchObject({ provider_ref: 'sub_1', state: 'active' });
  });

  it('moves the billing of the one that pays into the other', async () => {
    model.org_acme = { name: 'Acme', admins: ['user_ada'], teams: [] };
    await subscribeOrganisation();
    expect(
      (await as('user_ada', '/organisation/merge', { from: ORG, into: 'org_acme' })).status,
    ).toBe(200);
    expect(await row(`o:${ORG}`)).toBeNull();
    expect(await row('o:org_acme')).toMatchObject({ tier: 'pro', state: 'active' });
    expect(await row('t:team_design')).toMatchObject({ provider_ref: 'o:org_acme' });
  });

  it('is not there with Pro off', async () => {
    const off = { ...db.env, PRO_ENABLED: 'false' };
    expect((await as('user_ada', `/organisation?id=${ORG}`, undefined, off)).status).toBe(404);
  });
});

describe("a team its organisation's admin entered (Work Tracker 1540)", () => {
  // Ada runs Northwind but isn't in Support; Dee is in it; Bea is in other Northwind teams but doesn't run it; Cy is in
  // Design alone.
  const support = [{ id: 'team_support', name: 'Support', role: 'member' }];

  it("shows its plan to the organisation's admin, as its admin, though it isn't in their token", async () => {
    const read = await as<{ team: { teamId: string; tier: string; role: string } }>(
      'user_ada',
      '/team?id=team_support',
    );
    expect(read.status).toBe(200);
    expect(read.body.team).toMatchObject({ teamId: 'team_support', tier: 'free', role: 'admin' });
  });

  it('shows a member their own team, as /me does', async () => {
    const res = await call(
      db.env,
      '/team?id=team_support',
      fromPage(await token('user_dee', support)),
    );
    expect(res.status).toBe(200);
    expect(((await res.json()) as { team: { role: string } }).team.role).toBe('member');
  });

  it("refuses a team's admin or member who doesn't run the organisation, and anyone outside it", async () => {
    for (const who of ['user_bea', 'user_cy', 'user_eve'])
      expect((await as(who, '/team?id=team_support')).status).toBe(404);
  });

  it("lets the organisation's admin start the entered team's own checkout, and no one else outside it", async () => {
    const ada = await as<RedirectResponse>('user_ada', '/checkout', {
      owner: 't:team_support',
      returnTo: BACK,
    });
    expect(ada.status).toBe(200);
    const bea = await as('user_bea', '/checkout', { owner: 't:team_support', returnTo: BACK });
    expect(bea.status).toBe(403);
  });

  it("lets the organisation's admin run the billing of a team they are only a member of", async () => {
    model[ORG]!.teams.push({ id: 'team_ops', name: 'Ops', people: ['user_dee', 'user_ada'] });
    const checkout = async (who: string, role: string) => {
      const res = await call(
        db.env,
        '/checkout',
        fromPage(await token(who, [{ id: 'team_ops', name: 'Ops', role }]), {
          owner: 't:team_ops',
          returnTo: BACK,
        }),
      );
      return res.status;
    };
    // Ada's token says admin of it, as accounts has it for the organisation's admin.
    expect(await checkout('user_ada', 'admin')).toBe(200);
    // An old token of someone who is only a member now, and runs no organisation.
    model[ORG]!.teams.at(-1)!.people.push('user_cy');
    expect(await checkout('user_cy', 'admin')).toBe(403);
    accountsDown = true;
    expect(await checkout('user_ada', 'admin')).toBe(503);
  });

  it("keeps the organisation's admin's Dismiss of an entered team's ending, and nobody else's", async () => {
    await subscribe(db.env, 't:team_support' as OwnerScope, NOW - 40 * 24 * 60 * 60 * 1000, {
      state: 'ended',
      ended_at: NOW - 1000,
    });
    const seen = async () => (await row('t:team_support'))?.ended_seen;
    const dismiss = (who: string) => as(who, '/ended/dismiss', { owner: 't:team_support' });
    expect((await dismiss('user_bea')).status).toBe(200);
    expect(await seen()).toBe(0);
    accountsDown = true;
    expect((await dismiss('user_ada')).status).toBe(503);
    accountsDown = false;
    expect((await dismiss('user_ada')).status).toBe(200);
    expect(await seen()).toBe(1);
  });

  it('is refused to be tried again while accounts cannot say', async () => {
    accountsDown = true;
    expect((await as('user_ada', '/team?id=team_support')).status).toBe(503);
  });
});

// Accounts asks before it refuses a member for a space in an organisation: one made a moment ago has no row yet.
describe('whether an organisation pays for its spaces, asked by accounts', () => {
  const ask = (organisation: unknown) =>
    asApp(db.env, '/organisation', { organisation }, 'liveworkspace.app', 'lw-key');
  const answer = async (organisation: unknown = `o:${ORG}`) => {
    const res = await ask(organisation);
    expect(res.status).toBe(200);
    return res.json();
  };

  it('is yes while it does, and a space made a moment ago is covered by the asking', async () => {
    await subscribeOrganisation();
    model[ORG]!.teams.push({ id: 'team_new', name: 'New', people: ['user_gus'] });
    expect(await row('t:team_new')).toBeNull();
    expect(await answer()).toEqual({ covered: true, all: true });
    expect(await row('t:team_new')).toMatchObject({ tier: 'pro', state: 'active', seats: 1 });
    expect((await row(`o:${ORG}`))?.seats).toBe(6);
  });

  it('says one made next is not covered under Chosen teams', async () => {
    await subscribeOrganisation();
    await as('user_ada', '/organisation/coverage', { organisation: ORG, all: false });
    model[ORG]!.teams.push({ id: 'team_new', name: 'New', people: ['user_gus'] });
    expect(await answer()).toEqual({ covered: true, all: false });
    expect(await row('t:team_new')).toBeNull();
  });

  it('is no for one that does not pay, or no longer does, without asking accounts', async () => {
    const asked = vi.spyOn(db.env.ACCOUNTS!, 'fetch');
    expect(await answer()).toEqual({ covered: false, all: false });
    await subscribe(db.env, `o:${ORG}` as OwnerScope, NOW - 40 * DAY, { state: 'ended' });
    expect(await answer()).toEqual({ covered: false, all: false });
    expect(asked).not.toHaveBeenCalled();
  });

  it('is refused to be tried again while accounts cannot say', async () => {
    await subscribeOrganisation();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    accountsDown = true;
    const res = await ask(`o:${ORG}`);
    expect(res.status).toBe(503);
    expect(res.headers.get('Retry-After')).toBe('5');
    expect(await res.json()).toEqual({ error: 'accounts_unavailable' });
    vi.restoreAllMocks();
  });

  it('refuses what is not an organisation, and is there for the platform’s own key alone', async () => {
    for (const bad of [ORG, 'o:', 'o:a/b', 't:team_design', 'p:user_ada', null, 7, undefined])
      expect((await ask(bad)).status, String(bad)).toBe(400);
    const body = { organisation: `o:${ORG}` };
    expect((await asApp(db.env, '/organisation', body)).status).toBe(404);
    expect((await asApp(db.env, '/organisation', body, 'liveplanner.app', 'lp-key')).status).toBe(
      404,
    );
    // Another app's key can't speak for the platform.
    expect((await asApp(db.env, '/organisation', body, 'liveworkspace.app', 'ld-key')).status).toBe(
      401,
    );
    const got = await call(db.env, '/internal/organisation', {
      headers: { Authorization: 'Bearer lw-key', 'X-Subscription-App': 'liveworkspace.app' },
    });
    expect(got.status).toBe(405);
  });
});
