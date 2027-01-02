// What the AI key tests share (liveworkspace/docs/specs/003-accounts/ai-keys.md): an in-memory D1 with three people and
// two clients, a stand-in Better Auth, and everything that leaves recorded so a planted key can be looked for in it.
import { afterEach, beforeEach, vi } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { addClient, addUser, testD1 } from '../test-d1.ts';
import { AI_KEY_INTERNAL_PATH, handleAiKeyInternal } from './internal.ts';

export const BASE = 'https://liveworkspace.app';
export const CLIENT = `Basic ${btoa('liveknowledge:secret')}`;
export const OTHER_CLIENT = `Basic ${btoa('liveplanner:secret')}`;
// A client that names no app: every product calls a model now, so it is the one left out of key readers.
export const NO_APP_CLIENT = `Basic ${btoa('no-app:secret')}`;
// The planted keys' last four characters. The `~` is in no id (hex) and no sealed envelope (base64url), so a check
// that an ending never left can't fail by chance.
export const KEY_ENDING = 'zq~k';
export const TEAM_KEY_ENDING = 'wx~m';
export const KEY = `sk-ant-api03-planted-secret-key-${KEY_ENDING}`;
export const TEAM_KEY = `sk-proj-planted-team-secret-key-${TEAM_KEY_ENDING}`;
export const SECRET = '1:test-ai-key-master-secret-of-thirty-two-characters';

type Harness = {
  env: Env;
  sql: ReturnType<typeof testD1>['sql'];
  sent: { to: string; subject: string; text?: string; html?: string }[];
  signedIn: { id: string; name: string; email: string; emailVerified: boolean } | null;
  providerCalls: { url: string; headers: Record<string, string> }[];
  providerAnswer: () => Response;
  logged: unknown[][];
  waits: Promise<unknown>[];
};
/** This test's world, made anew by `useAiKeys` before each. */
export const k = {} as Harness;

// Better Auth's stand-in: the session from `signedIn`; introspection knows three clients and the tokens below.
export const TOKENS: Record<string, { sub: string; client_id: string }> = {
  'jwt-ada': { sub: 'user_ada', client_id: 'liveknowledge' },
  'jwt-bea': { sub: 'user_bea', client_id: 'liveknowledge' },
  'jwt-ada-planner': { sub: 'user_ada', client_id: 'liveplanner' },
  'jwt-ada-no-app': { sub: 'user_ada', client_id: 'no-app' },
  'jwt-guest': { sub: 'guest_00000000-0000-4000-8000-000000000009', client_id: 'liveknowledge' },
};
export const auth = {
  api: { getSession: async () => (k.signedIn ? { user: k.signedIn, session: {} } : null) },
  handler: async (request: Request) => {
    const client = {
      [CLIENT]: 'liveknowledge',
      [OTHER_CLIENT]: 'liveplanner',
      [NO_APP_CLIENT]: 'no-app',
    }[request.headers.get('authorization') ?? ''];
    if (!client) return new Response(null, { status: 401 });
    const token = new URLSearchParams(await request.text()).get('token') ?? '';
    const known = TOKENS[token];
    return Response.json(known ? { active: true, ...known } : { active: false });
  },
} as unknown as Auth;

export const ADA = { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true };
export const BEA = { id: 'user_bea', name: 'Bea', email: 'bea@example.com', emailVerified: true };

export function useAiKeys(): void {
  beforeEach(() => {
    const d1 = testD1();
    k.sql = d1.sql;
    addUser(k.sql, { id: 'user_ada', email: 'ada@example.com', name: 'Ada' });
    addUser(k.sql, { id: 'user_bea', email: 'bea@example.com', name: 'Bea' });
    addUser(k.sql, { id: 'user_cy', email: 'cy@example.com', name: 'Cy' });
    addClient(k.sql, 'liveknowledge', 'liveknowledge.app');
    addClient(k.sql, 'liveplanner', 'liveplanner.app');
    k.sent = [];
    k.providerCalls = [];
    k.providerAnswer = () => new Response('{}', { status: 200 });
    k.logged = [];
    k.waits = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void k.logged.push(args));
    }
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      k.providerCalls.push({
        url: String(input instanceof Request ? input.url : input),
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      return k.providerAnswer();
    });
    k.env = {
      BASE_URL: BASE,
      EMAIL_FROM: 'sign-in@liveworkspace.app',
      AUTH_DB: d1.db,
      ENVIRONMENT: 'production',
      AI_KEY_SECRET: SECRET,
      EMAIL: {
        send: async (m: { to: string; subject: string; text?: string; html?: string }) => {
          k.sent.push(m);
          return { messageId: 'm' };
        },
      } as unknown as SendEmail,
    } as unknown as Env;
    k.signedIn = ADA;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

export function call(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const method = init.method ?? 'GET';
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
    k.env,
    auth,
    (promise) => void k.waits.push(promise),
  );
}

export const settled = () => Promise.all(k.waits);

export function door(body: unknown, headers: Record<string, string> = {}, authorization = CLIENT) {
  return handleAiKeyInternal(
    new Request(`http://accounts${AI_KEY_INTERNAL_PATH}`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
    k.env,
    auth,
  );
}

export function addTeam(id: string, members: [string, 'admin' | 'member', string?][]) {
  k.sql
    .prepare(`INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES (?, ?, 1, 1, 1)`)
    .run(id, `Team ${id}`);
  for (const [userId, role, status = 'joined'] of members) {
    k.sql
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
         VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1)`,
      )
      .run(`${id}-${userId}`, id, userId, `${userId}@example.com`, role, status);
  }
}

export const putKey = (path: string, body: unknown) => call(path, { method: 'PUT', body });

// Every byte that left: answers, logs, emails, rows, audit events.
export async function everythingThatLeft(responses: Response[]): Promise<string> {
  const bodies = await Promise.all(responses.map((r) => r.clone().text()));
  const rows = JSON.stringify(k.sql.prepare('SELECT * FROM ai_key').all());
  const events = JSON.stringify(k.sql.prepare('SELECT * FROM index_events_outbox').all());
  return [...bodies, JSON.stringify(k.logged), JSON.stringify(k.sent), rows, events].join('\n');
}
