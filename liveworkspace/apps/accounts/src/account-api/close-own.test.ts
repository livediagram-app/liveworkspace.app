import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import { storeDeletionCode } from '../deletion-code.ts';
import { flushServerEvents, waitingServerEvents } from '../telemetry.ts';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';

// Delete Account from liveworkspace.app's own Settings (liveworkspace/docs/specs/003-accounts/accounts.md "Closing an
// account"; Work Tracker 1758): the signed-in person, over their session from the site's own origin, asks for the
// code and closes the account with it. The same send, check and close an app's server asks for: the session alone
// closes nothing.

const BASE = 'https://liveworkspace.app';

let env: Env;
let sql: DatabaseSync;
let sent: { to: string; subject: string; html: string; text: string }[];
let after: Promise<unknown>[];
let signedIn: { id: string; name: string; email: string; emailVerified: boolean } | null;
let emailLimit: boolean;
let checkLimit: boolean;

const auth = {
  api: { getSession: async () => (signedIn ? { user: signedIn, session: {} } : null) },
  // No app client is ever introspected on this door.
  handler: vi.fn(async () => new Response(null, { status: 401 })),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;

beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  addUser(sql, { id: 'user_ada', email: 'Ada@Example.com', name: 'Ada' });
  addUser(sql, { id: 'user_bea', email: 'bea@example.com', name: 'Bea' });
  sent = [];
  after = [];
  emailLimit = true;
  checkLimit = true;
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    CODE_EMAIL_LIMITER: { limit: vi.fn(async () => ({ success: emailLimit })) },
    CODE_IP_LIMITER: { limit: vi.fn(async () => ({ success: checkLimit })) },
    EMAIL: {
      send: async (m: { to: string; subject: string; html: string; text: string }) => {
        sent.push(m);
        return { messageId: 'm' };
      },
    },
  } as unknown as Env;
  signedIn = { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true };
});

afterEach(async () => {
  vi.restoreAllMocks();
  // Whatever a test left waiting goes nowhere (no TELEMETRY_URL), so the next starts empty.
  await flushServerEvents({});
});

function call(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const method = init.method ?? 'POST';
  return handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(method === 'GET' ? {} : { origin: BASE }),
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
    env,
    auth,
    (promise) => void after.push(promise),
  );
}

const users = () => sql.prepare('SELECT id FROM "user" ORDER BY id').all();
const codes = () => sql.prepare('SELECT identifier FROM verification').all();
// The code the last email carried.
const codeOf = (email: { subject: string }) => email.subject.slice(0, 6);

describe('POST /api/account/deletion-code, liveworkspace.app’s own', () => {
  it('emails a code to the session’s own account, in liveworkspace’s brand', async () => {
    const res = await call('/deletion-code');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe('Ada@Example.com');
    expect(sent[0]!.subject).toMatch(/^\d{6} is your code to delete your liveworkspace account$/);
    // No app asked: the liveworkspace frame, and the code is entered "in liveworkspace".
    expect(sent[0]!.text).toContain('Enter this code in liveworkspace to delete');
    expect(sent[0]!.html).toContain('liveworkspace-mark-64.png');
    expect(codes()).toEqual([{ identifier: 'delete-account-otp-user_ada' }]);
    // Never through an app client's introspection.
    expect(auth.handler).not.toHaveBeenCalled();
  });

  it('keeps to the sign-in send’s per-address limit', async () => {
    emailLimit = false;
    const res = await call('/deletion-code');
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'rate_limited' });
    expect(sent).toEqual([]);
    expect(codes()).toEqual([]);
    expect(env.CODE_EMAIL_LIMITER!.limit).toHaveBeenCalledWith({ key: 'email:ada@example.com' });
  });

  it('sends nothing signed out, from another origin, or for an account already gone', async () => {
    signedIn = null;
    expect((await call('/deletion-code')).status).toBe(401);
    signedIn = { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true };
    const cross = await call('/deletion-code', { headers: { origin: 'https://evil.example' } });
    expect(cross.status).toBe(403);
    signedIn = { id: 'user_gone', name: 'Gone', email: 'gone@example.com', emailVerified: true };
    expect((await call('/deletion-code')).status).toBe(404);
    expect(sent).toEqual([]);
  });

  it('answers only a POST', async () => {
    expect((await call('/deletion-code', { method: 'GET' })).status).toBe(404);
    expect(sent).toEqual([]);
  });
});

