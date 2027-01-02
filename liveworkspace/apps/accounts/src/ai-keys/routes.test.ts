// The AI key routes (liveworkspace/docs/specs/003-accounts/ai-keys.md), end to end over an in-memory D1: My Work's key,
// No AI for a person, a team or an organisation, and the routes through an app by bearer. What is ever answered, and a
// planted key looked for in everything that leaves.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setBearerVerifier } from '../bearer.ts';
import type { Env } from '../env.ts';
import { readSpaceKey } from './store.ts';
import {
  KEY,
  TEAM_KEY,
  k,
  ADA,
  BEA,
  useAiKeys,
  call,
  settled,
  door,
  addTeam,
  putKey,
  everythingThatLeft,
  KEY_ENDING,
} from './ai-keys-test-kit.ts';

useAiKeys();

const MY_WORK_KEY = '/teams/my_user_ada/ai-key';

describe('My Work’s key', () => {
  it('is checked with the provider, sealed, and only ever answered as its state', async () => {
    const empty = await call('/ai-key');
    expect(await empty.clone().json()).toMatchObject({
      available: true,
      key: null,
      myWork: { id: 'my_user_ada', shared: false, key: null },
      teams: [],
    });

    const saved = await putKey(MY_WORK_KEY, {
      provider: 'anthropic',
      model: 'claude-fable-5-2',
      key: ` ${KEY} `,
    });
    expect(saved.status).toBe(200);
    expect(await saved.clone().json()).toMatchObject({
      key: null,
      myWork: { key: { provider: 'anthropic', model: 'claude-fable-5-2', hint: KEY_ENDING } },
    });
    expect(k.providerCalls).toEqual([
      expect.objectContaining({ url: 'https://api.anthropic.com/v1/models/claude-fable-5-2' }),
    ]);
    const row = await readSpaceKey(k.env.AUTH_DB, 'my_user_ada');
    expect(row).toMatchObject({
      provider: 'anthropic',
      keyVersion: 1,
      hint: KEY_ENDING,
      setBy: 'user_ada',
    });
    expect(saved.headers.get('cache-control')).toBe('no-store');

    await settled();
    expect(k.sent.map((m) => [m.to, m.subject])).toEqual([
      ['ada@example.com', 'My Work’s AI key was changed'],
    ]);
    expect(k.sent[0]!.text).toContain('Anthropic');
    expect(k.sent[0]!.text).toContain('added');

    const leaked = await everythingThatLeft([empty, saved, await call('/ai-key')]);
    expect(leaked).not.toContain(KEY);
    expect(leaked).not.toContain(KEY.slice(0, -4));
  });

  it('uses the provider’s default model when none is named, changes model, and is removed at once', async () => {
    k.sql.prepare(`UPDATE "user" SET timeZone = 'Asia/Tokyo' WHERE id = 'user_ada'`).run();
    await putKey(MY_WORK_KEY, { provider: 'openai', key: TEAM_KEY });
    expect((await readSpaceKey(k.env.AUTH_DB, 'my_user_ada'))!.model).toBe('gpt-6.2-astra');
    const patched = await call(MY_WORK_KEY, { method: 'PATCH', body: { model: 'gpt-6-luna' } });
    expect(await patched.json()).toMatchObject({ myWork: { key: { model: 'gpt-6-luna' } } });
    // A model of the other provider is no model of this key.
    expect(
      (await call(MY_WORK_KEY, { method: 'PATCH', body: { model: 'claude-fable-5-2' } })).status,
    ).toBe(400);
    expect((await door({ token: 'jwt-ada', teamId: 'my_user_ada', want: 'key' })).status).toBe(200);

    const removed = await call(MY_WORK_KEY, { method: 'DELETE' });
    expect(await removed.json()).toMatchObject({ myWork: { key: null } });
    // The next call finds nothing: no cache stands between.
    expect(
      await (await door({ token: 'jwt-ada', teamId: 'my_user_ada', want: 'key' })).json(),
    ).toEqual({ source: null });
    expect((await call(MY_WORK_KEY, { method: 'DELETE' })).status).toBe(404);
    expect(
      (await call(MY_WORK_KEY, { method: 'PATCH', body: { model: 'gpt-6-luna' } })).status,
    ).toBe(404);
    await settled();
    // Set and removed are emailed; a model change is not.
    expect(k.sent.map((m) => m.text!.match(/was (\w+)/)![1])).toEqual(['added', 'removed']);
    // When, on the reader's own clock.
    expect(k.sent[0]!.text).toMatch(/ on \w+, \w+ \d+, \d{4} at \d+:\d\d [AP]M GMT\+9\./);
  });

  it('is not kept when the account closed while the provider was asked', async () => {
    k.providerAnswer = () => {
      k.sql.prepare(`DELETE FROM "user" WHERE id = 'user_ada'`).run();
      return new Response('{}', { status: 200 });
    };
    expect((await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY })).status).toBe(404);
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).toBeNull();
  });

  it('refuses what is no provider, no model or no key, before any provider call', async () => {
    const refusals: [unknown, string][] = [
      [{ provider: 'gemini', key: KEY }, 'invalid_provider'],
      [{ provider: 'anthropic', model: 'gpt-6-luna', key: KEY }, 'invalid_model'],
      [{ provider: 'anthropic', key: '' }, 'invalid_key'],
      [{ provider: 'anthropic', key: 'two words' }, 'invalid_key'],
      [{ provider: 'anthropic', key: 'x'.repeat(513) }, 'invalid_key'],
      [{ provider: 'anthropic', key: 42 }, 'invalid_key'],
    ];
    for (const [body, code] of refusals) {
      const response = await putKey(MY_WORK_KEY, body);
      expect([response.status, await response.json()]).toEqual([400, { error: code }]);
    }
    expect(k.providerCalls).toEqual([]);
    expect((await call(MY_WORK_KEY, { method: 'POST', body: {} })).status).toBe(405);
  });

  it('keeps nothing the provider refuses, and never repeats the provider’s words', async () => {
    const answers: [Response, number, string][] = [
      [
        Response.json(
          { type: 'error', error: { type: 'authentication_error', message: `bad ${KEY}` } },
          { status: 401 },
        ),
        422,
        'key_rejected',
      ],
      [
        Response.json(
          { type: 'error', error: { type: 'billing_error', message: 'x' } },
          { status: 400 },
        ),
        422,
        'key_no_credit',
      ],
      [
        Response.json(
          { type: 'error', error: { type: 'not_found_error', message: 'x' } },
          { status: 404 },
        ),
        422,
        'key_model_unavailable',
      ],
      [new Response(`upstream echoed ${KEY}`, { status: 500 }), 502, 'key_check_failed'],
    ];
    const responses: Response[] = [];
    for (const [answer, status, code] of answers) {
      k.providerAnswer = () => answer;
      const response = await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY });
      responses.push(response);
      expect([response.status, await response.clone().json()]).toEqual([status, { error: code }]);
    }
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).toBeNull();
    expect(await everythingThatLeft(responses)).not.toContain(KEY);
  });

  it('fails closed without the master secret: nothing is kept or answered', async () => {
    k.env = { ...k.env, AI_KEY_SECRET: undefined } as Env;
    expect(await (await call('/ai-key')).json()).toMatchObject({ available: false });
    const refused = await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY });
    expect([refused.status, await refused.json()]).toEqual([503, { error: 'ai_keys_unavailable' }]);
    expect(k.providerCalls).toEqual([]);
    expect((await door({ token: 'jwt-ada', teamId: 'my_user_ada', want: 'key' })).status).toBe(503);
  });

  it('limits writes per account', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    k.env = { ...k.env, AI_KEY_WRITE_LIMITER: { limit } } as unknown as Env;
    const refused = await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY });
    expect([refused.status, await refused.json()]).toEqual([429, { error: 'rate_limited' }]);
    expect(limit).toHaveBeenCalledWith({ key: 'write:user_ada' });
    expect(k.providerCalls).toEqual([]);
  });

  // Security review L7: saving is no way to test stolen keys from many accounts on one network.
  it('limits writes per network too, across accounts', async () => {
    const counts = new Map<string, number>();
    const limit = vi.fn(async ({ key }: { key: string }) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return { success: (counts.get(key) ?? 0) <= 10 };
    });
    k.env = { ...k.env, AI_KEY_WRITE_LIMITER: { limit } } as unknown as Env;
    const from = { 'cf-connecting-ip': '203.0.113.7' };
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      k.signedIn = i % 2 ? BEA : ADA;
      statuses.push(
        (
          await call(`/teams/my_${k.signedIn.id}/ai-key`, {
            method: 'PUT',
            body: { provider: 'anthropic', key: KEY },
            headers: from,
          })
        ).status,
      );
    }
    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect([...counts.keys()].filter((key) => key.startsWith('write-range:'))).toHaveLength(1);
    expect(k.providerCalls).toHaveLength(10);
  });

  // Security review L8: a body too big for any key is refused before it is read.
  it('refuses a body too big for a key, unread', async () => {
    const refused = await call(MY_WORK_KEY, {
      method: 'PUT',
      body: { provider: 'anthropic', key: KEY, padding: 'x'.repeat(5000) },
      headers: { 'content-length': '5100' },
    });
    expect([refused.status, await refused.json()]).toEqual([413, { error: 'too_large' }]);
    expect(k.providerCalls).toEqual([]);
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).toBeNull();
  });

  it('needs a signed-in person: no one signed out, no cross-origin write', async () => {
    expect(
      (await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY, headers: {} })).status,
    ).toBe(200);
    k.signedIn = null;
    expect((await call('/ai-key')).status).toBe(401);
    expect((await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY })).status).toBe(401);
    k.signedIn = ADA;
    const foreign = await call(MY_WORK_KEY, {
      method: 'DELETE',
      headers: { origin: 'https://evil.example' },
    });
    expect(foreign.status).toBe(403);
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).not.toBeNull();
  });
});

