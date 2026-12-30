// One app refusing a token (liveworkspace/docs/specs/021-mcp/mcp.md "One app refusing"; Work Tracker 2117), end to end
// through the Worker entry. Every path that reaches an app runs twice: with liveworkspace still accepting the token,
// so the fault is that app's and the connection stays, and with the token really revoked, so the sign-in ends.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issueTokens, refreshTokens } from '@liveworkspace/mcp-kit/oauth-tokens';
import { routerEnv } from './app-workers';
import { APPS, type AppId, type Binding } from './apps';
import { forgetCatalogues } from './app-client';
import { forgetBearers } from './bearer';
import type { Env, WorkerEnv } from './env';
import { oneMcp } from './one-mcp';

// The apps' packages draw pictures with a WebAssembly renderer Node can't load here, and nothing below draws.
vi.mock('@liveworkspace/render-png/worker', () => ({ workerPngRenderer: {} }));

const HOST = 'mcp.liveworkspace.test';
const ACCOUNT = 'lwt_account';
const worker = oneMcp<Env>((e) => e);
const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext;

function mockKV(): KVNamespace {
  const m = new Map<string, string>();
  return {
    get: async (k: string, type?: string): Promise<unknown> => {
      const v = m.get(k);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    put: async (k: string, v: string) => void m.set(k, v),
    delete: async (k: string) => void m.delete(k),
  } as unknown as KVNamespace;
}

const fetcher = (answer: (request: Request) => Response | Promise<Response>): Fetcher => ({
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => answer(new Request(input, init)),
  connect: () => {
    throw new Error('no sockets');
  },
});

const refusal = () => Response.json({ error: 'invalid_token' }, { status: 401 });
const accepted = () => Response.json({ accountId: 'user_ana', tokenId: 't1' });

// The apps that answer 401 to every call, and what liveworkspace answers each check of the token in turn (the last
// one again once they run out): the first is the check before a request runs, the second an app's 401's.
let refusing: Set<AppId>;
let checks: (() => Response | Promise<Response>)[];
let asked: { cacheControl: string | null }[];
let env: Env;
let tokens: { access_token: string; refresh_token: string };
let warned: unknown[][];

function appStub(app: AppId): Fetcher {
  const spec = APPS.find((a) => a.app === app)!;
  return fetcher(async (request) => {
    const { id, method, params } = await request.json<{
      id: number;
      method: string;
      params: { name?: string };
    }>();
    if (refusing.has(app)) return refusal();
    const reply = (result: unknown) => Response.json({ jsonrpc: '2.0', id, result });
    switch (method) {
      case 'tools/list':
        return reply({
          tools: [spec.core.find, spec.core.read].map((name) => ({
            name,
            description: 'Reads.',
            inputSchema: { type: 'object', properties: { [spec.idParam]: { type: 'string' } } },
            annotations: { readOnlyHint: true },
          })),
        });
      case 'prompts/list':
        return reply({ prompts: [{ name: `show_my_${spec.itemWord}` }] });
      case 'resources/list':
        return reply({ resources: [{ uri: `${app}://schema/elements`, name: app }] });
      case 'resources/templates/list':
        return reply({ resourceTemplates: [{ uriTemplate: `${app}://{id}`, name: app }] });
      case 'resources/read':
        return reply({ contents: [{ uri: `${app}://schema/elements`, text: 'elements' }] });
      case 'prompts/get':
        return reply({ messages: [] });
      case 'tools/call': {
        const value =
          params.name === spec.core.find ? { items: [{ id: 'I1', name: app }] } : { ok: true };
        return reply({
          content: [{ type: 'text', text: JSON.stringify(value) }],
          structuredContent: value,
        });
      }
      default:
        return reply({ protocolVersion: '2025-06-18', instructions: app });
    }
  });
}

beforeEach(async () => {
  forgetCatalogues();
  forgetBearers();
  warned = [];
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => void warned.push(args));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  refusing = new Set(['livesites']);
  checks = [accepted];
  asked = [];
  env = {
    ...(Object.fromEntries(APPS.map((a) => [a.binding, appStub(a.app)])) as Record<
      Binding,
      Fetcher
    >),
    OAUTH_KV: mockKV(),
    TOKEN_API: fetcher((request) => {
      asked.push({ cacheControl: request.headers.get('Cache-Control') });
      return checks[Math.min(asked.length, checks.length) - 1]!();
    }),
    APIS: Object.fromEntries(
      APPS.map((a) => [
        a.binding,
        fetcher(() => (refusing.has(a.app) ? refusal() : new Response(null, { status: 404 }))),
      ]),
    ),
  };
  tokens = await issueTokens(env.OAUTH_KV, {
    aud: `https://${HOST}/mcp`,
    clientId: 'client-1',
    upstream: ACCOUNT,
  });
});
afterEach(() => vi.restoreAllMocks());

