// A My Work not converted yet, with other people in it (subscription.md "Who pays for an item", "What people see"): one subscription
// under its owner's scope, whichever name it is asked by, its owner's alone to pay for, and its members told what a
// space's members are told.
import type {
  MeResponse,
  OwnerView,
  TeamRequestResponse,
  TeamSubscription,
} from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetMembers } from './seats';
import { heldSql, ownerNamed, ownerOfNamed, payerNamed, spaceOfOwner } from './spaces';
import {
  accountsStub,
  asApp,
  call,
  DAY,
  fromPage,
  signer,
  subscribe,
  type Signer,
} from './test-kit';
import { testDb, type TestDb } from './test-sqlite-d1';

const NOW = Date.UTC(2026, 10, 20, 12);
const BACK = 'http://localhost:3000/settings/subscription';

describe('the payer a request names', () => {
  it('is kept as it was named, and is nobody for what is not one', () => {
    expect(payerNamed('t:my_user_ada')).toBe('t:my_user_ada');
    expect(payerNamed('p:user_ada')).toBe('p:user_ada');
    expect(payerNamed('o:org_1')).toBe('o:org_1');
    expect(ownerNamed('t:team_1')).toBe('t:team_1');
    expect(ownerNamed('o:org_1')).toBeNull();
    for (const bad of ['my_user_ada', 'x:1', 't:', 't:a/b', null, 7, undefined])
      expect(payerNamed(bad), String(bad)).toBeNull();
  });

  it('is never a guest, nor a guest’s space', () => {
    for (const guest of ['p:guest_1', 't:my_guest_1']) expect(payerNamed(guest)).toBeNull();
  });
});

describe('the owner a space’s rows are under', () => {
  const db = testDb();
  const point = (person: string, space: string, at: number | null) =>
    db.sql.prepare('INSERT INTO own_spaces VALUES (?, ?, ?)').run(person, space, at);
  point('user_new', 'my_user_new', NOW);
  point('user_waits', 'my_user_waits', null);
  point('user_out', 'team_z', NOW);
  point('user_outwaits', 'team_y', null);

  it('is the person’s until their account is converted, and the space’s from then on', async () => {
    const cases = [
      // As asked for, what a request means by it, and what a row written earlier does.
      ['p:user_ada', 'p:user_ada', 'p:user_ada'],
      ['t:my_user_ada', 'p:user_ada', 'p:user_ada'],
      ['p:user_new', 't:my_user_new', 't:my_user_new'],
      ['t:my_user_new', 't:my_user_new', 't:my_user_new'],
      ['p:user_waits', 'p:user_waits', 'p:user_waits'],
      ['t:my_user_waits', 'p:user_waits', 'p:user_waits'],
      // Taken out of the space made for them: they mean another now, and what was paid for stays with that one.
      ['p:user_out', 't:team_z', 't:my_user_out'],
      ['t:my_user_out', 't:my_user_out', 't:my_user_out'],
      ['p:user_outwaits', 't:team_y', 'p:user_outwaits'],
      ['t:my_user_outwaits', 'p:user_outwaits', 'p:user_outwaits'],
      ['t:team_1', 't:team_1', 't:team_1'],
      ['o:org_1', 'o:org_1', 'o:org_1'],
      // The prefix with nobody after it is no one's.
      ['t:my_', 't:my_', 't:my_'],
    ] as const;
    for (const [asked, named, held] of cases) {
      expect(await ownerOfNamed(db.env.SUBSCRIPTION_DB, asked), asked).toBe(named);
      const row = db.sql.prepare(`SELECT ${heldSql('?1')} AS owner`).get(asked);
      expect(row, asked).toEqual({ owner: held });
    }
    expect(spaceOfOwner('p:user_ada')).toBe('my_user_ada');
    expect(spaceOfOwner('t:team_1')).toBe('team_1');
  });
});

