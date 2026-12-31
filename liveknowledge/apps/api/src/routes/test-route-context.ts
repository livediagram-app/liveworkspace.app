import {
  testRouteContext,
  type RouteContextBinding,
} from '@liveworkspace/api-core/testing/route-context';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { DocumentGrant } from '../index-service';
import type { DocumentRouteContext, RouteContext, WorkbenchContext } from './context';
import type { Env, DocumentEnv } from '../types';

type Options = {
  // What resolveOwner() returns — the hybrid identity (docs/specs/014-identity/auth-and-guest-access.md) the
  // route acts as. Wrappers bake their surface's default.
  owner?: string | null;
  accountUserId?: string | null;
  // Defaults to accountUserId (a signed-in session carries both); pass
  // explicitly for the token-caller shape (verified account id with
  // NO signed-in session, docs/specs/015-api/public-api-and-tokens.md).
  verifiedUserId?: string | null;
  accountEmail?: string | null;
  // The API token the request presented (docs/specs/024-agents/agent-changesets.md).
  token?: RouteContext['token'];
  // The token's kind as the room settles it (knowledge/agent-access.ts): left out, `{ readOnly }` from the token,
  // so its person's role gives its scopes; 'stored' leaves it to the room, as a real request does.
  agent?: RouteContext['agent'] | 'stored';
  // The workbench session the request presented (docs/specs/013-workspace/workbench-embeds.md).
  workbench?: WorkbenchContext | null;
  // JSON-encoded into the request body when present.
  body?: unknown;
  // Sent as is, for a body that does not parse.
  rawBody?: string;
  headers?: Record<string, string>;
  // The caller's joined teams, as its token carries them.
  teams?: TeamClaim[] | null;
  // The browser's own bearer (an account's access token); null unless given.
  bearer?: string | null;
  // The index's grant on the document: given, or (undefined) worked out from a sqliteD1 env as the index would
  // (test-sqlite-d1.ts `testGrantFor`).
  grant?: DocumentGrant | null;
  // Per-test bindings (e.g. a SNAPSHOTS stub); an empty
  // Env otherwise.
  env?: Env | DocumentEnv;
  // Provide to observe background dispatches; absent = the unit-test
  // default where `ctx.waitUntil?.(...)` skips its argument.
  waitUntil?: (promise: Promise<unknown>) => void;
};

// The route context a test's request is given (docs/specs/003-system-architecture/testing.md). Each test file keeps a thin
// local `makeCtx` wrapper that bakes in its identity default (guest 'owner-1', signed-in 'user_1', …) and delegates the
// skeleton here. Not a `.test.ts` file so vitest doesn't collect it as a suite; it is only ever imported from tests.
export function makeTestRouteContext(
  method: string,
  path: string,
  opts: Options = {},
): DocumentRouteContext {
  return testRouteContext(CONTEXT, method, path, opts) as DocumentRouteContext;
}

const CONTEXT: RouteContextBinding<Options> = {
  items: 'documents',
  database: 'DOCUMENT_DB',
  forms: false,
  workbench: true,
  extra: (opts) => ({
    ...(opts.agent === 'stored'
      ? {}
      : opts.agent !== undefined
        ? { agent: opts.agent }
        : opts.token
          ? { agent: { readOnly: opts.token.readOnly === true } }
          : {}),
    bearer: opts.bearer ?? null,
  }),
};

/** A signed-in caller: the owner and the verified id are the same account id. */
export const asUser = (userId: string) => ({ owner: userId, accountUserId: userId });
