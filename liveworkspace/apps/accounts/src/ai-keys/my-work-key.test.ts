// A My Work's key (liveworkspace/docs/specs/003-accounts/ai-keys.md "What a key is"): set, changed, checked and removed
// as any space's, before its owner has shared it and after, and carried on when they do. Personal keys have no route.
import { describe, expect, it } from 'vitest';
import { shareMyWork } from '../teams/my-work.ts';
import { ownSpaceStatements } from '../teams/own-space.ts';
import { readSpaceKey } from './store.ts';
import {
  ADA,
  BEA,
  KEY,
  TEAM_KEY,
  addTeam,
  call,
  door,
  everythingThatLeft,
  k,
  putKey,
  settled,
  useAiKeys,
  KEY_ENDING,
} from './ai-keys-test-kit.ts';

useAiKeys();

const PATH = '/teams/my_user_ada/ai-key';
const stored = () => readSpaceKey(k.env.AUTH_DB, 'my_user_ada');
const joinBea = (role: 'admin' | 'member') =>
  k.sql
    .prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES ('my-bea', 'my_user_ada', 'user_bea', 'bea@example.com', ?, 'joined', 1, 1, 1)`,
    )
    .run(role);

describe('a My Work’s key', () => {
  it('is its owner’s alone to set, change and remove before it is shared, with no team row', async () => {
    expect((await putKey(PATH, { provider: 'anthropic', key: KEY })).status).toBe(200);
    expect(await stored()).toMatchObject({ ownerId: 'my_user_ada', setBy: 'user_ada' });
    expect(k.sql.prepare('SELECT id FROM team').all()).toEqual([]);
    // No audit log for a space with no record; its owner is emailed.
    expect(k.sql.prepare('SELECT * FROM index_events_outbox').all()).toEqual([]);
    k.signedIn = BEA;
    for (const method of ['PUT', 'PATCH', 'DELETE'])
      expect(
        (await call(PATH, { method, body: { provider: 'openai', key: TEAM_KEY } })).status,
      ).toBe(404);
    k.signedIn = ADA;
    expect((await call(PATH, { method: 'DELETE' })).status).toBe(200);
    expect(await stored()).toBeNull();
    await settled();
    expect(k.sent.map((m) => m.to)).toEqual(['ada@example.com', 'ada@example.com']);
    expect(k.sent[0]!.text).toContain('Everyone in this space');
  });

  it('carries on when My Work is shared, for the people in it, its admins managing it', async () => {
    await putKey(PATH, { provider: 'anthropic', key: KEY });
    expect((await shareMyWork(k.env.AUTH_DB, ADA, true)).ok).toBe(true);
    joinBea('member');
    expect(await (await call('/ai-key')).json()).toMatchObject({
      myWork: { id: 'my_user_ada', shared: true, key: { hint: KEY_ENDING } },
      teams: [],
    });
    k.signedIn = BEA;
    // Bea reads it as one of her spaces, never the ending, and can't change it.
    expect(await (await call('/ai-key')).json()).toMatchObject({
      myWork: { id: 'my_user_bea', shared: false, key: null },
      teams: [{ id: 'my_user_ada', canManage: false, key: { provider: 'anthropic', hint: '' } }],
    });
    expect((await call(PATH, { method: 'DELETE' })).status).toBe(403);
    k.sql.prepare(`UPDATE team_member SET role = 'admin' WHERE id = 'my-bea'`).run();
    expect((await putKey(PATH, { provider: 'openai', key: TEAM_KEY })).status).toBe(200);
    expect(await stored()).toMatchObject({ provider: 'openai', setBy: 'user_bea' });
  });

  it('is nobody’s for someone with no space of their own', async () => {
    await k.env.AUTH_DB.batch(
      ownSpaceStatements(k.env.AUTH_DB, 'user_ada', 'my_user_ada', { now: 1, readyAt: 1 }),
    );
    expect(await (await call('/ai-key')).json()).toMatchObject({
      myWork: { id: 'my_user_ada', canManage: true, noAi: false },
    });
    // Gone, and the next one not made yet (ending-a-space.md).
    k.sql.prepare(`UPDATE own_space SET space_id = 'kept'`).run();
    expect(await (await call('/ai-key')).json()).toMatchObject({ myWork: null });
  });

  it('is no other space’s', async () => {
    addTeam('team_2', [['user_ada', 'admin']]);
    await putKey(PATH, { provider: 'anthropic', key: KEY });
    expect(await (await door({ token: 'jwt-ada', teamId: 'team_2', want: 'key' })).json()).toEqual({
      source: null,
    });
  });

  it('has no personal route beside it: nothing saves, changes, checks or removes one', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE'])
      expect(
        (await call('/ai-key', { method, body: { provider: 'anthropic', key: KEY } })).status,
      ).toBe(405);
    expect((await call('/ai-key/check', { method: 'POST' })).status).toBe(404);
    addTeam('team_1', [['user_ada', 'admin']]);
    const use = await call('/teams/team_1/ai-use', { method: 'PUT', body: { use: 'own' } });
    expect(use.status).toBe(404);
    expect(k.sql.prepare('SELECT * FROM ai_key').all()).toEqual([]);
    expect(k.providerCalls).toEqual([]);
  });

  // Criterion 8: once saved, no answer, log, email or event shows it again.
  it('is never shown again once saved, by any route', async () => {
    const answers = [
      await putKey(PATH, { provider: 'anthropic', key: KEY }),
      await call('/ai-key'),
      await call(PATH, { method: 'PATCH', body: { model: 'claude-haiku-5-5' } }),
      await call(`${PATH}/check`, { method: 'POST' }),
      await call('/teams'),
      await door({ token: 'jwt-ada', teamId: 'my_user_ada', want: 'which' }),
      await call(PATH, { method: 'DELETE' }),
    ];
    await settled();
    expect(answers.map((r) => r.status)).toEqual(answers.map(() => 200));
    expect(await everythingThatLeft(answers)).not.toContain(KEY);
    for (const answer of answers) expect(await answer.clone().text()).not.toContain('sealed');
  });
});