describe('No AI', () => {
  it('is off until chosen, set and cleared by its own route, and said in the AI state', async () => {
    expect(await (await call('/ai-off')).json()).toEqual({ off: false, by: null });
    expect(await (await call('/ai-key')).json()).toMatchObject({ off: false });
    const on = await call('/ai-off', { method: 'PUT', body: { off: true } });
    expect(on.status).toBe(200);
    expect(await on.json()).toMatchObject({ off: true, key: null, available: true });
    expect(await (await call('/ai-off')).json()).toEqual({ off: true, by: 'account' });
    const off = await call('/ai-off', { method: 'PUT', body: { off: false } });
    expect(await off.json()).toMatchObject({ off: false });
    // Off takes the key out, so the row is as it was before it was chosen.
    expect(k.sql.prepare(`SELECT prefs FROM settings WHERE owner_id = 'user_ada'`).get()).toEqual({
      prefs: '{}',
    });
  });

  it('refuses what is no choice, any other method, and anyone signed out or cross-origin', async () => {
    expect((await call('/ai-off', { method: 'PUT', body: { off: 'yes' } })).status).toBe(400);
    expect((await call('/ai-off', { method: 'DELETE' })).status).toBe(405);
    expect(
      (
        await call('/ai-off', {
          method: 'PUT',
          body: { off: true },
          headers: { origin: 'https://evil.example' },
        })
      ).status,
    ).toBe(403);
    k.signedIn = null;
    expect((await call('/ai-off')).status).toBe(401);
    expect((await call('/ai-off', { method: 'PUT', body: { off: true } })).status).toBe(401);
  });

  it('is never set by a settings write, only by its route', async () => {
    const patched = await call('/settings', { method: 'PATCH', body: { all: { noAi: false } } });
    expect([patched.status, await patched.json()]).toEqual([
      400,
      { error: 'reserved_setting_key' },
    ]);
  });

  it('makes the internal door refuse every model call, key or built-in, even with no secret', async () => {
    await putKey(MY_WORK_KEY, { provider: 'anthropic', key: KEY });
    await call('/ai-off', { method: 'PUT', body: { off: true } });
    for (const want of ['key', 'which']) {
      const refused = await door({ token: 'jwt-ada', teamId: 'my_user_ada', want });
      expect([refused.status, await refused.json()]).toEqual([
        403,
        { error: 'ai_off', by: 'account' },
      ]);
    }
    // Bea chose nothing: one person's No AI is theirs alone.
    expect(await (await door({ token: 'jwt-bea', want: 'key' })).json()).toEqual({ source: null });
    k.env = { ...k.env, AI_KEY_SECRET: undefined } as unknown as Env;
    expect((await door({ token: 'jwt-ada', teamId: 'my_user_ada', want: 'key' })).status).toBe(403);
    expect((await door({ token: 'jwt-bea', want: 'key' })).status).toBe(503);
    expect(JSON.stringify(k.logged)).not.toContain(KEY);
  });
});