type Body = {
  result: {
    tools: { name: string }[];
    prompts: { name: string }[];
    resources: { uri: string }[];
    resourceTemplates: { uriTemplate: string }[];
    content: { text: string }[];
    structuredContent: {
      items: { ref: string }[];
      failed?: { kind: string; error: string }[];
    };
    isError?: boolean;
  };
  error?: { code: number; message: string };
};

async function rpc(
  method: string,
  params: Record<string, unknown> = {},
  opts: { all?: boolean; from?: { fetch: (request: Request) => Promise<Response> } } = {},
): Promise<Response> {
  const request = new Request(`https://${HOST}/mcp${opts.all ? '?tools=all' : ''}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokens.access_token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return opts.from ? opts.from.fetch(request) : worker.fetch(request, env, ctx);
}

const tool = (name: string, args: Record<string, unknown> = {}) =>
  rpc('tools/call', { name, arguments: args });

/** Whether the client's refresh token still works: false once its sign-in has ended. */
async function signedIn(): Promise<boolean> {
  const answer = await refreshTokens(env.OAUTH_KV, {
    refreshToken: tokens.refresh_token,
    clientId: 'client-1',
  });
  return !('error' in answer);
}

const WORDS =
  'livesites couldn’t be reached just now: the sign-in is fine, but livesites isn’t accepting it. ' +
  'The other apps still work, and signing in again won’t help.';

const others = APPS.filter((a) => a.app !== 'livesites');

// Every path that reaches an app, and what it answers while livesites alone refuses.
const PATHS: [string, () => Promise<Response>, (body: Body) => void][] = [
  [
    'tools/list',
    () => rpc('tools/list', {}, { all: true }),
    ({ result }) => {
      const names = result.tools.map((t) => t.name);
      expect(names).toContain('find_items');
      expect(names).toContain('find_plans');
      expect(names).not.toContain('find_sites');
    },
  ],
  [
    'prompts/list',
    () => rpc('prompts/list'),
    ({ result }) => {
      expect(result.prompts).toHaveLength(others.length);
      expect(result.prompts.map((p) => p.name)).not.toContain('show_my_site');
    },
  ],
  [
    'resources/list',
    () => rpc('resources/list'),
    ({ result }) =>
      expect(result.resources.map((r) => r.uri)).toEqual(
        others.map((a) => `${a.app}://schema/elements`),
      ),
  ],
  [
    'resources/templates/list',
    () => rpc('resources/templates/list'),
    ({ result }) => expect(result.resourceTemplates).toHaveLength(others.length),
  ],
  [
    'find_items across every app',
    () => tool('find_items'),
    ({ result }) => {
      expect(result.structuredContent.items.map((i) => i.ref)).toEqual(
        others.map((a) => `${a.kind}:I1`),
      );
      expect(result.structuredContent.failed).toEqual([{ kind: 'site', error: WORDS }]);
    },
  ],
  [
    'find_items of one kind',
    () => tool('find_items', { kind: 'site' }),
    ({ result }) =>
      expect(result.structuredContent.failed).toEqual([{ kind: 'site', error: WORDS }]),
  ],
  [
    'read_item',
    () => tool('read_item', { ref: 'site:S1' }),
    ({ result }) => {
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toBe(WORDS);
    },
  ],
  [
    'list_app_tools',
    () => tool('list_app_tools', { kind: 'site' }),
    ({ result }) => expect(result.content[0]!.text).toBe(WORDS),
  ],
  [
    'an editing tool of the app',
    () => tool('read_with_app_tool', { tool: 'read_site', ref: 'site:S1' }),
    ({ result }) => {
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain('No tool named "read_site" here.');
      expect(result.content[0]!.text).toContain(WORDS);
    },
  ],
  [
    'an editing tool called by its own name',
    () => tool('read_site', { siteId: 'S1' }),
    ({ error }) => expect(error!.message).toContain(WORDS),
  ],
  [
    'view_image',
    () => tool('view_image', { ref: 'site:S1', picture: 'img-1' }),
    ({ result }) => {
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toBe(WORDS);
    },
  ],
  [
    'prompts/get',
    () => rpc('prompts/get', { name: 'show_my_site' }),
    ({ error }) => expect(error!.message).toContain(WORDS),
  ],
  [
    'resources/read',
    () => rpc('resources/read', { uri: 'livesites://schema/elements' }),
    ({ error }) => {
      expect(error!.code).toBe(-32603);
      expect(error!.message).toContain(WORDS);
    },
  ],
];

