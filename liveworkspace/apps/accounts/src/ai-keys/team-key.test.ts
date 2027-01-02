// A team's key (liveworkspace/docs/specs/003-accounts/ai-keys.md): who may set, change and remove it, what each
// member is told of it, and what takes it away.
import { beforeEach, describe, expect, it } from 'vitest';
import { leaveAllTeams } from '../teams/closing.ts';
import { removeMember } from '../teams/members.ts';
import { addUser } from '../test-d1.ts';
import { readSpaceKey } from './store.ts';
import {
  KEY,
  TEAM_KEY,
  k,
  BEA,
  useAiKeys,
  call,
  settled,
  addTeam,
  putKey,
  everythingThatLeft,
  TEAM_KEY_ENDING,
} from './ai-keys-test-kit.ts';

useAiKeys();

describe("a team's key", () => {
  beforeEach(() => {
    addTeam('team_1', [
      ['user_ada', 'admin'],
      ['user_bea', 'member'],
      ['user_cy', 'member', 'removed'],
    ]);
  });

  // Security review L1: a team key bills the admin who set it; when they go, it goes, so it never keeps billing
  // someone who can no longer remove it. Written to the team's audit log.
  it('goes with the admin who set it, when they leave or are removed, and only then', async () => {
    k.sql.prepare(`UPDATE team_member SET role = 'admin' WHERE id = 'team_1-user_bea'`).run();
    expect(
      (await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY })).status,
    ).toBe(200);
    // Another member going leaves it.
    const bea = { id: 'user_bea', name: 'Bea', email: 'bea@example.com' };
    addUser(k.sql, { id: 'user_dee', email: 'dee@example.com', name: 'Dee' });
    k.sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
         VALUES ('team_1-user_dee', 'team_1', 'user_dee', 'dee@example.com', 'member', 'joined', 1, 1, 1)`,
      )
      .run();
    expect((await removeMember(k.env.AUTH_DB, bea, 'team_1', 'team_1-user_dee')).ok).toBe(true);
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).not.toBeNull();
    // Ada, who set it, is removed by Bea: the key goes, in the audit log as removed by Bea.
    expect((await removeMember(k.env.AUTH_DB, bea, 'team_1', 'team_1-user_ada')).ok).toBe(true);
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).toBeNull();
    const events = k.sql
      .prepare(`SELECT body FROM index_events_outbox ORDER BY rowid`)
      .all()
      .map((r) => JSON.parse((r as { body: string }).body) as Record<string, unknown>)
      .filter((e) => e.type === 'team_ai_key_changed');
    expect(events.at(-1)).toMatchObject({
      actorId: 'user_bea',
      detail: { change: 'removed', provider: 'openai' },
    });
    expect(JSON.stringify(events)).not.toContain(TEAM_KEY);
  });

  it('goes with the account that set it when the account closes', async () => {
    expect(
      (await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY })).status,
    ).toBe(200);
    await leaveAllTeams(k.env.AUTH_DB, 'user_ada');
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).toBeNull();
  });

  it('is set only by an admin, written to the audit log and emailed to the admins, with no key in either', async () => {
    const saved = await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
    expect(saved.status).toBe(200);
    expect(await saved.clone().json()).toMatchObject({
      teams: [
        { id: 'team_1', canManage: true, key: { provider: 'openai', hint: TEAM_KEY_ENDING } },
      ],
    });
    await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
    await call('/teams/team_1/ai-key', { method: 'PATCH', body: { model: 'gpt-6-luna' } });
    const removed = await call('/teams/team_1/ai-key', { method: 'DELETE' });
    await settled();
    const events = k.sql
      .prepare(`SELECT body FROM index_events_outbox ORDER BY rowid`)
      .all()
      .map(
        (r) =>
          JSON.parse((r as { body: string }).body) as {
            type: string;
            actorId: string;
            detail: Record<string, string>;
          },
      );
    expect(events.map((e) => [e.type, e.actorId, e.detail.change, e.detail.provider])).toEqual([
      ['team_ai_key_changed', 'user_ada', 'set', 'openai'],
      ['team_ai_key_changed', 'user_ada', 'replaced', 'openai'],
      ['team_ai_key_changed', 'user_ada', 'model', 'openai'],
      ['team_ai_key_changed', 'user_ada', 'removed', 'openai'],
    ]);
    // Only the team's joined admins hear of it.
    expect(k.sent.map((m) => [m.to, m.subject])).toEqual([
      ['ada@example.com', 'Team team_1’s AI key was changed'],
      ['ada@example.com', 'Team team_1’s AI key was changed'],
      ['ada@example.com', 'Team team_1’s AI key was changed'],
    ]);
    const leaked = await everythingThatLeft([saved, removed]);
    expect(leaked).not.toContain(TEAM_KEY);
    expect(JSON.stringify(k.sent)).not.toContain(TEAM_KEY_ENDING);
    expect(JSON.stringify(events)).not.toContain(TEAM_KEY_ENDING);
  });

  it('is refused to a member, a removed member and a stranger, and its ending shown only to admins', async () => {
    await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
    k.signedIn = BEA;
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const response = await call('/teams/team_1/ai-key', {
        method,
        body: { provider: 'openai', key: KEY, model: 'gpt-6-luna' },
      });
      expect([response.status, await response.json()]).toEqual([403, { error: 'admin_only' }]);
    }
    const seen = (await (await call('/ai-key')).json()) as {
      teams: { canManage: boolean; key: { hint: string } }[];
    };
    expect(seen.teams).toEqual([
      expect.objectContaining({ canManage: false, key: expect.objectContaining({ hint: '' }) }),
    ]);
    k.signedIn = { ...BEA, id: 'user_cy' };
    expect((await putKey('/teams/team_1/ai-key', { provider: 'openai', key: KEY })).status).toBe(
      404,
    );
    expect((await putKey('/teams/team_nope/ai-key', { provider: 'openai', key: KEY })).status).toBe(
      404,
    );
    expect(((await (await call('/ai-key')).json()) as { teams: unknown[] }).teams).toEqual([]);
    // The member's attempts never reached a provider.
    expect(k.providerCalls).toHaveLength(1);
  });

  it('goes when the team is deleted', async () => {
    await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
    expect((await call('/teams/team_1', { method: 'DELETE' })).status).toBe(200);
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).toBeNull();
  });

  // The provider's check takes seconds: what changed meanwhile is read as the key is written.
  it.each([
    ['the team was deleted', `UPDATE team SET deletedAt = 5 WHERE id = 'team_1'`, 404],
    [
      'they were removed from it',
      `UPDATE team_member SET status = 'removed' WHERE id = 'team_1-user_ada'`,
      404,
    ],
    [
      'they stopped being its admin',
      `UPDATE team_member SET role = 'member' WHERE id = 'team_1-user_ada'`,
      403,
    ],
  ])('is not kept when %s while the provider was asked', async (_, change, status) => {
    k.providerAnswer = () => {
      k.sql.prepare(change).run();
      return new Response('{}', { status: 200 });
    };
    const saved = await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
    expect(saved.status).toBe(status);
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).toBeNull();
    // Nobody is told of a key that was not kept.
    expect(k.sql.prepare('SELECT * FROM index_events_outbox').all()).toEqual([]);
    expect(k.sent).toEqual([]);
  });

  it('is saved by an organisation’s admin who is not in the team', async () => {
    k.sql
      .exec(`INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES ('org_1', 'Org', 1, 1);
      INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES ('org_1', 'user_ada', 1);
      UPDATE team SET organisationId = 'org_1' WHERE id = 'team_1';
      UPDATE team_member SET status = 'removed' WHERE id = 'team_1-user_ada';`);
    expect(
      (await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY })).status,
    ).toBe(200);
    expect(await readSpaceKey(k.env.AUTH_DB, 'team_1')).not.toBeNull();
  });
});
