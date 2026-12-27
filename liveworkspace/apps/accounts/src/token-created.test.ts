// A new token tells its owner (liveworkspace/docs/specs/003-accounts/accounts.md "A new token tells its owner").
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { addClient, addUser, testD1 } from './test-d1.ts';
import {
  sendTokenCreated,
  TOKEN_CREATED_EMAILS_PER_HOUR,
  tokenCreatedEmail,
} from './token-created.ts';
import { mintApiToken, revokeApiToken } from './tokens.ts';

const BASE = 'https://liveworkspace.app';
const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 27, 9, 5);
const CLIENT = `Basic ${btoa('liveplanner:secret')}`;

type Sent = { to: string; subject: string; text: string; html: string };
let env: Env;
let sent: Sent[];
let later: Promise<unknown>[];
let send: (email: Sent) => Promise<unknown>;

// Ada's session, and one access token ('jwt-ada') minted for liveplanner.
const auth = {
  api: {
    getSession: async () => ({
      user: { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true },
      session: {},
    }),
  },
  handler: async (request: Request) =>
    Response.json(
      new URLSearchParams(await request.text()).get('token') === 'jwt-ada'
        ? { active: true, sub: 'user_ada', client_id: 'liveplanner' }
        : { active: false },
    ),
} as unknown as Auth;

beforeEach(() => {
  const { db, sql } = testD1();
  addUser(sql, { id: 'user_ada', email: 'ada@example.com' });
  addUser(sql, { id: 'user_bea', email: 'bea@example.com', verified: false });
  addClient(sql, 'liveplanner', 'liveplanner.app');
  sql.prepare('UPDATE "user" SET timeZone = ? WHERE id = ?').run('America/New_York', 'user_ada');
  sent = [];
  later = [];
  send = async (email) => void sent.push(email);
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    EMAIL: { send: (email: Sent) => send(email) },
  } as unknown as Env;
});

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
    env,
    auth,
    (promise) => void later.push(promise),
  );

describe('the new-token email', () => {
  it('goes to the owner however the token was made, after the answer, without its secret', async () => {
    const made = [
      await post('/tokens', { name: 'CI deploy' }, { origin: BASE }),
      await post('/tokens', { name: 'livediagram CLI', source: 'cli' }, { origin: BASE }),
      await post(
        '/internal/tokens',
        { accessToken: 'jwt-ada', name: 'Claude' },
        { authorization: CLIENT },
      ),
    ];
    expect(made.map((r) => r.status)).toEqual([201, 201, 201]);
    await Promise.all(later);
    expect(sent.map((e) => [e.to, e.subject]).sort()).toEqual([
      ['ada@example.com', 'A command line tool signed in on your liveworkspace account'],
      ['ada@example.com', 'A new API token was made on your liveworkspace account'],
      ['ada@example.com', 'An AI tool was connected on your liveworkspace account'],
    ]);
    for (const response of made) {
      const { secret } = (await response.json()) as { secret: string };
      for (const email of sent) expect(email.text + email.html).not.toContain(secret);
    }
  });

  it('says what it is, what it may do, until when, and when in the owner’s own time', async () => {
    const token = (await mintApiToken(
      env.AUTH_DB,
      'user_ada',
      { name: 'CI <deploy>', readOnly: true },
      NOW,
    ))!;
    await sendTokenCreated(env, 'user_ada', token);
    const [email] = sent;
    expect(email!.text).toContain(
      'An API token called CI <deploy> was made on your liveworkspace account on Sunday, December 27, 2026',
    );
    expect(email!.text).toMatch(/4:05\sAM EST\./);
    expect(email!.text).toContain(
      'It can read your work in the liveworkspace apps until June 27, 2027.',
    );
    expect(email!.html).toContain('CI &#60;deploy&#62;');
    expect(email!.html).not.toContain('<deploy>');
    expect(email!.html).toContain(`href="${BASE}/explorer?settings=tokens"`);
    expect(tokenCreatedEmail(BASE, { ...token, readOnly: false }).text).toContain(
      'It can read and change your work',
    );
  });

  it('stops at the hour’s limit, revoked tokens counted, and starts again after it', async () => {
    const make = async (at: number) => {
      const token = (await mintApiToken(
        env.AUTH_DB,
        'user_ada',
        { name: 'x', readOnly: false },
        at,
      ))!;
      await sendTokenCreated(env, 'user_ada', token);
      await revokeApiToken(env.AUTH_DB, 'user_ada', token.id, at);
    };
    for (let i = 0; i < TOKEN_CREATED_EMAILS_PER_HOUR + 3; i++) await make(NOW + i);
    expect(sent).toHaveLength(TOKEN_CREATED_EMAILS_PER_HOUR);
    await make(NOW + 2 * HOUR);
    expect(sent).toHaveLength(TOKEN_CREATED_EMAILS_PER_HOUR + 1);
  });

  it('tells of the first five when more are made at once, before any is counted', async () => {
    const made = [];
    for (let i = 0; i < 8; i++)
      made.push(
        (await mintApiToken(env.AUTH_DB, 'user_ada', { name: `x${i}`, readOnly: false }, NOW))!,
      );
    await Promise.all(made.map((token) => sendTokenCreated(env, 'user_ada', token)));
    expect(sent).toHaveLength(TOKEN_CREATED_EMAILS_PER_HOUR);
  });

  it('is in the deployment’s own time zone when the owner’s isn’t one the runtime knows', async () => {
    Object.assign(env, { EMAIL_DEFAULT_TIME_ZONE: 'Asia/Tokyo', EMAIL_SEND_WINDOW: 'always' });
    for (const zone of [null, 'Mars/Olympus']) {
      await env.AUTH_DB.prepare('UPDATE "user" SET timeZone = ? WHERE id = ?')
        .bind(zone, 'user_ada')
        .run();
      const token = (await mintApiToken(
        env.AUTH_DB,
        'user_ada',
        { name: 'x', readOnly: false },
        NOW,
      ))!;
      await sendTokenCreated(env, 'user_ada', token);
      expect(sent.pop()!.text).toMatch(/6:05\sPM GMT\+9\./);
    }
  });

  it('sends nothing to an unverified address', async () => {
    const token = (await mintApiToken(env.AUTH_DB, 'user_bea', { name: 'x', readOnly: false }))!;
    await sendTokenCreated(env, 'user_bea', token);
    expect(sent).toEqual([]);
  });

  it('never fails the token when the send does, and logs no name or address', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    send = async () => {
      throw new Error('ada@example.com refused');
    };
    const response = await post('/tokens', { name: 'Secret plan' }, { origin: BASE });
    expect(response.status).toBe(201);
    await Promise.all(later);
    expect(logged.mock.calls).toEqual([['[tokens] new token email failed', { source: 'manual' }]]);
    logged.mockRestore();
  });
});
