// A document's Community post as the document keeps it (docs/specs/025-community/community.md "Viewing a post's
// document"; liveworkspace/docs/specs/007-community/community.md "Keeping in step"): every app's document room keeps
// its post the same way (@liveworkspace/community/app post.ts); this binds it to the document's own SQLite, the index
// as the post's author and liveknowledge' participants. At most one row (document-schema.ts `community_post`).

import {
  checkCommunityPost as checkPost,
  communityPostAuthor as postAuthor,
  leaveCommunity as leavePost,
  spaceCommunityState,
  readCommunityPost as readPost,
  type CommunityIndex,
  type CommunityPost,
} from '@liveworkspace/community/app';
import type { CommunityAuthor } from '@liveknowledge/api-schema';
import { communityService } from '../community-service';
import { indexAppClient, indexFor } from '../index-service';
import { getParticipant } from '../person/profiles';
import type { DocumentEnv, Env } from '../types';
import type { DocumentMeta } from './document-content';

export {
  COMMUNITY_CHECK_MS,
  communityCheckDueAt,
  openCommunityCode,
  type CommunityPost,
} from '@liveworkspace/community/app';

export const readCommunityPost = (env: DocumentEnv) => readPost(env.DOCUMENT_DB);

// The post's state for its space's own read of the document (the header badge), null with none in the Community.
export const readSpaceCommunityState = (env: DocumentEnv) => spaceCommunityState(env.DOCUMENT_DB);

// Who a post shows on its link's doors: "Anonymous" when the author chose it, else their display identity.
export const communityPostAuthor = (env: Env, post: CommunityPost): Promise<CommunityAuthor> =>
  postAuthor(post, (personId) => getParticipant(env, personId));

// The index as the app acting for somebody, in the document's space: what takes a post's link away.
export const communityIndexAs =
  (env: Env) =>
  (personId: string, teamId: string | null): CommunityIndex | null =>
    indexFor(env, { kind: 'delegate', personId, teams: teamId ? [teamId] : [] });

// Ask the index where the post's document stands and the service whether it hid the post; send the service what
// changed. Answers the post as it now is (null once it is gone). Throws when either cannot be reached.
export const checkCommunityPost = (
  env: DocumentEnv,
  documentId: string,
  meta: DocumentMeta | null,
  now: number,
): Promise<CommunityPost | null> => {
  const app = indexAppClient(env);
  return checkPost({
    env,
    db: env.DOCUMENT_DB,
    service: communityService,
    documentId,
    meta,
    states: app && ((posts) => app.communityStates(posts)),
    indexAs: communityIndexAs(env),
    now,
  });
};

// A document going for good takes its post with it: the service hears it is gone. Best effort.
export const leaveCommunity = (env: DocumentEnv, documentId: string): Promise<void> =>
  leavePost(env, env.DOCUMENT_DB, communityService, documentId);
