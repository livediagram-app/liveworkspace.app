// A key goes with the person who added it (liveworkspace/docs/specs/003-accounts/ai-keys.md "When people join and
// leave"): when they leave, are removed, stop being the organisation's admin or close their account; the space's
// remaining admins are told once, with the space and the company, never the key.
import { beforeEach, describe, expect, it } from 'vitest';
import { closeAccount } from '../delete-account.ts';
import { storeDeletionCode } from '../deletion-code.ts';
import { deleteAccountConfig } from '../closing-config.ts';
import { readSpaceKey } from './store.ts';
import {
  ADA,
  BEA,
  TEAM_KEY,
  addTeam,
  auth,
  call,
  k,
  putKey,
  settled,
  useAiKeys,
  TEAM_KEY_ENDING,
} from './ai-keys-test-kit.ts';

useAiKeys();

const PATH = '/teams/team_1/ai-key';
const saveAs = async (who: typeof ADA, path = PATH) => {
  k.signedIn = who;
  expect((await putKey(path, { provider: 'openai', key: TEAM_KEY })).status).toBe(200);
  await settled();
  k.sent = [];
};
const told = async () => {
  await settled();
  return k.sent.map((m) => [m.to, m.subject]);
};
const held = (id = 'team_1') => readSpaceKey(k.env.AUTH_DB, id);

describe('a key whose setter goes', () => {
  beforeEach(() => {
    addTeam('team_1', [
      ['user_ada', 'admin'],
      ['user_bea', 'admin'],
      ['user_cy', 'member'],
    ]);
  });

  it('goes when they are removed, telling the admins who remain once, with no key', async () => {
    await saveAs(ADA);
    k.signedIn = BEA;
    expect((await call('/teams/team_1/members/team_1-user_ada', { method: 'DELETE' })).status).toBe(
      200,
    );
    expect(await held()).toBeNull();
    expect(await told()).toEqual([['bea@example.com', 'Team team_1 no longer has an AI key']]);
    const { text } = k.sent[0]!;
    expect(text).toContain('Ada');
    expect(text).toContain('OpenAI');
    expect(text).toContain('Team team_1');
    expect(JSON.stringify(k.sent)).not.toContain(TEAM_KEY);
    expect(JSON.stringify(k.sent)).not.toContain(TEAM_KEY_ENDING);
    // Gone already: trying again tells nobody.
    await call('/teams/team_1/members/team_1-user_ada', { method: 'DELETE' });
    expect(await told()).toHaveLength(1);
  });

  it('goes when they leave, and tells nobody when someone else’s key stays', async () => {
    await saveAs(ADA);
    k.signedIn = BEA;
    await call('/teams/team_1/members/team_1-user_bea', { method: 'DELETE' });
    expect(await held()).not.toBeNull();
    expect(await told()).toEqual([]);
    k.sql.prepare(`UPDATE team_member SET status = 'joined' WHERE id = 'team_1-user_bea'`).run();
    k.signedIn = ADA;
    await call('/teams/team_1/members/team_1-user_ada', { method: 'DELETE' });
    expect(await held()).toBeNull();
    expect(await told()).toEqual([['bea@example.com', 'Team team_1 no longer has an AI key']]);
  });

  it('goes when they close their account, in every space they had set one', async () => {
    await saveAs(ADA);
    await saveAs(ADA, '/teams/my_user_ada/ai-key');
    await storeDeletionCode(k.env.AUTH_DB, 'user_ada', '123456');
    const context = {
      ...auth,
      $context: Promise.resolve({
        internalAdapter: {
          deleteUser: async (id: string) =>
            void k.sql.prepare('DELETE FROM "user" WHERE id = ?').run(id),
        },
      }),
    } as unknown as typeof auth;
    const closed = await closeAccount(
      k.env.AUTH_DB,
      'user_ada',
      '123456',
      deleteAccountConfig(k.env, (p) => void k.waits.push(p), context),
    );
    expect(closed.status).toBe(200);
    expect(k.sql.prepare('SELECT * FROM ai_key').all()).toEqual([]);
    expect(await told()).toEqual([['bea@example.com', 'Team team_1 no longer has an AI key']]);
    expect(k.sent[0]!.text).toContain('closed their account');
  });

  it('goes when another admin of someone’s My Work who set it is removed, and its owner is told', async () => {
    addTeam('my_user_ada', [
      ['user_ada', 'admin'],
      ['user_bea', 'admin'],
    ]);
    await saveAs(BEA, '/teams/my_user_ada/ai-key');
    k.signedIn = ADA;
    await call('/teams/my_user_ada/members/my_user_ada-user_bea', { method: 'DELETE' });
    expect(await held('my_user_ada')).toBeNull();
    expect(await told()).toEqual([['ada@example.com', 'My Work no longer has an AI key']]);
  });

  it('goes with an organisation’s admin who set it in a team they never joined', async () => {
    k.sql
      .exec(`INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES ('org_1', 'Org', 1, 1);
      INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES ('org_1', 'user_ada', 1);
      INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES ('org_1', 'user_bea', 1);
      UPDATE team SET organisationId = 'org_1' WHERE id = 'team_1';
      UPDATE team_member SET status = 'removed' WHERE id = 'team_1-user_ada';`);
    await saveAs(ADA);
    k.signedIn = BEA;
    const gone = await call('/organisations/org_1/admins/user_ada', { method: 'DELETE' });
    expect(gone.status).toBe(200);
    expect(await held()).toBeNull();
    expect(await told()).toEqual([['bea@example.com', 'Team team_1 no longer has an AI key']]);
  });
});
