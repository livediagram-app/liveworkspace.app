// A saved key's health check (liveworkspace/docs/specs/003-accounts/ai-keys.md "Checking a saved key"): a check spends
// nothing, keeps nothing and never lets a key out.
import { describe, expect, it } from 'vitest';
import { isAiKeyPath } from './routes.ts';
import {
  BEA,
  KEY,
  TEAM_KEY,
  addTeam,
  call,
  everythingThatLeft,
  k,
  putKey,
  settled,
  useAiKeys,
} from './ai-keys-test-kit.ts';

useAiKeys();

describe('checking a saved key', () => {
  const check = (path = '/teams/my_user_ada/ai-key/check') => call(path, { method: 'POST' });

  it('asks the provider with the saved key, answers its health and keeps nothing', async () => {
    expect(
      (await putKey('/teams/my_user_ada/ai-key', { provider: 'anthropic', key: KEY })).status,
    ).toBe(200);
    k.providerCalls = [];
    const working = await check();
    expect(working.status).toBe(200);
    expect(await working.clone().json()).toMatchObject({ health: { state: 'working' } });
    // One call, to the provider's own host, with the key as it expects it.
    expect(k.providerCalls).toHaveLength(1);
    expect(k.providerCalls[0]!.url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/models\//);
    k.providerAnswer = () => new Response('{}', { status: 402 });
    const broke = await check();
    expect(await broke.clone().json()).toMatchObject({ health: { state: 'no-credit' } });
    k.providerAnswer = () => new Response('{}', { status: 401 });
    const rejected = await check();
    expect(await rejected.clone().json()).toMatchObject({ health: { state: 'rejected' } });
    k.providerAnswer = () => new Response('{}', { status: 529 });
    const busy = await check();
    expect(await busy.clone().json()).toMatchObject({ health: { state: 'unreachable' } });
    await settled();
    // The key is in no answer, log or email the checks made.
    expect(await everythingThatLeft([working, broke, rejected, busy])).not.toContain(KEY);
  });

  it('says a key that no longer opens is unreadable', async () => {
    expect(
      (await putKey('/teams/my_user_ada/ai-key', { provider: 'anthropic', key: KEY })).status,
    ).toBe(200);
    k.env = {
      ...k.env,
      AI_KEY_SECRET: '2:another-master-secret-of-thirty-two-characters',
    } as typeof k.env;
    expect(await (await check()).json()).toMatchObject({ health: { state: 'unreadable' } });
  });

  it('refuses with no key, no secret, past its limit, a GET, and a team key to anyone but its admins', async () => {
    expect((await check()).status).toBe(404);
    expect((await call('/teams/my_user_ada/ai-key/check')).status).toBe(405);
    addTeam('team_1', [
      ['user_ada', 'member'],
      ['user_bea', 'admin'],
    ]);
    expect((await check('/teams/team_1/ai-key/check')).status).toBe(403);
    expect((await check('/teams/team_2/ai-key/check')).status).toBe(404);
    k.signedIn = BEA;
    expect(
      (await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY })).status,
    ).toBe(200);
    expect(await (await check('/teams/team_1/ai-key/check')).json()).toMatchObject({
      health: { state: 'working' },
    });
    k.env = {
      ...k.env,
      AI_KEY_WRITE_LIMITER: {
        limit: async ({ key }: { key: string }) => ({ success: !key.startsWith('check:') }),
      },
    } as unknown as typeof k.env;
    expect((await check('/teams/team_1/ai-key/check')).status).toBe(429);
    k.env = { ...k.env, AI_KEY_SECRET: undefined } as unknown as typeof k.env;
    expect((await check('/teams/team_1/ai-key/check')).status).toBe(503);
  });
});

describe('the AI routes', () => {
  // Named so the bearer door's live-session check covers every write here, as for a key's.
  it("name the state, a space's key and its check, and nothing of a personal key", () => {
    expect(isAiKeyPath(['ai-key'])).toBe(true);
    expect(isAiKeyPath(['ai-key', 'check'])).toBe(false);
    expect(isAiKeyPath(['teams', 't', 'ai-key', 'check'])).toBe(true);
    expect(isAiKeyPath(['teams', 't', 'ai-use'])).toBe(false);
    expect(isAiKeyPath(['ai-off', 'check'])).toBe(false);
    expect(isAiKeyPath(['teams', 't', 'ai-off', 'check'])).toBe(false);
  });
});
