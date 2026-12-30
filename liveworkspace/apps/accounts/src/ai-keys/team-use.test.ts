// A member's choice in a team's work, and a saved key's health check (liveworkspace/docs/specs/003-accounts/ai-keys.md
// "Your choice in a team's work", "Checking a saved key"): who may set it, what the key door then answers for each role,
// what takes it away, and that a check spends nothing, keeps nothing and never lets a key out.
import { beforeEach, describe, expect, it } from 'vitest';
import { deleteTeam } from '../teams/manage.ts';
import { leaveAllTeams, removeMember } from '../teams/members.ts';
import { isAiKeyPath } from './routes.ts';
import { deleteAccountAiKey, readAiTeamUse } from './store.ts';
import {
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
} from './ai-keys-test-kit.ts';

useAiKeys();

const setUse = (team: string, use: unknown) =>
  call(`/teams/${team}/ai-use`, { method: 'PUT', body: { use } });
const ask = (teamId?: string, token = 'jwt-ada', want: 'key' | 'which' = 'which') =>
  door({ token, want, ...(teamId ? { teamId } : {}) });
const uses = () => k.sql.prepare('SELECT user_id, team_id, source FROM ai_team_use').all();

describe("a member's choice in a team's work", () => {
  beforeEach(() => {
    addTeam('team_1', [
      ['user_ada', 'member'],
      ['user_bea', 'admin'],
      ['user_cy', 'member', 'removed'],
    ]);
  });

  it('is My Own Key until picked, so the door answers as before', async () => {
    expect((await putKey('/ai-key', { provider: 'anthropic', key: KEY })).status).toBe(200);
    const state = (await (await call('/ai-key')).json()) as { teams: { use: string }[] };
    expect(state.teams[0]!.use).toBe('own');
    expect(await (await ask('team_1')).json()).toMatchObject({ source: 'account' });
  });

  it('picked as built-in AI, skips the member’s own key in that team’s work only', async () => {
    expect((await putKey('/ai-key', { provider: 'anthropic', key: KEY })).status).toBe(200);
    const set = await setUse('team_1', 'built-in');
    expect(set.status).toBe(200);
    expect(((await set.json()) as { teams: { use: string }[] }).teams[0]!.use).toBe('built-in');
    // In the team's work: built-in AI, for `which` and `key` alike.
    expect(await (await ask('team_1')).json()).toEqual({ source: null });
    expect(await (await ask('team_1', 'jwt-ada', 'key')).json()).toEqual({ source: null });
    // Their own work, and another team's, keep their key.
    expect(await (await ask()).json()).toMatchObject({ source: 'account' });
    addTeam('team_2', [['user_ada', 'member']]);
    expect(await (await ask('team_2')).json()).toMatchObject({ source: 'account' });
    // Picked back: their key again.
    expect((await setUse('team_1', 'own')).status).toBe(200);
    expect(await (await ask('team_1', 'jwt-ada', 'key')).json()).toMatchObject({
      source: 'account',
      key: KEY,
    });
  });

  it("never moves the team's key, and an admin's No AI still wins", async () => {
    k.signedIn = BEA;
    expect(
      (await putKey('/teams/team_1/ai-key', { provider: 'openai', key: TEAM_KEY })).status,
    ).toBe(200);
    expect((await setUse('team_1', 'built-in')).status).toBe(200);
    // Bea, an admin, picked built-in AI: the team's key still answers her in its work.
    expect(await (await ask('team_1', 'jwt-bea')).json()).toMatchObject({ source: 'team' });
    // The admins turn AI off in the team's work: refused for everyone, whatever they picked.
    expect(
      (await call('/teams/team_1/ai-off', { method: 'PUT', body: { off: true } })).status,
    ).toBe(200);
    expect((await ask('team_1', 'jwt-bea')).status).toBe(403);
    expect(await (await ask('team_1', 'jwt-bea')).json()).toMatchObject({
      error: 'ai_off',
      by: 'team',
    });
  });

  it('is set by each member for themselves only, admin or not, and never for a team they are not in', async () => {
    // Ada, a member.
    expect((await setUse('team_1', 'built-in')).status).toBe(200);
    // Bea, an admin, keeps her own, unchanged by Ada's.
    expect(await readAiTeamUse(k.env.AUTH_DB, 'user_bea', 'team_1')).toBe('own');
    k.signedIn = BEA;
    expect((await setUse('team_1', 'built-in')).status).toBe(200);
    // Cy was removed: no choice for a team he left; nor for a team that does not exist.
    k.signedIn = { id: 'user_cy', name: 'Cy', email: 'cy@example.com', emailVerified: true };
    expect((await setUse('team_1', 'built-in')).status).toBe(404);
    expect((await setUse('team_nope', 'built-in')).status).toBe(404);
    expect(uses()).toHaveLength(2);
  });

  it('refuses anything but own or built-in, and any method but PUT', async () => {
    expect((await setUse('team_1', 'off')).status).toBe(400);
    expect(await (await setUse('team_1', 'off')).json()).toMatchObject({ error: 'invalid_use' });
    expect((await setUse('team_1', undefined)).status).toBe(400);
    expect((await call('/teams/team_1/ai-use')).status).toBe(405);
  });

  it('goes with the member when they leave or are removed, with the team, and with the account', async () => {
    addTeam('team_2', [['user_ada', 'admin']]);
    expect((await setUse('team_1', 'built-in')).status).toBe(200);
    expect((await setUse('team_2', 'built-in')).status).toBe(200);
    k.signedIn = BEA;
    expect((await setUse('team_1', 'built-in')).status).toBe(200);
    // Ada is removed from team_1 by Bea: hers there goes, Bea's stays.
    const bea = { id: 'user_bea', name: 'Bea', email: 'bea@example.com' };
    expect((await removeMember(k.env.AUTH_DB, bea, 'team_1', 'team_1-user_ada')).ok).toBe(true);
    expect(uses()).toEqual([
      { user_id: 'user_ada', team_id: 'team_2', source: 'built-in' },
      { user_id: 'user_bea', team_id: 'team_1', source: 'built-in' },
    ]);
    // team_1 is deleted: every member's choice in it goes.
    expect((await deleteTeam(k.env.AUTH_DB, bea, 'team_1')).ok).toBe(true);
    expect(uses()).toEqual([{ user_id: 'user_ada', team_id: 'team_2', source: 'built-in' }]);
    // Ada's account closes: hers go too.
    await leaveAllTeams(k.env.AUTH_DB, 'user_ada');
    expect(uses()).toEqual([]);
    k.sql
      .prepare(
        `INSERT INTO ai_team_use (user_id, team_id, source, set_at) VALUES ('user_ada', 'x', 'own', 1)`,
      )
      .run();
    await deleteAccountAiKey(k.env.AUTH_DB, 'user_ada');
    expect(uses()).toEqual([]);
  });
});

