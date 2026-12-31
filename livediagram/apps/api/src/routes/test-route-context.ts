import {
  testRouteContext,
  type RouteContextBinding,
} from '@liveworkspace/api-core/testing/route-context';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { ItemGrant } from '../index-service';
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
  // The workbench session the request presented (docs/specs/013-workspace/workbench-embeds.md).
  workbench?: WorkbenchContext | null;
  // JSON-encoded into the request body when present.
  body?: unknown;
  // Sent as is, for a body that does not parse.
  rawBody?: string;
  headers?: Record<string, string>;
  // The caller's joined teams, as its token carries them.
  teams?: TeamClaim[] | null;
  // The index's grant on the canvas: given, or (undefined) worked out from a sqliteD1 env as the index would
  // (test-sqlite-d1.ts `testGrantFor`).
  grant?: ItemGrant | null;
  // The canvas's Community post's link, as its room reads it.
  community?: { code: string; open: boolean } | null;
  // Per-test bindings (e.g. the images tests' media stub); an empty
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
  extra: (opts) => (opts.community !== undefined ? { community: opts.community } : {}),
};

/** A signed-in caller: the owner and the verified id are the same account id. */
export const asUser = (userId: string) => ({ owner: userId, accountUserId: userId });