describe('POST /api/account/close, liveworkspace.app’s own', () => {
  it('closes the session’s account with the emailed code, spends it, and sends a confirmation', async () => {
    await call('/deletion-code');
    const res = await call('/close', { body: { code: codeOf(sent[0]!) } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true });
    expect(users()).toEqual([{ id: 'user_bea' }]);
    expect(codes()).toEqual([]);
    // The index is asked to purge the rest (no INDEX_URL here, so it waits for the cron).
    expect(sql.prepare('SELECT userId FROM pending_purges').all()).toEqual([
      { userId: 'user_ada' },
    ]);
    await Promise.all(after);
    expect(sent.map((m) => [m.to, m.subject])).toEqual([
      ['Ada@Example.com', sent[0]!.subject],
      ['Ada@Example.com', 'Your liveworkspace account has been deleted'],
    ]);
    expect(sent[1]!.html).toContain(`${BASE}/goodbye`);
  });

  it('closes a team the person ran alone with the account, and names it to the index', async () => {
    const made = await call('/teams', { body: { name: 'Solo' } });
    const { id } = (await made.json()) as { id: string };
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    expect((await call('/close', { body: { code: '123456' } })).status).toBe(200);
    const purge = sql.prepare('SELECT teamIds FROM pending_purges').get() as { teamIds: string };
    expect(JSON.parse(purge.teamIds)).toEqual([id]);
  });

  it('closes nothing without the code, with a wrong one, or with someone else’s', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    await storeDeletionCode(env.AUTH_DB, 'user_bea', '654321');
    for (const body of [undefined, {}, { code: '' }, { code: '000000' }, { code: '654321' }]) {
      const res = await call('/close', { body });
      expect(res.status).toBe(403);
    }
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
    expect(sent).toEqual([]);
  });

  it('closes only the session’s own account, whatever the body names', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_bea', '654321');
    const res = await call('/close', { body: { code: '654321', userId: 'user_bea' } });
    expect(await res.json()).toEqual({ error: 'invalid_code' });
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
  });

  it('kills the code on the third wrong try, so even the right one then fails', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    expect(await (await call('/close', { body: { code: '000001' } })).json()).toEqual({
      error: 'invalid_code',
    });
    expect(await (await call('/close', { body: { code: '000002' } })).json()).toEqual({
      error: 'invalid_code',
    });
    expect(await (await call('/close', { body: { code: '000003' } })).json()).toEqual({
      error: 'too_many_attempts',
    });
    expect(await (await call('/close', { body: { code: '123456' } })).json()).toEqual({
      error: 'invalid_code',
    });
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
  });

  it('closes nothing over the account’s limit', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    checkLimit = false;
    const res = await call('/close', { body: { code: '123456' } });
    expect(res.status).toBe(429);
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
    expect(env.CODE_IP_LIMITER!.limit).toHaveBeenCalledWith({ key: 'account:user_ada' });
  });

  it('closes nothing signed out or from another origin', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    signedIn = null;
    expect((await call('/close', { body: { code: '123456' } })).status).toBe(401);
    signedIn = { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true };
    const cross = await call('/close', {
      body: { code: '123456' },
      headers: { origin: 'https://evil.example' },
    });
    expect(cross.status).toBe(403);
    const none = await call('/close', { body: { code: '123456' }, headers: { origin: '' } });
    expect(none.status).toBe(403);
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
    // The code is untouched: the right one still works from the site itself.
    expect((await call('/close', { body: { code: '123456' } })).status).toBe(200);
  });

  it('is not on the bearer door: an app’s token closes nothing here', async () => {
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    const res = await call('/close', {
      body: { code: '123456' },
      headers: { authorization: 'Bearer jwt-ada' },
    });
    expect(res.ok).toBe(false);
    expect(users()).toEqual([{ id: 'user_ada' }, { id: 'user_bea' }]);
  });

  it('still answers the close when the confirmation can’t be sent', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    (env as { EMAIL: unknown }).EMAIL = {
      send: async () => {
        throw new Error('down');
      },
    };
    const res = await call('/close', { body: { code: '123456' } });
    expect(await res.json()).toEqual({ deleted: true });
    await Promise.all(after);
    expect(warn).toHaveBeenCalledWith('[accounts] account closed email failed', 'down');
  });

  it('counts the deletion under the app they signed up through, for its Account Activity chart', async () => {
    (env as { TELEMETRY_URL?: string }).TELEMETRY_URL = 'https://telemetry.example';
    sql
      .prepare('INSERT INTO email_lifecycle (user_id, created_at, signup_app) VALUES (?, 1, ?)')
      .run('user_ada', 'liveplanner.app');
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    // A refused close counts nothing.
    await call('/close', { body: { code: '000000' } });
    expect(waitingServerEvents()).toEqual([]);
    expect((await call('/close', { body: { code: '123456' } })).status).toBe(200);
    expect(waitingServerEvents()).toEqual([
      {
        app: 'liveplanner.app',
        event: { category: 'Session', action: 'Deleted', type: 'Account' },
      },
    ]);
  });

  it('counts nothing for an account made on liveworkspace.app itself, which has no app’s chart', async () => {
    (env as { TELEMETRY_URL?: string }).TELEMETRY_URL = 'https://telemetry.example';
    await storeDeletionCode(env.AUTH_DB, 'user_ada', '123456');
    expect((await call('/close', { body: { code: '123456' } })).status).toBe(200);
    expect(waitingServerEvents()).toEqual([]);
  });
});
