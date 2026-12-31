// Community calls from the editor (docs/specs/025-community/community.md; blueprint
// docs/specs/025-community/blueprints/community.md §4): a space's post on a document (read,
// publish / Edit Listing, remove). The public gallery reads live in
// liveworkspace.app's Community page; nothing here is called without an owner identity.
import {
  COMMUNITY_APP,
  type CommunityFacetsResponse,
  type CommunityOwnPost,
  type CommunityOwnPostResponse,
  type CommunityPostInput,
  communityServiceUrl,
} from '@livehuddle/api-schema';
import { API_BASE, apiDelete, apiFetch, apiHeaders, expectOk } from './core';

function documentCommunityUrl(documentId: string): string {
  return `${API_BASE}/documents/${encodeURIComponent(documentId)}/community`;
}

// The post on this document, or null when it isn't published, and what the person may do there (the api's word, @liveworkspace/
// community rights.ts). Throws ApiError on a 403 / 404 (not in its space, no such document), which the Share dialog shows as an
// unavailable section.
export async function apiGetCommunityPost(
  ownerId: string,
  documentId: string,
): Promise<CommunityOwnPostResponse> {
  const res = await apiFetch(documentCommunityUrl(documentId), {
    headers: await apiHeaders(ownerId),
  });
  const answer = await expectOk<CommunityOwnPostResponse>(res, 'load community post');
  return { ...answer, post: answer.post ?? null };
}

// Publish the document, or update its listing when it is already published (Edit Listing: the same
// PUT). A refusal throws ApiError carrying the worker's code (`sign_in_required`, `organisation_off`,
// `share_password_set`, `empty_document`, `post_limit`, `invalid_<field>`); see
// communityErrorMessage for the words each one shows.
export async function apiPublishCommunityPost(
  ownerId: string,
  documentId: string,
  input: CommunityPostInput,
): Promise<CommunityOwnPost> {
  const res = await apiFetch(documentCommunityUrl(documentId), {
    method: 'PUT',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify(input),
  });
  const { post } = await expectOk<{ post: CommunityOwnPost }>(res, 'publish community post');
  return post;
}

// Remove From Community. A 404 (already removed, in another tab) counts as done.
export async function apiRemoveCommunityPost(ownerId: string, documentId: string): Promise<void> {
  return apiDelete(documentCommunityUrl(documentId), ownerId, {
    action: 'remove community post',
  });
}

// The most used tags, offered as suggestions in the publish dialog: this app's, from the liveworkspace
// Community service (liveworkspace/docs/specs/007-community/community.md). The facets read is public, so it goes out with no
// identity at all; any failure is just no suggestions.
export async function apiCommunityPopularTags(): Promise<string[]> {
  try {
    const res = await apiFetch(
      communityServiceUrl(COMMUNITY_APP, '/facets', {
        base: process.env.NEXT_PUBLIC_COMMUNITY_API,
      }),
    );
    if (!res.ok) return [];
    const { tags } = (await res.json()) as Partial<CommunityFacetsResponse>;
    return Array.isArray(tags) ? tags.map((t) => t.tag).filter((t) => typeof t === 'string') : [];
  } catch {
    return [];
  }
}