describe('No AI for a team or an organisation', () => {
  it('lets a team’s admin turn AI off in its work, refused at the door with who turned it off', async () => {
    addTeam('team_1', [
      ['user_ada', 'admin'],
      ['user_bea', 'member'],
    ]);
    k.signedIn = BEA;
    expect(
      (await call('/teams/team_1/ai-off', { method: 'PUT', body: { off: true } })).status,
    ).toBe(403);
    k.signedIn = ADA;
    const off = await call('/teams/team_1/ai-off', { method: 'PUT', body: { off: true } });
    expect(off.status).toBe(200);
    expect(await off.json()).toMatchObject({
      teams: [expect.objectContaining({ id: 'team_1', noAi: true })],
    });
    expect(await (await call('/ai-off?team=team_1')).json()).toEqual({ off: true, by: 'team' });
    // Only the team's work: the person's own stays on.
    expect(await (await call('/ai-off')).json()).toEqual({ off: false, by: null });
    const refused = await door({ token: 'jwt-bea', teamId: 'team_1', want: 'key' });
    expect([refused.status, await refused.json()]).toEqual([403, { error: 'ai_off', by: 'team' }]);
    expect(await (await door({ token: 'jwt-bea', want: 'key' })).json()).toEqual({ source: null });
    await call('/teams/team_1/ai-off', { method: 'PUT', body: { off: false } });
    expect(await (await call('/ai-off?team=team_1')).json()).toEqual({ off: false, by: null });
  });

  it('turns AI off in every team of an organisation that turned it off, said as its', async () => {
    addTeam('team_1', [['user_bea', 'member']]);
    k.sql
      .prepare(
        `INSERT INTO organisation (id, name, createdAt, updatedAt, noAi) VALUES ('org_1', 'Org', 1, 1, 1)`,
      )
      .run();
    k.sql.prepare(`UPDATE team SET organisationId = 'org_1' WHERE id = 'team_1'`).run();
    const refused = await door({ token: 'jwt-bea', teamId: 'team_1', want: 'which' });
    expect([refused.status, await refused.json()]).toEqual([
      403,
      { error: 'ai_off', by: 'organisation' },
    ]);
  });
});