describe('someone else’s My Work', () => {
  let keys: Signer;
  beforeAll(async () => {
    keys = await signer();
  });

  let db: TestDb;
  let accounts: ReturnType<typeof accountsStub>;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    forgetMembers();
    accounts = accountsStub(keys, {
      my_user_ada: [
        { userId: 'user_ada', role: 'admin', name: 'Ada' },
        { userId: 'user_bea', role: 'admin', name: 'Bea' },
        { userId: 'user_cy', name: 'Cy' },
      ],
    });
    db = testDb({ ...keys.env, ...accounts.env });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const as = async <T>(who: string, path: string, body?: unknown) => {
    // Bea is one of its admins and Cy a member, as accounts has them; Ada's token names no space but her own.
    const role = { user_bea: 'admin', user_cy: 'member' }[who];
    const teams = role ? [{ id: 'my_user_ada', name: 'Ada’s My Work', role }] : [];
    const res = await call(db.env, path, fromPage(await keys.token(who, { teams }), body));
    return { status: res.status, body: (await res.json()) as T & { error?: string } };
  };
  const inMe = async (who: string) => (await as<MeResponse>(who, '/me')).body.teams[0]!;
  const personal = async (who: string) => (await as<MeResponse>(who, '/me')).body.personal;

  for (const who of ['user_bea', 'user_cy']) {
    it(`shows ${who} its tier and usage and never what it costs, as a member`, async () => {
      await subscribe(db.env, 'p:user_ada', NOW, {
        seats: 3,
        state: 'past_due',
        grace_end: NOW + 7 * DAY,
      });
      await asApp(db.env, '/spend', { owner: 'p:user_ada', meter: 'aiCredits', amount: 12 });
      expect(await inMe(who)).toEqual({
        owner: 't:my_user_ada',
        teamId: 'my_user_ada',
        name: 'Ada’s My Work',
        role: 'member',
        tier: 'pro',
        state: 'past_due',
        seats: 3,
        members: 3,
        currency: null,
        amount: null,
        periodEnd: null,
        graceEnds: null,
        limits: expect.objectContaining({ aiCreditsPerMonth: 900 }),
        usage: { aiCredits: { used: 12 } },
      } satisfies TeamSubscription);
      // `/team` answers as `/me` does, and their own My Work is not Ada's: Free, with nobody else in it.
      const alone = await as<{ team: TeamSubscription }>(who, '/team?id=my_user_ada');
      expect(alone.body.team).toEqual(await inMe(who));
      expect(await personal(who)).toMatchObject({ owner: `t:my_${who}`, tier: 'free', members: 1 });
    });

    it(`refuses ${who} its checkout and its portal, by either name`, async () => {
      for (const path of ['/checkout', '/portal']) {
        for (const owner of ['p:user_ada', 't:my_user_ada']) {
          const refused = await as(who, path, { owner, returnTo: BACK });
          expect(refused.status, `${path} ${owner}`).toBe(403);
          expect(refused.body.error).toBe('not_team_admin');
        }
        await subscribe(db.env, 'p:user_ada', NOW);
      }
      for (const table of ['mock_checkout_sessions', 'mock_portal_sessions'])
        expect(db.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
    });

    it(`has ${who} ask its owner for Pro, once a day by either name, and only the owner is told`, async () => {
      const ask = (owner: string) =>
        as<TeamRequestResponse>(who, '/team-request', {
          owner,
          limit: 'spaceMembers',
          note: 'Us?',
        });
      expect((await ask('t:my_user_ada')).body).toEqual({ sent: true, askedAt: NOW });
      expect((await ask('p:user_ada')).body).toEqual({ sent: false, askedAt: NOW });
      const name = who === 'user_bea' ? 'Bea' : 'Cy';
      expect((await personal('user_ada')).requests).toEqual({
        count: 1,
        latest: [{ name, limit: 'spaceMembers', note: 'Us?', at: NOW }],
      });
      const mine = await inMe(who);
      expect(mine.askedAt).toBe(NOW);
      expect(mine).not.toHaveProperty('requests');
      const other = await inMe(who === 'user_bea' ? 'user_cy' : 'user_bea');
      expect(other).not.toHaveProperty('requests');
      expect(other).not.toHaveProperty('askedAt');
      // Once Ada has Pro there is nothing to ask for, and nothing left to show.
      await subscribe(db.env, 'p:user_ada', NOW);
      expect((await ask('p:user_ada')).body.error).toBe('already_subscribed');
      expect(await personal('user_ada')).not.toHaveProperty('requests');
    });

    it(`never tells ${who} its Pro ended, nor lets them dismiss it for its owner`, async () => {
      await subscribe(db.env, 'p:user_ada', NOW - 40 * DAY, {
        state: 'ended',
        ended_at: NOW - DAY,
      });
      expect(await inMe(who)).not.toHaveProperty('endedAt');
      for (const owner of ['p:user_ada', 't:my_user_ada'])
        expect((await as(who, '/ended/dismiss', { owner })).status).toBe(200);
      expect((await personal('user_ada')).endedAt).toBe(NOW - DAY);
    });
  }

  it('is offered to its owner, asked for by its members, and says nothing to anyone else', async () => {
    const view = async (who: string, scope: string) =>
      (await as<OwnerView>(who, `/owner?scope=${scope}`)).body;
    for (const scope of ['p:user_ada', 't:my_user_ada']) {
      expect(await view('user_ada', scope)).toMatchObject({
        owner: scope,
        action: 'upgrade',
        own: true,
      });
      for (const who of ['user_bea', 'user_cy'])
        expect(await view(who, scope)).toMatchObject({ tier: 'free', action: 'ask_admin' });
      expect(await view('user_zed', scope)).toEqual({
        owner: scope,
        tier: null,
        limits: null,
        action: 'none',
      });
    }
  });

  it('takes no request from someone who is not in it now, whatever their token says', async () => {
    accounts.state.teams.my_user_ada = [{ userId: 'user_ada', role: 'admin' }];
    for (const who of ['user_cy', 'user_zed']) {
      const refused = await as(who, '/team-request', { owner: 'p:user_ada' });
      expect(refused.status).toBe(403);
      expect(refused.body.error).toBe('not_team_member');
    }
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM team_requests').get()).toEqual({ n: 0 });
  });

  it('counts everyone in it for its owner, and its checkout by either name is for them all', async () => {
    expect(await personal('user_ada')).toMatchObject({ tier: 'free', members: 3, seats: 3 });
    const started = await as('user_ada', '/checkout', { owner: 't:my_user_ada', returnTo: BACK });
    expect(started.status).toBe(200);
    expect(db.sql.prepare('SELECT owner, seats FROM mock_checkout_sessions').all()).toEqual([
      { owner: 'p:user_ada', seats: 3 },
    ]);
  });
});
