// A public roadmap's page talking to the api (docs/specs/026-plan/public-roadmap.md "How it answers"): plain fetches,
// no identity and no editor modules, so the page stays small. Every failure comes back as a value the page can say.
import type {
  PublicRoadmap,
  PublicRoadmapCardView,
  RoadmapErrorBody,
  RoadmapIdeaResponse,
  RoadmapMyIdea,
  RoadmapMyIdeasResponse,
  RoadmapVoteResponse,
} from '@liveplanner/api-schema';
import { API_BASE } from '@liveworkspace/workbench/lib/api/base';

const roadmapUrl = (planId: string, code: string, door = '') =>
  `${API_BASE}/roadmaps/${encodeURIComponent(planId)}/${encodeURIComponent(code)}${door ? `/${door}` : ''}`;

type RoadmapLoad =
  | { kind: 'ok'; data: PublicRoadmap }
  | { kind: 'not_found' }
  // The per-network read limit (429): how long its window has left, from the answer's Retry-After.
  | { kind: 'busy'; retryAfterMs: number }
  | { kind: 'error' };

// The limiter's window when the answer does not say (FORM_RATE_LIMITER's period), and the bounds a Retry-After is held
// to, so a strange header neither hammers the api nor leaves the page waiting for ever
// (docs/specs/026-plan/public-roadmap.md "States").
const ROADMAP_RETRY_DEFAULT_S = 60;
const RETRY_MIN_S = 5;
const RETRY_MAX_S = 300;

/** How long to wait before reading again, from a 429's Retry-After (seconds). */
export function retryAfterMs(header: string | null): number {
  const s = header !== null && /^\d{1,6}$/.test(header.trim()) ? Number(header.trim()) : NaN;
  const seconds = Number.isFinite(s)
    ? Math.min(RETRY_MAX_S, Math.max(RETRY_MIN_S, s))
    : ROADMAP_RETRY_DEFAULT_S;
  return seconds * 1000;
}

export async function loadPublicRoadmap(
  planId: string,
  code: string,
  browser: string,
  fetcher: typeof fetch = fetch,
): Promise<RoadmapLoad> {
  try {
    const res = await fetcher(
      `${roadmapUrl(planId, code)}?browser=${encodeURIComponent(browser)}`,
      { cache: 'no-store' },
    );
    if (res.status === 404) return { kind: 'not_found' };
    if (res.status === 429)
      return { kind: 'busy', retryAfterMs: retryAfterMs(res.headers.get('Retry-After')) };
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', data: (await res.json()) as PublicRoadmap };
  } catch {
    return { kind: 'error' };
  }
}

export type VoteResult =
  | { kind: 'ok'; votes: number; voted: boolean }
  // The roadmap or the card went (unpublished, moved out of a shown column, voting turned off).
  | { kind: 'gone' }
  | { kind: 'full' }
  | { kind: 'busy' }
  | { kind: 'failed' };

export async function sendRoadmapVote(
  planId: string,
  code: string,
  body: { card: string; browser: string; up: boolean },
  fetcher: typeof fetch = fetch,
): Promise<VoteResult> {
  try {
    const res = await fetcher(roadmapUrl(planId, code, 'votes'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The hidden field a person never fills (public-roadmap.md "Upvotes").
      body: JSON.stringify({ ...body, website: '' }),
    });
    if (res.ok) {
      const answer = (await res.json()) as RoadmapVoteResponse;
      return { kind: 'ok', votes: answer.votes, voted: answer.voted };
    }
    if (res.status === 404) return { kind: 'gone' };
    if (res.status === 409) return { kind: 'full' };
    if (res.status === 429) return { kind: 'busy' };
    return { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

export type CardLoad =
  | { kind: 'ok'; view: PublicRoadmapCardView }
  // Not on the roadmap (moved to a hidden column, archived, gone), or the roadmap itself went.
  | { kind: 'gone' }
  | { kind: 'error' };

/** One card for the idea view, its description whole (public-roadmap.md "The idea view"). */
export async function loadRoadmapCard(
  planId: string,
  code: string,
  cardId: string,
  browser: string,
  fetcher: typeof fetch = fetch,
): Promise<CardLoad> {
  try {
    const res = await fetcher(
      `${roadmapUrl(planId, code, `cards/${encodeURIComponent(cardId)}`)}?browser=${encodeURIComponent(browser)}`,
      { cache: 'no-store' },
    );
    if (res.status === 404) return { kind: 'gone' };
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', view: (await res.json()) as PublicRoadmapCardView };
  } catch {
    return { kind: 'error' };
  }
}

export type IdeaResult =
  | { kind: 'ok'; idea: RoadmapIdeaResponse }
  | { kind: 'invalid' }
  // This browser's or this network's limit.
  | { kind: 'limit' }
  // The roadmap's own hourly limit, from everyone.
  | { kind: 'busy' }
  // The roadmap no longer takes ideas on the page (or went).
  | { kind: 'closed' }
  | { kind: 'failed' };

/** A visitor's idea (public-roadmap.md "Suggest an Idea on the page"). */
export async function sendRoadmapIdea(
  planId: string,
  code: string,
  body: { title: string; details: string; browser: string },
  fetcher: typeof fetch = fetch,
): Promise<IdeaResult> {
  try {
    const res = await fetcher(roadmapUrl(planId, code, 'ideas'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The hidden field a person never fills.
      body: JSON.stringify({ ...body, website: '' }),
    });
    if (res.ok) return { kind: 'ok', idea: (await res.json()) as RoadmapIdeaResponse };
    // 413: a body past the api's cap, which only a title or details over their limits could make.
    if (res.status === 400 || res.status === 413) return { kind: 'invalid' };
    if (res.status === 404) return { kind: 'closed' };
    if (res.status === 429) {
      const body = (await res.json().catch(() => null)) as RoadmapErrorBody | null;
      return { kind: body?.error === 'roadmap_ideas_busy' ? 'busy' : 'limit' };
    }
    return { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

/** Your Ideas: the ideas this browser suggested, or null when they could not be read. */
export async function loadMyIdeas(
  planId: string,
  code: string,
  browser: string,
  fetcher: typeof fetch = fetch,
): Promise<RoadmapMyIdea[] | null> {
  try {
    const res = await fetcher(
      `${roadmapUrl(planId, code, 'ideas')}?browser=${encodeURIComponent(browser)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return null;
    return ((await res.json()) as RoadmapMyIdeasResponse).ideas;
  } catch {
    return null;
  }
}