describe('through an app, by bearer', () => {
  // An access token as the provider mints it: `sid`, the session it was minted under. The verifier stand-in reads the
  // payload unsigned; the session is checked in D1 as the Worker checks it.
  const jwt = (payload: Record<string, unknown>) =>
    `e30.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.sig`;
  const ADA_TOKEN = jwt({ sub: 'user_ada', sid: 'sess_ada' });
  const addSession = (id: string, userId: string, expiresAt: string) =>
    k.sql
      .prepare(
        'INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(id, expiresAt, `t-${id}`, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', userId);

  beforeEach(() => {
    k.signedIn = null;
    addSession('sess_ada', 'user_ada', '2999-01-01T00:00:00Z');
    __setBearerVerifier(
      () => async (token) =>
        token.startsWith('e30.') && JSON.parse(atob(token.split('.')[1]!)).sub === 'user_ada'
          ? {
              kind: 'account',
              userId: 'user_ada',
              email: 'ada@example.com',
              emailVerified: true,
              scopes: [],
              teams: null,
            }
          : token === 'tok-guest'
            ? { kind: 'guest', guestId: 'guest_00000000-0000-4000-8000-000000000009' }
            : null,
    );
  });
  afterEach(() => __setBearerVerifier(null));
  const bearer = (token: string, init: Parameters<typeof call>[1] = {}) => ({
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      origin: 'https://liveknowledge.app',
      ...init.headers,
    },
  });

  it("lets the account set and read its My Work's key, and refuses a guest, an API token and a forged token", async () => {
    const saved = await call(
      MY_WORK_KEY,
      bearer(ADA_TOKEN, { method: 'PUT', body: { provider: 'anthropic', key: KEY } }),
    );
    expect(saved.status).toBe(200);
    expect(await (await call('/ai-key', bearer(ADA_TOKEN))).json()).toMatchObject({
      myWork: { key: { hint: KEY_ENDING } },
    });
    for (const token of ['tok-guest', 'lwt_0123456789abcdef0123456789abcdef', 'forged']) {
      const read = await call('/ai-key', bearer(token));
      expect(read.status).toBeGreaterThanOrEqual(401);
      expect(read.status).toBeLessThan(404);
      const write = await call(MY_WORK_KEY, bearer(token, { method: 'DELETE' }));
      expect(write.status).toBeGreaterThanOrEqual(401);
      expect(write.status).toBeLessThan(404);
    }
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).not.toBeNull();
  });

  // Security review M1: an access token outlives Sign out by up to 15 minutes; a change to a key does not.
  it("refuses a change once the token's session has ended, expired, or when it names none", async () => {
    const put = (token: string) =>
      call(
        MY_WORK_KEY,
        bearer(token, { method: 'PUT', body: { provider: 'anthropic', key: KEY } }),
      );
    addSession('sess_old', 'user_ada', '2001-01-01T00:00:00Z');
    addSession('sess_bea', 'user_bea', '2999-01-01T00:00:00Z');
    for (const token of [
      jwt({ sub: 'user_ada', sid: 'sess_gone' }),
      jwt({ sub: 'user_ada', sid: 'sess_old' }),
      jwt({ sub: 'user_ada', sid: 'sess_bea' }),
      jwt({ sub: 'user_ada' }),
    ]) {
      const refused = await put(token);
      expect([refused.status, await refused.json()]).toEqual([401, { error: 'signed_out' }]);
      const removed = await call(MY_WORK_KEY, bearer(token, { method: 'DELETE' }));
      expect(removed.status).toBe(401);
    }
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).toBeNull();
    expect(k.providerCalls).toEqual([]);
    // Signed out: the session row goes, and with it the token's right to change the key.
    expect((await put(ADA_TOKEN)).status).toBe(200);
    k.sql.prepare(`DELETE FROM session WHERE id = 'sess_ada'`).run();
    expect((await call(MY_WORK_KEY, bearer(ADA_TOKEN, { method: 'DELETE' }))).status).toBe(401);
    expect(await readSpaceKey(k.env.AUTH_DB, 'my_user_ada')).not.toBeNull();
    // Reading which key is kept still works for the token's life: it shows nothing of a key.
    expect((await call('/ai-key', bearer(ADA_TOKEN))).status).toBe(200);
  });
});