describe.each(PATHS)('one app refusing: %s', (_path, run, answersWithoutIt) => {
  it('keeps the connection and names or leaves out the app when the token is live', async () => {
    const response = await run();
    expect(response.status).toBe(200);
    answersWithoutIt(await response.json<Body>());
    expect(await signedIn()).toBe(true);
    expect(asked).toHaveLength(2);
    expect(warned).toEqual([['[mcp] app refused a live token', { app: 'livesites' }]]);
  });

  it('answers 401 and ends the sign-in when the token is really revoked', async () => {
    checks = [accepted, refusal];
    const response = await run();
    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toContain('error="invalid_token"');
    expect(await signedIn()).toBe(false);
  });
});

describe('the recheck', () => {
  it('asks past every kept answer, once however many apps refuse', async () => {
    refusing = new Set(['livesites', 'liveplanner', 'livedesign']);
    await rpc('tools/list');
    expect(asked).toEqual([{ cacheControl: null }, { cacheControl: 'no-cache' }]);
    asked.length = 0;
    const { result } = await (await tool('find_items')).json<Body>();
    // The first check is still kept; the app's 401 asks afresh all the same.
    expect(asked).toEqual([{ cacheControl: 'no-cache' }]);
    expect(result.structuredContent.items).toHaveLength(APPS.length - 3);
    expect(result.structuredContent.failed!.map((f) => f.kind).toSorted()).toEqual([
      'design',
      'plan',
      'site',
    ]);
  });

  it('names every app left out when a tool isn’t found', async () => {
    refusing = new Set(['liveplanner', 'livesites']);
    const { result } = await (await tool('read_with_app_tool', { tool: 'read_site' })).json<Body>();
    expect(result.content[0]!.text).toContain(
      'liveplanner and livesites couldn’t be reached just now',
    );
  });

  it('replaces the kept answer, so a revoke it found stops the next request at the door', async () => {
    const second = await issueTokens(env.OAUTH_KV, {
      aud: `https://${HOST}/mcp`,
      clientId: 'client-1',
      upstream: ACCOUNT,
    });
    checks = [accepted, refusal];
    expect((await tool('find_items')).status).toBe(401);
    refusing.clear();
    tokens = second;
    expect((await tool('find_items')).status).toBe(401);
    expect(asked).toHaveLength(2);
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['an error', () => new Response('busy', { status: 503 })],
    ['a refusal that is not about the token', () => new Response(null, { status: 403 })],
    [
      'no answer',
      () => {
        throw new Error('network connection lost');
      },
    ],
  ])('is no clear yes on %s: 401, and the sign-in ends', async (_what, answer) => {
    checks = [accepted, answer];
    expect((await tool('read_item', { ref: 'site:S1' })).status).toBe(401);
    expect(await signedIn()).toBe(false);
  });

  it('is no clear yes with nowhere to ask', async () => {
    delete env.TOKEN_API;
    expect((await tool('read_item', { ref: 'site:S1' })).status).toBe(401);
    expect(await signedIn()).toBe(false);
  });
});

