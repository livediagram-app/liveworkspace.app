// Community calls from the editor (docs/specs/025-community/community.md "Publishing"): a space's post on a site (read,
// publish / Edit Listing, remove). The public gallery reads live in
// liveworkspace.app's Community page; nothing here is called without an owner identity.
import {
  communityServiceUrl,
  type CommunityFacetsResponse,
  type CommunityOwnPost,
  type CommunityOwnPostResponse,
  type CommunityPostInput,
} from '@livesites/api-schema';
import { API_BASE, apiDelete, apiFetch, apiHeaders, expectOk } from './core';

function siteCommunityUrl(siteId: string): string {
  return `${API_BASE}/sites/${encodeURIComponent(siteId)}/community`;
}

// The post on this site, or null when it isn't published, and what the person may do there (the api's word, @liveworkspace/
// community rights.ts). Throws ApiError on a 403 / 404 (not in its space, no such site), which the Share dialog shows as an
// unavailable section.
export async function apiGetCommunityPost(
  ownerId: string,
  siteId: string,
): Promise<CommunityOwnPostResponse> {
  const res = await apiFetch(siteCommunityUrl(siteId), {
    headers: await apiHeaders(ownerId),
  });
  const answer = await expectOk<CommunityOwnPostResponse>(res, 'load community post');
  return { ...answer, post: answer.post ?? null };
}

// Publish the site, or update its listing when it is already published (Edit Listing: the same
// PUT). A refusal throws ApiError carrying the worker's code (signed out, a team site, a share password set, an
// empty first page, the post limit, an invalid field); communityErrorMessage words each one.
export async function apiPublishCommunityPost(
  ownerId: string,
  siteId: string,
  input: CommunityPostInput,
): Promise<CommunityOwnPost> {
  const res = await apiFetch(siteCommunityUrl(siteId), {
    method: 'PUT',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify(input),
  });
  const { post } = await expectOk<{ post: CommunityOwnPost }>(res, 'publish community post');
  return post;
}

// Remove From Community. A 404 (already removed, in another tab) counts as done.
export async function apiRemoveCommunityPost(ownerId: string, siteId: string): Promise<void> {
  return apiDelete(siteCommunityUrl(siteId), ownerId, {
    action: 'remove community post',
  });
}

// The most used tags, offered as suggestions in the publish dialog: this app's, from the liveworkspace
// Community service (liveworkspace/docs/specs/007-community/community.md). The facets read is public, so it goes out with no
// identity at all; any failure is just no suggestions.
export async function apiCommunityPopularTags(): Promise<string[]> {
  try {
    const res = await apiFetch(
      communityServiceUrl('livesites.app', '/facets', {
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
