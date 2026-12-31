// /api/community/mine: My Shares, and removing one of them (docs/specs/025-community/community.md "My Shares"), @liveworkspace/community/app's
// route (mine-route.ts, where the rules are written) bound to this app's service client and answers.

import { communityAppClient, createCommunityMineRoute } from '@liveworkspace/community/app';
import { COMMUNITY_APP } from '../community-service';
import { indexAppClient } from '../index-service';
import { json, noContent, notFound, signInRequired } from '../responses';
import type { Env } from '../types';

export const handleCommunity = createCommunityMineRoute({
  service: communityAppClient(COMMUNITY_APP),
  index: (env: Env) => indexAppClient(env),
  responses: { json, noContent, notFound, signInRequired },
});
