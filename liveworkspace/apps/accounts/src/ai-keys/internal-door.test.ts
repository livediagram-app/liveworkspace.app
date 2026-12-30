// The internal door (liveworkspace/docs/specs/003-accounts/ai-keys.md): which key it hands out and to whom, and
// that neither a key nor a token is ever logged.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env.ts';
import { addClient } from '../test-d1.ts';
import {
  AI_KEY_INTERNAL_PATH,
  AI_KEY_READERS,
  fromBinding,
  handleAiKeyInternal,
} from './internal.ts';
import {
  CLIENT,
  OTHER_CLIENT,
  NO_APP_CLIENT,
  KEY,
  TEAM_KEY,
  k,
  auth,
  useAiKeys,
  door,
  addTeam,
  putKey,
  everythingThatLeft,
} from './ai-keys-test-kit.ts';

useAiKeys();

describe('the internal door', () => {
  beforeEach(async () => {
    addTeam('team_1', [
      ['user_ada', 'admin'],
      ['user_bea', 'member'],
    ]);
    addTeam('team_2', [['user_ada', 'admin']]);
    await putKey('/ai-key', { provider: 'anthropic', key: KEY });
    await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY });
  });

  it("answers the team's key for a member, else the person's own, else none", async () => {
    const team = await door({ token: 'jwt-bea', teamId: 'team_1', want: 'key' });
    expect(team.headers.get('cache-control')).toBe('no-store');
    expect(await team.json()).toEqual({
      source: 'team',
      provider: 'openai',
      model: 'gpt-6.2-astra',
      key: TEAM_KEY,
    });
    expect(
      await (await door({ token: 'jwt-ada', teamId: 'team_2', want: 'key' })).json(),
    ).toMatchObject({
      source: 'account',
      key: KEY,
    });
    expect(await (await door({ token: 'jwt-ada', want: 'key' })).json()).toMatchObject({
      source: 'account',
    });
    expect(await (await door({ token: 'jwt-bea', want: 'key' })).json()).toEqual({ source: null });
    // `which` names the key that applies, never the key.
    expect(
      await (await door({ token: 'jwt-bea', teamId: 'team_1', want: 'which' })).json(),
    ).toEqual({
      source: 'team',
      provider: 'openai',
      model: 'gpt-6.2-astra',
    });
  });

  it("never answers a team's key to someone not joined to it, read now", async () => {
    // Bea leaves team 1: her next call has no team key, whatever her token says.
    k.sql.prepare(`UPDATE team_member SET status = 'removed' WHERE id = 'team_1-user_bea'`).run();
    expect(await (await door({ token: 'jwt-bea', teamId: 'team_1', want: 'key' })).json()).toEqual({
      source: null,
    });
    // A team deleted: nobody gets its key, even before the row goes.
    k.sql.prepare(`UPDATE team SET deletedAt = 2 WHERE id = 'team_1'`).run();
    expect(
      await (await door({ token: 'jwt-ada', teamId: 'team_1', want: 'key' })).json(),
    ).toMatchObject({
      source: 'account',
    });
  });

  it('refuses anything that came from outside, through a router, or without both proofs', async () => {
    const outside: Record<string, string>[] = [
      { 'cf-connecting-ip': '203.0.113.9' },
      { 'x-liveworkspace-proxy': 'liveknowledge.app' },
      { 'x-liveworkspace-client-ip': '203.0.113.9' },
    ];
    for (const headers of outside) {
      const response = await door({ token: 'jwt-ada', want: 'key' }, headers);
      expect([response.status, await response.text()]).toEqual([404, 'Not found']);
    }
    const get = await handleAiKeyInternal(
      new Request(`http://accounts${AI_KEY_INTERNAL_PATH}`),
      k.env,
      auth,
    );
    expect(get.status).toBe(404);
    // Security review L3: a public path that normalises onto the door (dot segments, encoded or not) arrives from the
    // internet, so with Cloudflare's CF-Connecting-IP, which no client can strip: refused, with full proofs too.
    for (const path of [
      '/api/account/../../internal/ai-key',
      '/api/account/%2e%2e/%2e%2e/internal/ai-key',
    ]) {
      const request = new Request(`https://www.liveworkspace.app${path}`, {
        method: 'POST',
        headers: { authorization: CLIENT, 'cf-connecting-ip': '203.0.113.9' },
        body: JSON.stringify({ token: 'jwt-ada', want: 'key' }),
      });
      expect(new URL(request.url).pathname).toBe(AI_KEY_INTERNAL_PATH);
      const response = await handleAiKeyInternal(request, k.env, auth);
      expect([response.status, await response.text()]).toEqual([404, 'Not found']);
    }
    const refusals: [Response, number, string][] = [
      // No client, a wrong client secret.
      [await door({ token: 'jwt-ada', want: 'key' }, {}, ''), 401, 'invalid_client'],
      [
        await door({ token: 'jwt-ada', want: 'key' }, {}, `Basic ${btoa('liveknowledge:wrong')}`),
        401,
        'invalid_client',
      ],
      // No token: no "give me account X's key" by id.
      [await door({ userId: 'user_ada', want: 'key' }), 400, 'access_token_required'],
      [await door({ token: 'forged', want: 'key' }), 401, 'invalid_token'],
      // A token minted for another app is not this app's to forward.
      [await door({ token: 'jwt-ada-planner', want: 'key' }), 401, 'invalid_token'],
      // A guest has no key.
      [await door({ token: 'jwt-guest', want: 'key' }), 401, 'invalid_token'],
      [await door({ token: 'jwt-ada', teamId: 7, want: 'key' }), 400, 'invalid_team'],
      [await door({ token: 'jwt-ada', teamId: 'x'.repeat(101), want: 'key' }), 400, 'invalid_team'],
      [await door({ token: 'jwt-ada', want: 'everything' }), 400, 'invalid_want'],
    ];
    for (const [response, status, code] of refusals) {
      expect([response.status, await response.json()]).toEqual([status, { error: code }]);
    }
    expect(fromBinding(new Request('http://accounts/x'))).toBe(true);
  });

  it('answers the other client its own person only', async () => {
    const response = await door({ token: 'jwt-ada-planner', want: 'which' }, {}, OTHER_CLIENT);
    expect(await response.json()).toMatchObject({ source: 'account' });
  });

  // Security review M2: `which` (every page read of AI Settings) and `key` (a model call) are counted apart, so
  // reading which key applies never uses up the calls a model needs.
  it('limits reads per account, which and key apart', async () => {
    const limit = vi.fn(async ({ key }: { key: string }) => ({
      success: key.startsWith('which:'),
    }));
    k.env = { ...k.env, AI_KEY_LIMITER: { limit } } as unknown as Env;
    const response = await door({ token: 'jwt-ada', want: 'key' });
    expect([response.status, await response.json()]).toEqual([429, { error: 'rate_limited' }]);
    expect((await door({ token: 'jwt-ada', want: 'which' })).status).toBe(200);
    expect(limit.mock.calls.map(([arg]) => arg.key)).toEqual(['key:user_ada', 'which:user_ada']);
  });

  // Security review L4: only an app that calls a model is handed a key; any app may ask which applies.
  it('names every product as a key reader, and nothing else', () => {
    expect([...AI_KEY_READERS].sort()).toEqual([
      'livedesign.app',
      'livediagram.app',
      'livedocuments.app',
      'livehuddle.app',
      'liveknowledge.app',
      'liveplanner.app',
      'livesites.app',
    ]);
  });

  it('hands a key only to an app that calls a model', async () => {
    addClient(k.sql, 'no-app', null);
    const key = await door({ token: 'jwt-ada-no-app', want: 'key' }, {}, NO_APP_CLIENT);
    expect([key.status, await key.clone().json()]).toEqual([403, { error: 'not_a_key_reader' }]);
    const which = await door({ token: 'jwt-ada-no-app', want: 'which' }, {}, NO_APP_CLIENT);
    expect(which.status).toBe(200);
    expect(await everythingThatLeft([key, which])).not.toContain(KEY);
  });

  it('says a stored key could not be read, and nothing of it, when the secret no longer opens it', async () => {
    k.env = { ...k.env, AI_KEY_SECRET: '1:a-different-secret-of-thirty-two-characters' } as Env;
    const response = await door({ token: 'jwt-ada', want: 'key' });
    expect([response.status, await response.clone().json()]).toEqual([
      409,
      { error: 'ai_key_unreadable', source: 'account' },
    ]);
    expect(await everythingThatLeft([response])).not.toContain(KEY);
  });

  it('logs nothing of a key or a token', async () => {
    const responses = [
      await door({ token: 'jwt-ada', want: 'key' }),
      await door({ token: 'jwt-bea', teamId: 'team_1', want: 'key' }),
    ];
    expect(JSON.stringify(k.logged)).not.toMatch(/jwt-|sk-/);
    // The plain keys left only in the two answers that carry them.
    const rest = (await everythingThatLeft([])).replace(/"sealed":"[^"]+"/g, '');
    expect(rest).not.toContain(KEY);
    expect(rest).not.toContain(TEAM_KEY);
    expect(responses.every((r) => r.status === 200)).toBe(true);
  });
});
