// Moving a personal key to its owner's My Work (liveworkspace/docs/specs/003-accounts/ai-keys.md "Moving a personal
// key"): works without being typed again, never in another space, once, and never over a key My Work already has.
import { describe, expect, it } from 'vitest';
import type { Env } from '../env.ts';
import { aiKeySecrets, sealAiKey } from './seal.ts';
import { moveAccountKeys, readSpaceKey } from './store.ts';
import {
  KEY,
  SECRET,
  TEAM_KEY,
  addTeam,
  door,
  k,
  putKey,
  useAiKeys,
  KEY_ENDING,
} from './ai-keys-test-kit.ts';

useAiKeys();

const secrets = () => aiKeySecrets(k.env)!;
async function personal(user: string, key = KEY, from = secrets()) {
  const { sealed, version } = await sealAiKey(from, `account:${user}`, 'anthropic', key);
  k.sql
    .prepare(
      `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
       VALUES ('account', ?, 'anthropic', 'claude-haiku-5-5', ?, ?, '${KEY_ENDING}', ?, 7)`,
    )
    .run(user, sealed, version, user);
  return sealed;
}
const rows = () =>
  k.sql.prepare('SELECT owner_kind AS kind, owner_id AS id FROM ai_key ORDER BY owner_id').all();
const move = () => moveAccountKeys(k.env.AUTH_DB, secrets());
const ask = async (token: string, teamId: string) =>
  (await door({ token, teamId, want: 'key' })).json();

describe('moving personal keys', () => {
  it('makes each its owner’s My Work key, working at once there and nowhere else', async () => {
    addTeam('team_2', [
      ['user_ada', 'admin'],
      ['user_bea', 'admin'],
    ]);
    await personal('user_ada');
    await personal('user_bea', TEAM_KEY);
    expect(await move()).toEqual({ moved: 2, dropped: 0, unreadable: 0 });
    expect(rows()).toEqual([
      { kind: 'team', id: 'my_user_ada' },
      { kind: 'team', id: 'my_user_bea' },
    ]);
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).toMatchObject({
      model: 'claude-haiku-5-5',
      hint: KEY_ENDING,
      setBy: 'user_ada',
      setAt: 7,
    });
    expect(await ask('jwt-ada', 'my_user_ada')).toMatchObject({ key: KEY });
    expect(await ask('jwt-bea', 'my_user_bea')).toMatchObject({ key: TEAM_KEY });
    expect(await ask('jwt-bea', 'my_user_ada')).toEqual({ source: null });
    expect(await ask('jwt-ada', 'team_2')).toEqual({ source: null });
    // Again: nothing left to do.
    expect(await move()).toEqual({ moved: 0, dropped: 0, unreadable: 0 });
    expect(JSON.stringify(k.logged)).not.toMatch(/sk-/);
  });

  it('keeps the key My Work already has, and lets the old one go', async () => {
    await putKey('/teams/my_user_ada/ai-key', { provider: 'openai', key: TEAM_KEY });
    await personal('user_ada');
    expect(await move()).toEqual({ moved: 0, dropped: 1, unreadable: 0 });
    expect(rows()).toEqual([{ kind: 'team', id: 'my_user_ada' }]);
    expect(await ask('jwt-ada', 'my_user_ada')).toMatchObject({ key: TEAM_KEY });
  });

  it('leaves one it can’t open unused, counted, and never stalls behind it', async () => {
    const other = aiKeySecrets({ AI_KEY_SECRET: '1:some-other-secret-of-thirty-two-characters' })!;
    await personal('user_ada', KEY, other);
    await personal('user_bea', TEAM_KEY);
    expect(await move()).toEqual({ moved: 1, dropped: 0, unreadable: 1 });
    expect(rows()).toEqual([
      { kind: 'team', id: 'my_user_bea' },
      { kind: 'account', id: 'user_ada' },
    ]);
    expect(await ask('jwt-ada', 'my_user_ada')).toEqual({ source: null });
  });

  it('opens one still sealed under the previous secret', async () => {
    await personal('user_ada');
    k.env = {
      ...k.env,
      AI_KEY_SECRET: '2:the-new-secret-of-thirty-two-characters-or-more',
      AI_KEY_SECRET_PREVIOUS: SECRET,
    } as Env;
    expect(await move()).toMatchObject({ moved: 1 });
    expect(await ask('jwt-ada', 'my_user_ada')).toMatchObject({ key: KEY });
  });

  it('writes nothing when the row changed, or went, between its read and its write', async () => {
    for (const change of [
      `UPDATE ai_key SET model = 'claude-fable-5-2' WHERE owner_id = 'user_ada'`,
      `DELETE FROM ai_key WHERE owner_id = 'user_ada'`,
    ]) {
      k.sql.exec('DELETE FROM ai_key');
      await personal('user_ada');
      const db = k.env.AUTH_DB;
      const racing = new Proxy(db, {
        get(target, key) {
          if (key !== 'batch') return Reflect.get(target, key);
          return (statements: D1PreparedStatement[]) => {
            k.sql.prepare(change).run();
            return target.batch(statements);
          };
        },
      });
      expect(await moveAccountKeys(racing, secrets())).toMatchObject({ moved: 0 });
      expect(await readSpaceKey(db, 'my_user_ada')).toBeNull();
    }
  });
});
