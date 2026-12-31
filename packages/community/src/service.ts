// How the apps talk to liveworkspace's Community service (liveworkspace/docs/specs/007-community/community.md "The API"):
// where it lives, and the shapes its app-only routes take and give. The public routes' shapes are the
// wire shapes in ./post.

import type { CommunityApp } from './apps';
import type { CommunityAuthor } from './authors';
import type { CommunityOwnPost, CommunityPostInput } from './post';

// The service's API on liveworkspace.app. Every app's pages and Workers call it here.
export const COMMUNITY_API_PATH = '/api/community';
export const COMMUNITY_API_URL = `https://www.liveworkspace.app${COMMUNITY_API_PATH}`;

// Every public read names its app in this query parameter; a post of another app answers as missing.
export const COMMUNITY_APP_PARAM = 'app';

// What a gallery's list and its counts may name instead of one app: every app's posts together (All Apps, on the one
// Community page liveworkspace.app serves for every app). A post's own routes, likes and reports still name its app.
export const COMMUNITY_ALL_APPS = 'all';

/** Whose posts a list or its counts are for: one app's, or every app's. */
export type CommunityScope = CommunityApp | typeof COMMUNITY_ALL_APPS;

// A public route of the service, for one app's posts (or, for `/posts` and `/facets`, every app's): `path` under the
// API (`/posts`, `/facets`, ...), `search` the rest of the query, `base` the service's API when not production's
// (staging's, a local one).
export function communityServiceUrl(
  app: CommunityScope,
  path: string,
  { base, search }: { base?: string | null; search?: string } = {},
): string {
  const params = new URLSearchParams(search);
  params.set(COMMUNITY_APP_PARAM, app);
  return `${base || COMMUNITY_API_URL}${path}?${params}`;
}

// The app routes (`/api/community/app/*`) are for an app's own Workers, never a browser: they carry
// the app's key as a bearer token and name the app in this header.
export const COMMUNITY_APP_HEADER = 'X-Community-App';

// A post as its app sees it (`GET` and `PUT /app/documents/<document>`), with its state, whether the person asking
// published it, and whether the spaces' rule holds for it (`spaces`; community.md "Posts closed before this rule"): false
// for one closed since before that rule, which stays closed until it is published again.
export type CommunityAppPost = CommunityOwnPost & { own: boolean; spaces?: boolean };
// `spaces`: the service knows the spaces' rule. Absent from an older one, which nothing is published to from a shared
// space.
export type CommunityAppPostResponse = { post: CommunityAppPost | null; spaces?: true };

/** `DELETE /app/posts/<post>`: the post's link, for the app to have the index take away in the person's name. */
export type CommunityAppRemoved = { shareCode: string };

// Where a post's document stands in its app (liveworkspace/docs/specs/007-community/community.md "Keeping in step"):
//   - 'public': it passes the app's public rule, so the post is listed (unless hidden after reports);
//   - 'closed': it has a share password or a sign-in rule (or is in a team since before the spaces' rule). Not listed,
//     but still its publisher's, so still in their My Shares;
//   - 'away': it is in the Trash, Archived or without the post's link. The post is removed,
//     unless hidden after reports: that one stays, not listed and not in My Shares, so hiding stays final.
export const COMMUNITY_DOCUMENT_STATES = ['public', 'closed', 'away'] as const;
export type CommunityDocumentState = (typeof COMMUNITY_DOCUMENT_STATES)[number];

export function isCommunityDocumentState(value: unknown): value is CommunityDocumentState {
  return (
    typeof value === 'string' && (COMMUNITY_DOCUMENT_STATES as readonly string[]).includes(value)
  );
}

// `PUT /app/documents/<document>`: publish, or save an Edit Listing. The app has already checked that
// `owner`, the person publishing, may (./rights); `shareCode` is the community link it made for it.
// `author` is how the owner is shown when the post is not anonymous: the service keeps a copy,
// refreshed on every publish and edit. `create` says the app holds no post of this owner's for the
// document, so it means a first publish: should one exist after all (two publishes at once), the
// answer is `already_published` rather than an edit pointing at another community link.
export type CommunityAppPublish = {
  owner: string;
  shareCode: string;
  documentState: CommunityDocumentState;
  author: CommunityAuthor;
  input: CommunityPostInput;
  create?: boolean;
  // Decided by the spaces' rule, for a file of this organisation's (null for none).
  spaces?: true;
  organisation?: string | null;
};

// `POST /app/sync`: what changed about the app's posts' documents since it last said: each one's state,
// and the documents deleted for good, whose posts go with them.
// `spaces` on a document says its state was decided by the spaces' rule, with its organisation; beside `gone`, that the
// app knows the rule. Without it an `away` or `gone` never removes a post the rule holds for: it only closes it.
export type CommunityAppSync = {
  documents: {
    document: string;
    state: CommunityDocumentState;
    spaces?: true;
    organisation?: string | null;
  }[];
  gone: string[];
  spaces?: true;
};

// The most a sync carries: a bigger backlog goes over several.
export const COMMUNITY_SYNC_MAX = 500;

// The sweep (community.md "The sweep"): this many of an app's posts a run, as many as the index answers at once
// (@liveworkspace/index-client `COMMUNITY_STATES_MAX`, kept equal by a test; not imported, so no page that loads this
// contract loads the index client), and the app's door that asks it.
export const COMMUNITY_SWEEP_BATCH = 100;
export const COMMUNITY_STATES_DOOR = '/api/internal/items/community-states';
