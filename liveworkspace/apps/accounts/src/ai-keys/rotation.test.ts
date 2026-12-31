// Rotating the secret keys are sealed under (liveworkspace/docs/specs/003-accounts/ai-keys.md).
import { describe, expect, it } from 'vitest';
import type { Env } from '../env.ts';
import { addUser } from '../test-d1.ts';
import { aiKeySecrets, sealAiKey } from './seal.ts';
import { resealAiKeys } from './store.ts';
import { KEY, TEAM_KEY, SECRET, k, TOKENS, useAiKeys, door } from './ai-keys-test-kit.ts';

useAiKeys();

describe('rotating the master secret', () => {
  // Security review L5: rows left from an older rotation, which neither secret opens, never stall the sweep.
  it('re-seals the previous version only, so rows from an older rotation never stall it', async () => {
    const insert = k.sql.prepare(
      `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
       VALUES ('team', ?, 'anthropic', 'claude-fable-5-2', ?, ?, '', 'x', ?)`,
    );
    for (let i = 0; i < 60; i++) insert.run(`team_old${i}`, '1.AAAA.AAAA.AAAA', 1, i);
    const previous = aiKeySecrets({ AI_KEY_SECRET: `2:${'p'.repeat(32)}` })!;
    const { sealed } = await sealAiKey(previous, 'team:team_new', 'anthropic', TEAM_KEY);
    insert.run('team_new', sealed, 2, 100);
    const rotated = aiKeySecrets({
      AI_KEY_SECRET: `3:${'n'.repeat(32)}`,
      AI_KEY_SECRET_PREVIOUS: `2:${'p'.repeat(32)}`,
    })!;
    expect(await resealAiKeys(k.env.AUTH_DB, rotated)).toEqual({
      resealed: 1,
      unreadable: 0,
      left: 60,
    });
    expect(
      k.sql.prepare(`SELECT key_version FROM ai_key WHERE owner_id = 'team_new'`).get(),
    ).toEqual({ key_version: 3 });
  });

  it('re-seals every row under the new secret, then the old one can go', async () => {
    for (let i = 0; i < 3; i++) addUser(k.sql, { id: `user_r${i}`, email: `r${i}@example.com` });
    const old = aiKeySecrets({ AI_KEY_SECRET: SECRET })!;
    for (let i = 0; i < 3; i++) {
      const { sealed } = await sealAiKey(old, `team:my_user_r${i}`, 'anthropic', `${KEY}${i}`);
      k.sql
        .prepare(
          `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
           VALUES ('team', ?, 'anthropic', 'claude-fable-5-2', ?, 1, '', ?, ?)`,
        )
        .run(`my_user_r${i}`, sealed, `user_r${i}`, i);
    }
    // One row no secret opens: counted, left.
    k.sql
      .prepare(
        `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
         VALUES ('team', 'team_gone', 'anthropic', 'claude-fable-5-2', '1.AAAA.AAAA.AAAA', 1, '', 'x', 9)`,
      )
      .run();
    const rotated = aiKeySecrets({
      AI_KEY_SECRET: '2:the-new-secret-of-thirty-two-characters-or-more',
      AI_KEY_SECRET_PREVIOUS: SECRET,
    })!;
    expect(await resealAiKeys(k.env.AUTH_DB, aiKeySecrets({ AI_KEY_SECRET: SECRET })!)).toEqual({
      resealed: 0,
      unreadable: 0,
      left: 0,
    });
    expect(await resealAiKeys(k.env.AUTH_DB, rotated, 2)).toEqual({
      resealed: 2,
      unreadable: 0,
      left: 2,
    });
    expect(await resealAiKeys(k.env.AUTH_DB, rotated, 2)).toEqual({
      resealed: 1,
      unreadable: 1,
      left: 1,
    });

    // With only the new secret, every re-sealed key still answers.
    k.env = { ...k.env, AI_KEY_SECRET: '2:the-new-secret-of-thirty-two-characters-or-more' } as Env;
    TOKENS['jwt-r2'] = { sub: 'user_r2', client_id: 'liveknowledge' };
    expect(
      await (await door({ token: 'jwt-r2', teamId: 'my_user_r2', want: 'key' })).json(),
    ).toMatchObject({
      key: `${KEY}2`,
    });
    delete TOKENS['jwt-r2'];
  });

  it('leaves a row replaced while it ran', async () => {
    const old = aiKeySecrets({ AI_KEY_SECRET: SECRET })!;
    const { sealed } = await sealAiKey(old, 'team:my_user_ada', 'anthropic', KEY);
    k.sql
      .prepare(
        `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
         VALUES ('team', 'my_user_ada', 'anthropic', 'claude-fable-5-2', ?, 1, '', 'user_ada', 1)`,
      )
      .run(sealed);
    const db = k.env.AUTH_DB;
    // The person saves a new key between the sweep's read and its write.
    const racing = new Proxy(db, {
      get(target, key) {
        if (key !== 'prepare') return Reflect.get(target, key);
        return (query: string) => {
          if (query.startsWith('UPDATE ai_key SET sealed')) {
            k.sql
              .prepare(`UPDATE ai_key SET sealed = 'replaced' WHERE owner_id = 'my_user_ada'`)
              .run();
          }
          return target.prepare(query);
        };
      },
    });
    const rotated = aiKeySecrets({
      AI_KEY_SECRET: '2:new-secret-of-thirty-two-characters-or-more',
      AI_KEY_SECRET_PREVIOUS: SECRET,
    })!;
    expect(await resealAiKeys(racing, rotated)).toMatchObject({ resealed: 0 });
    expect(k.sql.prepare(`SELECT sealed FROM ai_key`).get()).toEqual({ sealed: 'replaced' });
  });
});
