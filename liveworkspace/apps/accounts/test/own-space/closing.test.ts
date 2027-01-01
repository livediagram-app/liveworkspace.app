// An account that closes, and someone taken out of their own space, before what they had is converted: nothing of a space
// that lives on goes with them (liveworkspace/docs/specs/003-accounts/own-space.md "Closing an account"). Over the real
// services (kit.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribe } from '../../../subscription/src/test-kit';
import { continuePurges } from '../../../index/src/account-purge';
import { sweepDeletedTeams } from '../../../index/src/deleted-teams';
import type { Auth } from '../../src/auth.ts';
import { deletionCodeConfig } from '../../src/closing-config.ts';
import { checkDeletionCodeRoute, storeDeletionCode } from '../../src/deletion-code.ts';
import { indexPurgeConfig, retryPendingPurges } from '../../src/index-purge.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { TOKENS_RUN_OUT_MS } from '../../src/teams/own-space.ts';
import { tellWaitingOwnSpaces } from '../../src/own-spaces/tell.ts';
import { ADA, BEA, ownSpaceStack, PEOPLE, SPACE, type Stack, type Who } from './kit.ts';

const CODE = '123456';
let s: Stack;
beforeEach(async () => {
  s = await ownSpaceStack();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const close = async (who: Who = 'ada') => {
  await storeDeletionCode(s.db, PEOPLE[who].id, CODE);
  return s.asks(who, 'POST', '/close', { code: CODE });
};
/** Every run that may carry a purge on, past the time it is kept for. */
const cronsRun = async () => {
  const drop = s.drop;
  s.drop = null;
  await retryPendingPurges(s.db, indexPurgeConfig(s.accounts));
  for (let i = 0; i < 3; i++) {
    await continuePurges(s.idx.env, s.now());
    s.later(61 * 60_000);
  }
  s.drop = drop;
};
const conversions = () => s.sent.filter((c) => c.body['op'] === 'convert').map((c) => c.service);
const userLeft = (id: string = ADA) =>
  s.sql.prepare('SELECT 1 AS y FROM "user" WHERE id = ?').get(id) !== undefined;

/** Ada's space is made and shared with Bea, and not one of the services has heard: a file each, and a picture. */
async function sharedNotConverted() {
  const adas = await s.makes('ada');
  s.picture('pic');
  await s.makesSpace();
  await s.joins('bea', SPACE, 'ada');
  const beas = await s.makes('bea', { teamId: SPACE });
  expect(s.items()).toMatchObject([{ team_id: null }, { team_id: null }]);
  s.sent.length = 0;
  return [adas, beas] as const;
}
const keptForBea = async (...ids: string[]) => {
  for (const id of ids) expect(await s.reads('bea', id)).toBe(200);
  expect((await s.asks('bea', 'GET', '/teams')).body['teams']).toMatchObject([
    { id: SPACE, role: 'admin' },
  ]);
  expect(s.images()).toEqual([{ id: 'pic', owner: `team:${SPACE}`, private_to: ADA }]);
};

describe('closing an account whose own space others are in, before it is converted', () => {
  it('leaves them every file and picture, whatever the crons do after', async () => {
    const files = await sharedNotConverted();
    expect((await close()).status).toBe(200);
    expect(userLeft()).toBe(false);
    await s.forgets(ADA);
    await keptForBea(...files);
    await cronsRun();
    await keptForBea(...files);
    // Whose it was is no longer said.
    expect(s.items().some((item) => item['owner_id'] === ADA)).toBe(false);
  });

  it('leaves them theirs after it was put back', async () => {
    const adas = await s.makes('ada');
    s.picture('pic');
    await s.converts();
    await s.joins('bea', SPACE, 'ada');
    s.queue('put_back');
    await s.run();
    expect(s.jobRow()).toMatchObject({ state: 'put_back' });
    expect(s.items()).toMatchObject([{ team_id: null, scope: `p:${ADA}` }]);
    expect((await close()).status).toBe(200);
    await s.forgets(ADA);
    await cronsRun();
    await keptForBea(adas);
  });

  it('moves the plan it had with it', async () => {
    await subscribe(s.billing.env, `p:${ADA}`, s.now());
    await sharedNotConverted();
    await close();
    expect(await s.tier(`t:${SPACE}`)).toBe('pro');
  });

  for (const service of ['index', 'media', 'subscription'] as const)
    it(`is refused while ${service} can’t confirm it, the code kept, and goes through once it can`, async () => {
      const files = await sharedNotConverted();
      s.drop = (sent) => sent.service === service && sent.path === 'own-space';
      await storeDeletionCode(s.db, ADA, CODE);
      expect(await s.asks('ada', 'POST', '/close', { code: CODE })).toEqual({
        status: 503,
        body: { error: 'own_space_unavailable' },
      });
      expect(userLeft()).toBe(true);
      for (const who of ['ada', 'bea'] as const)
        for (const id of files) expect(await s.reads(who, id)).toBe(200);
      s.drop = null;
      expect((await s.asks('ada', 'POST', '/close', { code: CODE })).status).toBe(200);
      await cronsRun();
      await keptForBea(...files);
    });

  it('is settled when an app checks the code, before that app lets go of anything', async () => {
    const files = await sharedNotConverted();
    const auth = {
      ...s.auth,
      handler: async () => Response.json({ active: true, sub: ADA, client_id: 'app' }),
    } as unknown as Auth;
    const checks = () =>
      checkDeletionCodeRoute(
        new Request('https://liveworkspace.app/api/auth/delete-account/check', {
          method: 'POST',
          headers: {
            authorization: `Basic ${btoa('app:secret')}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ token: 'token', code: CODE }),
        }),
        s.db,
        deletionCodeConfig(s.accounts, auth),
      );
    await storeDeletionCode(s.db, ADA, CODE);
    s.drop = (sent) => sent.service === 'media';
    const refused = await checks();
    expect([refused.status, await refused.json()]).toEqual([
      503,
      { error: 'own_space_unavailable' },
    ]);
    s.drop = null;
    const right = await checks();
    expect([right.status, await right.json()]).toEqual([200, { ok: true, ownSpace: true }]);
    // The app's own part, then the close.
    await s.forgets(ADA);
    expect((await s.asks('ada', 'POST', '/close', { code: CODE })).status).toBe(200);
    await keptForBea(...files);
  });

  for (const back of [false, true])
    it(`keeps what someone makes there who joins as it closes, the services ${back ? 'back by then' : 'still away'}`, async () => {
      const adas = await s.makes('ada');
      s.picture('pic');
      await s.makesSpace();
      const link = await s.asks('ada', 'POST', `/teams/${SPACE}/members`, {
        email: PEOPLE.bea.email,
        role: 'member',
      });
      const invited = String(link.body['id']);
      // Every service is away, so nothing is converted, and Bea says yes after the last look at who is in it.
      s.drop = (sent) => sent.path === 'own-space';
      const real = s.accounts.AUTH_DB.batch.bind(s.accounts.AUTH_DB);
      let joined = false;
      s.accounts.AUTH_DB.batch = (async (statements: D1PreparedStatement[]) => {
        if (!joined && statements.length > 6) {
          joined = true;
          s.sql
            .prepare(`UPDATE team_member SET status = 'joined', userId = ? WHERE id = ?`)
            .run(BEA, invited);
          if (back) s.drop = null;
        }
        return real(statements);
      }) as D1Database['batch'];
      const first = await close();
      s.accounts.AUTH_DB.batch = real;
      expect(joined).toBe(true);
      if (!back) {
        expect(first).toEqual({ status: 503, body: { error: 'own_space_unavailable' } });
        expect(userLeft()).toBe(true);
        expect(await s.reads('bea', adas)).toBe(200);
        s.drop = null;
        expect((await close()).status).toBe(200);
      } else expect(first.status).toBe(200);
      await cronsRun();
      await keptForBea(adas);
    });

  it('goes on being a space they make files in', async () => {
    await s.makes('ada');
    await s.converts();
    await s.joins('bea', SPACE, 'ada');
    await close();
    const since = await s.makes('bea', { teamId: SPACE });
    expect(s.items().find((i) => i['id'] === since)).toMatchObject({
      owner_id: BEA,
      team_id: SPACE,
    });
    await cronsRun();
    expect(await s.reads('bea', since)).toBe(200);
    // And ends with the last of them.
    expect((await close('bea')).status).toBe(200);
    await cronsRun();
    // What she made. A file whose maker had gone before is nobody's to give back, in any space that closes.
    expect(s.items()).toMatchObject([{ owner_id: 'deleted' }]);
    expect(s.idx.sql.prepare('SELECT * FROM own_spaces').all()).toEqual([]);
  });

  it('goes on so for someone taken out of it before they closed', async () => {
    const adas = await s.makes('ada');
    await s.converts();
    await s.joins('bea', SPACE, 'ada', 'admin');
    await s.asks('bea', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`);
    const alone = await s.makes('ada');
    expect((await close()).status).toBe(200);
    const since = await s.makes('bea', { teamId: SPACE });
    await cronsRun();
    expect(s.items().map((i) => i['id'])).toEqual([adas, since].sort());
    expect(await s.reads('bea', since)).toBe(200);
    expect(s.items().some((i) => i['id'] === alone)).toBe(false);
  });
});

describe('the index’s own purge', () => {
  it('converts what is in the old form of a space accounts says is open, and keeps it', async () => {
    const files = await sharedNotConverted();
    // As a close that got past every check would leave it: her account gone, her space Bea's.
    s.sql.exec(`
      UPDATE team_member SET status = 'removed' WHERE teamId = '${SPACE}' AND userId = '${ADA}';
      UPDATE team_member SET role = 'admin' WHERE teamId = '${SPACE}' AND userId = '${BEA}';
      DELETE FROM own_space; DELETE FROM "user" WHERE id = '${ADA}';
      INSERT INTO pending_purges (userId, teamIds, createdAt) VALUES ('${ADA}', '[]', 1);`);
    // Not while media can't keep its part.
    const media = s.idx.env.MEDIA;
    s.idx.env.MEDIA = { fetch: async () => new Response(null, { status: 503 }) } as never;
    expect(await retryPendingPurges(s.db, indexPurgeConfig(s.accounts))).toMatchObject({
      sent: 0,
      failed: 1,
    });
    s.idx.env.MEDIA = media;
    expect(await retryPendingPurges(s.db, indexPurgeConfig(s.accounts))).toMatchObject({ sent: 1 });
    await s.forgets(ADA);
    await cronsRun();
    await keptForBea(...files);
  });
});

describe('closing an account nobody else is in the space of', () => {
  it('takes everything, whether or not a service is away', async () => {
    for (const away of [false, true]) {
      const who = away ? 'bea' : 'ada';
      await s.makes(who);
      s.jobOn();
      s.queue('convert', PEOPLE[who].id);
      await s.run();
      s.drop = away ? (sent) => sent.path === 'own-space' : null;
      expect((await close(who)).status).toBe(200);
      s.drop = null;
      await cronsRun();
      expect(s.items()).toEqual([]);
    }
  });

  it('sends home what somebody who has left made in it, though it was never converted', async () => {
    await s.makes('ada');
    await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
    await s.joins('bea', SPACE, 'ada');
    const beas = await s.makes('bea', { teamId: SPACE });
    expect(
      (await s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${s.memberId('bea', SPACE)}`)).status,
    ).toBe(200);
    // The event log has long forgotten who made it.
    s.idx.sql.exec('DELETE FROM events');
    expect((await close()).status).toBe(200);
    await cronsRun();
    await sweepDeletedTeams(s.idx.env, s.now());
    expect(s.items()).toMatchObject([{ id: beas, owner_id: BEA, team_id: null }]);
    expect(await s.reads('bea', beas)).toBe(200);
  });

  it('asks nothing of anyone for a My Work never made a space', async () => {
    await s.makes('ada');
    s.picture('pic');
    s.sent.length = 0;
    expect((await close()).status).toBe(200);
    expect(conversions()).toEqual([]);
    expect(s.sent.find((c) => c.path === 'purge-person')!.body).toEqual({
      personId: ADA,
      teamIds: [],
      names: [PEOPLE.ada.name],
    });
    await s.forgets(ADA);
    expect(s.items()).toEqual([]);
    expect(s.images()).toEqual([]);
  });
});

describe('closing an account whose My Work other people are in, with nobody asking for it to be converted', () => {
  const shared = async () => {
    const hers = await s.makes('ada');
    s.picture('pic');
    await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
    await s.joins('bea', SPACE, 'ada');
    return hers;
  };

  it('makes it a space first, so it carries on with somebody to run it', async () => {
    const hers = await shared();
    const his = await s.makes('bea', { teamId: SPACE });
    expect((await close()).status).toBe(200);
    await cronsRun();
    await s.forgets(ADA);
    expect((await s.asks('bea', 'GET', '/teams')).body['teams']).toMatchObject([
      { id: SPACE, role: 'admin', memberCount: 1 },
    ]);
    for (const id of [hers, his]) expect(await s.reads('bea', id)).toBe(200);
    expect(s.images()).toHaveLength(1);
    // The job was never on, and nobody else was converted.
    expect(s.sql.prepare('SELECT * FROM own_space_switch').all()).toEqual([]);
    expect(s.sql.prepare('SELECT * FROM own_space').all()).toEqual([]);
  });

  it('stays open, with nothing lost, while a service can’t take it', async () => {
    const hers = await shared();
    s.drop = (sent) => sent.path === 'own-space';
    const refused = await close();
    expect([refused.status, refused.body['error']]).toEqual([503, 'own_space_unavailable']);
    for (const who of ['ada', 'bea'] as const) expect(await s.reads(who, hers)).toBe(200);
    s.drop = null;
    expect((await close()).status).toBe(200);
    expect(await s.reads('bea', hers)).toBe(200);
  });

  const own = () =>
    s.sql.prepare('SELECT ready_at, told_at FROM own_space WHERE person_id = ?').get(ADA);

  it('is finished by the cron when the close never is, and is then a space like any other', async () => {
    const hers = await shared();
    const his = await s.makes('bea', { teamId: SPACE });
    // One service takes it and the next can't, and she thinks better of it.
    s.drop = (sent) => sent.service === 'subscription' && sent.path === 'own-space';
    expect((await close()).status).toBe(503);
    expect(own()).toMatchObject({ ready_at: expect.any(Number), told_at: null });
    s.drop = null;
    const cron = () => tellWaitingOwnSpaces(s.db, callOwnSpace(s.accounts), s.now());
    // Not before every token that doesn't name it has run out.
    await cron();
    expect(own()).toMatchObject({ told_at: null });
    for (const who of ['ada', 'bea'] as const)
      for (const id of [hers, his]) expect(await s.reads(who, id)).toBe(200);
    s.later(TOKENS_RUN_OUT_MS);
    expect(await cron()).toEqual({ told: 1, waiting: 0 });
    for (const who of ['ada', 'bea'] as const)
      for (const id of [hers, his]) expect(await s.reads(who, id)).toBe(200);
    expect(
      s
        .items()
        .map((i) => i['owner_id'])
        .sort(),
    ).toEqual([ADA, BEA]);
    await s.asks('ada', 'POST', '/teams', { name: 'Works', onItsOwn: true });
    const left = await s.asks(
      'ada',
      'DELETE',
      `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`,
    );
    expect([left.status, left.body['error']]).toEqual([409, 'last_admin']);
    const gone = await s.asks('ada', 'DELETE', `/teams/${SPACE}`, { files: 'delete', count: 1 });
    expect(gone.status).toBe(200);
    expect(s.items()).toMatchObject([{ id: his, owner_id: BEA }]);
  });

  it('isn’t converted for a close something else refuses', async () => {
    const hers = await shared();
    Object.assign(s.accounts, {
      DRIVE_KEY_ACCOUNTS: 'drive-key',
      DRIVE: { fetch: async () => new Response(null, { status: 503 }) },
    });
    s.sent.length = 0;
    const refused = await close();
    expect([refused.status, refused.body['error']]).toEqual([503, 'drive_unavailable']);
    expect(conversions()).toEqual([]);
    expect(own()).toBeUndefined();
    expect(s.items()).toMatchObject([{ id: hers, team_id: null, scope: `p:${ADA}` }]);
    Object.assign(s.accounts, { DRIVE: undefined });
    expect((await close()).status).toBe(200);
    expect(await s.reads('bea', hers)).toBe(200);
  });

  it('is made one though somebody joins only as it closes', async () => {
    const hers = await s.makes('ada');
    await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
    const invited = await s.asks('ada', 'POST', `/teams/${SPACE}/members`, {
      email: PEOPLE.bea.email,
      role: 'member',
    });
    const batch = s.db.batch.bind(s.db);
    let joined = false;
    vi.spyOn(s.db, 'batch').mockImplementation(async (statements) => {
      if (!joined) {
        joined = true;
        await s.asks('bea', 'POST', `/invitations/${invited.body['id']}/accept`);
      }
      return batch(statements);
    });
    expect((await close()).status).toBe(200);
    expect(await s.reads('bea', hers)).toBe(200);
  });
});

describe('taking someone out of their own space before it is converted', () => {
  const removes = () =>
    s.asks('bea', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`);
  const shared = async () => {
    const before = await s.makes('ada');
    s.picture('pic');
    await s.makesSpace();
    await s.joins('bea', SPACE, 'ada', 'admin');
    return before;
  };

  it('converts it first, so what they make next is theirs alone', async () => {
    const before = await shared();
    // The word of their new space is lost, so what is made in the gap finds the services as they were.
    s.drop = (sent) => sent.path === 'own-space' && sent.body['ownSpaceId'] !== SPACE;
    expect((await removes()).status).toBe(200);
    const gap = await s.makes('ada');
    s.drop = null;
    expect(await s.reads('bea', gap)).toBe(404);
    await tellWaitingOwnSpaces(s.db, callOwnSpace(s.accounts), s.now());
    expect(await s.reads('ada', gap)).toBe(200);
    expect(await s.reads('bea', gap)).toBe(404);
    expect(await s.reads('ada', before)).toBe(404);
    expect(await s.reads('bea', before)).toBe(200);
  });

  it('is refused while the services can’t, and changes nothing', async () => {
    const before = await shared();
    for (const service of ['index', 'media', 'subscription']) {
      s.drop = (sent) => sent.service === service;
      expect(await removes()).toEqual({ status: 503, body: { error: 'own_space_unavailable' } });
      expect(s.memberId('ada', SPACE)).toBeTruthy();
      expect(await s.reads('ada', before)).toBe(200);
    }
    s.drop = null;
    expect((await removes()).status).toBe(200);
  });
});
