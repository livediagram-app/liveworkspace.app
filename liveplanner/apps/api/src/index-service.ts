// liveworkspace's index as this api reaches it (liveworkspace/docs/specs/004-index/one-explorer.md, one-explorer-contracts.md):
// where every plan is and who may open it. The grant check, the grant fetched for a caller that has none, and the
// clients are @liveworkspace/index-app's, bound here to liveplanner; this file names them as the api has always
// called them.

import {
  createIndexService,
  indexApiUrl,
  linkCodeOf,
  type GrantCaller,
  type GrantOutcome,
  type ItemGrant,
} from '@liveworkspace/index-app';
import type { IndexAppClient, IndexClient, ShareAccess } from '@liveworkspace/index-client';
import type { Env } from './types';

export { indexApiUrl, linkCodeOf };
export type { GrantCaller, GrantOutcome } from '@liveworkspace/index-app';

export const INDEX_APP = 'liveplanner' as const;

export const indexService = createIndexService(INDEX_APP);

// A plan grant as a request carries it.
export type PlanGrant = ItemGrant;

export const setGrantVerifierForTests = indexService.setGrantVerifierForTests;
export const clearGrantCacheForTests = indexService.clearGrantCacheForTests;

export const requestGrant = (
  env: Env,
  caller: GrantCaller,
  planId: string,
  share: ShareAccess | null,
): Promise<GrantOutcome> => indexService.requestGrant(env, caller, planId, share);

// The claims of a grant on `planId` (a fetched one's `grant`), or null for one that doesn't verify: who it names
// the plan's team and owner as (routes/cross-plan-write.ts, "The same space").
export const verifyGrant = (env: Env, token: string, planId: string) =>
  indexService.verifyGrant(env, token, planId);

// The index as a caller reaches it: delegated with this app's key, or with the browser's own bearer.
export const indexFor: (env: Env, caller: GrantCaller) => IndexClient | null =
  indexService.clientFor;

// What a plan pushes (plan-outbox.ts): its summary, each tab's comments and actions, its events (History, webhooks, Most Used).
export const indexAppClient = (
  env: Pick<Env, 'INDEX_ORIGIN' | 'INDEX_KEY'>,
): IndexAppClient | null => indexService.appClient(env);
