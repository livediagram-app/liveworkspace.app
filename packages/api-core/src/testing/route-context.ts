import { assertD1Compound } from '@liveworkspace/api-kit/d1-compound-guard';
import type { TestGrantCaller } from '@liveworkspace/index-app/testing';
import type { TestRouteOptions } from './bindings';
import { TEST_GRANT_HOOK } from './item-sqlite-d1';

// A route's context for tests: one URL, segments and JSON Request, and who asks. Each product's
// `routes/test-route-context.ts` binds it to its item, its env and its own context type, and adds the fields only its
// context has.

export type RouteContextBinding<Options extends TestRouteOptions> = {
  /** The item's word in a path, plural (`documents`). */
  items: string;
  /** The env's name for the item's database. */
  database: string;
  /** Whether a form's own path (`/api/forms/<code>/…`) runs inside the item's Durable Object too. */
  forms: boolean;
  /** Whether a request may carry a workbench session; a context without one has no such field. */
  workbench: boolean;
  /** The fields only this product's context has. */
  extra?: (opts: Options) => object;
};

/** The route context a request would be given: `owner` is what resolveOwner() answers (the hybrid identity the route acts
 *  as), and each test file's own `makeCtx` bakes in its surface's default. */
export function testRouteContext<Options extends TestRouteOptions>(
  f: RouteContextBinding<Options>,
  method: string,
  path: string,
  opts: Options,
) {
  const url = new URL(`https://api.test${path}`);
  const segments = url.pathname.replace(/^\//, '').split('/');
  const request = new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    body: opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
  });
  const accountUserId = opts.accountUserId ?? null;
  // Defaults to accountUserId (a signed-in session carries both); given apart for the token-caller shape, a verified
  // account id with no signed-in session (docs/specs/015-api/public-api-and-tokens.md).
  const verifiedUserId = opts.verifiedUserId === undefined ? accountUserId : opts.verifiedUserId;
  const env = itemEnvFor(f, segments, opts.env);
  return {
    request,
    env,
    url,
    segments,
    accountUserId,
    verifiedUserId,
    accountEmail: opts.accountEmail ?? null,
    resolveOwner: () => opts.owner ?? null,
    token: opts.token ?? null,
    ...(f.workbench ? { workbench: opts.workbench ?? null } : {}),
    teams: opts.teams ?? null,
    bearer: null,
    grant:
      opts.grant !== undefined
        ? opts.grant
        : indexGrant(f.items, env, segments, method, opts, verifiedUserId),
    ...f.extra?.(opts),
    ...(opts.waitUntil ? { waitUntil: opts.waitUntil } : {}),
  };
}

// The grant the index would give this caller on the item the path names (or, for a create, the body names), worked out
// from an env `itemSqliteD1` made.
function indexGrant(
  items: string,
  env: object,
  segments: string[],
  method: string,
  opts: TestRouteOptions,
  verifiedUserId: string | null,
): unknown {
  const hook = (env as Record<string, unknown>)[TEST_GRANT_HOOK] as
    ((itemId: string, who: TestGrantCaller) => unknown) | undefined;
  if (!hook || segments[1] !== items) return null;
  const create = segments.length === 2 && method === 'POST';
  const itemId = create ? (opts.body as { id?: unknown } | undefined)?.id : segments[2];
  if (typeof itemId !== 'string' || !itemId) return null;
  return hook(itemId, {
    person: opts.owner ?? verifiedUserId ?? null,
    teams: (opts.teams ?? []).map((t) => t.id),
    code: new Headers(opts.headers).get('X-Share-Code'),
    create,
  });
}

// A request about an item runs inside the item's Durable Object, whose env carries the item's store: an env without one
// gets a stand-in, so the handler under test takes the in-item path. Any other path keeps the env it was given.
function itemEnvFor(
  f: { items: string; database: string; forms: boolean },
  segments: string[],
  env: object | undefined,
): object {
  const base = env ?? {};
  if (f.database in base) return base;
  if (segments[1] !== f.items && !(f.forms && segments[1] === 'forms')) return base;
  return Object.defineProperty({ ...base }, f.database, {
    value: emptyItemDb(),
    enumerable: false,
  });
}

function emptyItemDb(): D1Database {
  const statement = {
    bind: () => statement,
    first: async () => null,
    all: async () => ({ results: [], success: true, meta: {} }),
    run: async () => ({ results: [], success: true, meta: { changes: 0 } }),
    raw: async () => [],
  };
  return {
    // D1 refuses a compound SELECT of more than five terms; this stand-in runs no SQL, so it checks the text.
    prepare: (query: string) => (assertD1Compound(query), statement),
    batch: async (statements: unknown[]) =>
      statements.map(() => ({ results: [], success: true, meta: { changes: 0 } })),
  } as unknown as D1Database;
}