describe('checking a saved key', () => {
  const check = (path = '/ai-key/check') => call(path, { method: 'POST' });

  it('asks the provider with the saved key, answers its health and keeps nothing', async () => {
    expect((await putKey('/ai-key', { provider: 'anthropic', key: KEY })).status).toBe(200);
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
    expect((await putKey('/ai-key', { provider: 'anthropic', key: KEY })).status).toBe(200);
    k.env = {
      ...k.env,
      AI_KEY_SECRET: '2:another-master-secret-of-thirty-two-characters',
    } as typeof k.env;
    expect(await (await check()).json()).toMatchObject({ health: { state: 'unreadable' } });
  });

  it('refuses with no key, no secret, past its limit, a GET, and a team key to anyone but its admins', async () => {
    expect((await check()).status).toBe(404);
    expect((await call('/ai-key/check')).status).toBe(405);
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
  it('name the check and the choice, and nothing beside them', () => {
    expect(isAiKeyPath(['ai-key', 'check'])).toBe(true);
    expect(isAiKeyPath(['teams', 't', 'ai-key', 'check'])).toBe(true);
    expect(isAiKeyPath(['teams', 't', 'ai-use'])).toBe(true);
    expect(isAiKeyPath(['ai-use'])).toBe(false);
    expect(isAiKeyPath(['ai-off', 'check'])).toBe(false);
    expect(isAiKeyPath(['teams', 't', 'ai-off', 'check'])).toBe(false);
  });
});
