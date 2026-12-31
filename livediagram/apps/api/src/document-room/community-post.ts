// A canvas's Community post as the canvas keeps it (docs/specs/025-community/community.md; liveworkspace/docs/
// community.md): every app's document room keeps its post the same way (@liveworkspace/community/app post.ts); this
// binds it to the canvas's own SQLite, the index as the post's author and livediagram's participants. At most one
// row, in the canvas's own SQLite (document-schema.ts `community_post`).

import {
  checkCommunityPost as checkPost,
  communityPostAuthor as postAuthor,
  spaceCommunityState,
  readCommunityPost as readPost,
  saveCommunityPost as savePost,
  type CommunityIndex,
  type CommunityPost,
} from '@liveworkspace/community/app';
import { communityAppClient } from '@liveworkspace/community/app';
import type { CommunityAuthor } from '@livediagram/api-schema';
import { COMMUNITY_APP } from '../community-service';
import { indexAppClient, indexFor } from '../index-service';
import { getParticipant } from '../liveworkspace/profiles';
import type { DocumentEnv, Env } from '../types';
import type { DocumentMeta } from './document-content';

export {
  COMMUNITY_CHECK_MS,
  communityCheckDueAt,
  openCommunityCode,
  type CommunityPost,
} from '@liveworkspace/community/app';

const service = communityAppClient(COMMUNITY_APP);

export const readCommunityPost = (env: DocumentEnv) => readPost(env.DOCUMENT_DB);

// The post's state for its space's own read of the canvas (the header badge), null with none in the Community.
export const readSpaceCommunityState = (env: DocumentEnv) => spaceCommunityState(env.DOCUMENT_DB);

export const saveCommunityPost = (
  env: DocumentEnv,
  post: Pick<CommunityPost, 'shareCode' | 'authorId' | 'postId' | 'title' | 'anonymous'>,
  now: number,
) => savePost(env.DOCUMENT_DB, post, now);
// Who a post shows on its link's doors: "Anonymous" when the author chose it, else their display identity.
export const communityPostAuthor = (env: Env, post: CommunityPost): Promise<CommunityAuthor> =>
  postAuthor(post, (personId) => getParticipant(env, personId));

// The index as the app acting for somebody, in the canvas's space: what takes a post's link away.
export const communityIndexAs =
  (env: Env) =>
  (personId: string, teamId: string | null): CommunityIndex | null =>
    indexFor(env, { kind: 'delegate', personId, teams: teamId ? [teamId] : [] });

// Ask the index where the post's canvas stands and the service whether it hid the post; send the service what
// changed. Answers the post as it now is (null once it is gone). Throws when either cannot be reached.
export const checkCommunityPost = (
  env: Env & DocumentEnv,
  documentId: string,
  meta: DocumentMeta | null,
  now: number,
): Promise<CommunityPost | null> => {
  const app = indexAppClient(env);
  return checkPost({
    env,
    db: env.DOCUMENT_DB,
    service,
    documentId,
    meta,
    states: app && ((posts) => app.communityStates(posts)),
    indexAs: communityIndexAs(env),
    now,
  });
};
