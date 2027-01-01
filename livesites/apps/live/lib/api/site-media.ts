// What a pasted video or website link is (docs/specs/030-site/video-and-embeds.md "In the editor"), read by the api
// (`GET /api/site-media`): the browser can't read another site. A refusal's words are fit to show.
import type { SiteMediaAnswer, SiteMediaFound } from '@livesites/api-schema';
import { API_BASE, apiFetch, apiHeaders } from './core';

const FAILED = "Couldn't reach livesites. Check your connection and try again.";

export async function apiSiteMedia(
  ownerId: string,
  url: string,
  signal?: AbortSignal,
): Promise<{ found: SiteMediaFound } | { words: string }> {
  try {
    const res = await apiFetch(`${API_BASE}/site-media?url=${encodeURIComponent(url)}`, {
      headers: await apiHeaders(ownerId),
      ...(signal ? { signal } : {}),
    });
    if (res.status === 429)
      return { words: 'Too many links just now. Wait a minute and try again.' };
    const body = (await res.json().catch(() => null)) as SiteMediaAnswer | null;
    if (res.ok && body && 'found' in body) return { found: body.found };
    return { words: body && 'message' in body && body.message ? body.message : FAILED };
  } catch {
    return { words: FAILED };
  }
}