describe('livediagram, whose api liveworkspace is asked through, refusing', () => {
  beforeEach(() => {
    refusing = new Set(['livediagram']);
  });

  it('is its own failure when its api still says the token is live', async () => {
    const response = await tool('read_item', { ref: 'diagram:D1' });
    expect(response.status).toBe(200);
    expect((await response.json<Body>()).result.content[0]!.text).toContain(
      'livediagram couldn’t be reached',
    );
    expect(await signedIn()).toBe(true);
  });

  it('is a refused token when its api says 401 to the recheck too', async () => {
    checks = [accepted, refusal];
    expect((await tool('read_item', { ref: 'diagram:D1' })).status).toBe(401);
    expect(await signedIn()).toBe(false);
  });
});

// The apps' real packages over api stubs, as the Worker runs them: production's livesites as it was on 2026-12-30.
describe('an app’s own package over an api that can’t check tokens', () => {
  const NOT_CONFIGURED = () => Response.json({ error: 'sign_in_not_configured' }, { status: 503 });
  let broken: Binding;
  let answer: () => Response;

  const packaged = {
    fetch: (request: Request) => {
      const working = fetcher((r) =>
        new URL(r.url).pathname === '/api/tokens/current'
          ? accepted()
          : Response.json({ items: [], projects: [], plans: [], total: 0 }),
      );
      const workerEnv = {
        ...Object.fromEntries(
          APPS.map((a) => [
            `${a.binding}_API`,
            a.binding === broken ? fetcher(() => answer()) : working,
          ]),
        ),
        OAUTH_KV: env.OAUTH_KV,
      } as unknown as WorkerEnv;
      return oneMcp<WorkerEnv>(routerEnv).fetch(request, workerEnv, ctx);
    },
  };
  const call = (name: string, args: Record<string, unknown>) =>
    rpc('tools/call', { name, arguments: args }, { from: packaged });

  it.each<[string, () => Response]>([
    ['401', refusal],
    ['503 sign_in_not_configured', NOT_CONFIGURED],
  ])(
    'livesites answering %s is named, and the connection stays',
    async (_what, says) => {
      broken = 'LIVESITES';
      answer = says;
      const found = await call('find_items', { kind: 'site' });
      expect(found.status).toBe(200);
      expect((await found.json<Body>()).result.structuredContent.failed).toEqual([
        { kind: 'site', error: WORDS },
      ]);
      const read = await call('read_item', { ref: 'site:S1' });
      expect((await read.json<Body>()).result.content[0]!.text).toBe(WORDS);
      expect(await signedIn()).toBe(true);
    },
    30_000,
  );

  it('livediagram with no accounts client takes only itself down', async () => {
    broken = 'LIVEDIAGRAM';
    answer = NOT_CONFIGURED;
    const read = await call('read_item', { ref: 'diagram:D1' });
    expect((await read.json<Body>()).result.content[0]!.text).toContain(
      'livediagram couldn’t be reached',
    );
    const plans = await call('find_items', { kind: 'plan' });
    expect((await plans.json<Body>()).result.structuredContent.failed).toBeUndefined();
    expect(await signedIn()).toBe(true);
  }, 30_000);
});
