// Catch Up's reads on the wire (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C2, C3): GET
// /api/projects/:id/catch-up?since=<ms>, every kept history entry since then by anyone but the reader, and POST
// /api/projects/:id/catch-up/summary, two sentences by AI from the range's counts and some of its cards.

import {
  CATCH_UP_GROUPS,
  CATCH_UP_SUMMARY_CARDS_MAX,
  type CatchUpCounts,
  type CatchUpEntry,
  type CatchUpGroupId,
} from '@liveplanner/items';

export type { CatchUpCounts, CatchUpEntry, CatchUpGroupId } from '@liveplanner/items';

export type CatchUpResponse = {
  /** The range's start, as asked (ms). */
  since: number;
  /** Every kept entry since then by someone other than the reader, newest first, each author by name and colour. */
  entries: CatchUpEntry[];
  /** More entries were kept than one read answers: the oldest of the range are left out. */
  truncated: boolean;
};

export interface CatchUpSummaryRequest {
  counts: CatchUpCounts;
  /** Up to CATCH_UP_SUMMARY_CARDS_MAX cards and the group each is in: the api reads their numbers and titles. */
  cards: { id: string; group: CatchUpGroupId }[];
  // The team the page says it is in. It never picks a key: the api reads the space from the item's own record.
  teamId?: string;
  /** The person picked built-in AI, though a key applies. */
  ai?: 'built-in';
}

export type CatchUpSummaryResponse = { summary: string; provider: string; model: string };

export const CATCH_UP_ERRORS = [
  // A since that is not a time within the last 30 days (400).
  'catch_up_range',
  // A guest (403): the summary is for signed-in people, as Ask is.
  'catch_up_needs_account',
  // A body that can't be read (400).
  'catch_up_invalid',
  // No model, a count that couldn't be read (503); a model that erred (502); today's built-in AI used (429).
  'catch_up_unavailable',
  'catch_up_failed',
  'catch_up_built_in_limit',
  'ai_key_failed',
  'ai_off',
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type CatchUpError = (typeof CATCH_UP_ERRORS)[number];

const COUNT_MAX = 1_000_000;
const ID_MAX = 64;
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= COUNT_MAX;
const isId = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.length <= ID_MAX;

/** A summary request read from a body, or null when any part of it is not one. */
export function readCatchUpSummaryRequest(raw: unknown): CatchUpSummaryRequest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  const c = body['counts'];
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const counts = c as Record<string, unknown>;
  const keys = ['finished', 'new', 'back', 'overdue', 'comments'] as const;
  if (!keys.every((k) => isCount(counts[k]))) return null;
  const cards = body['cards'];
  if (!Array.isArray(cards) || cards.length > CATCH_UP_SUMMARY_CARDS_MAX) return null;
  const read: CatchUpSummaryRequest['cards'] = [];
  for (const card of cards) {
    if (!card || typeof card !== 'object') return null;
    const { id, group } = card as { id?: unknown; group?: unknown };
    if (!isId(id) || !(CATCH_UP_GROUPS as readonly unknown[]).includes(group)) return null;
    read.push({ id, group: group as CatchUpGroupId });
  }
  const teamId = body['teamId'];
  if (teamId !== undefined && !isId(teamId)) return null;
  const ai = body['ai'];
  if (ai !== undefined && ai !== 'built-in') return null;
  return {
    counts: {
      finished: counts['finished'] as number,
      new: counts['new'] as number,
      back: counts['back'] as number,
      overdue: counts['overdue'] as number,
      comments: counts['comments'] as number,
    },
    cards: read,
    ...(teamId ? { teamId } : {}),
    ...(ai ? { ai } : {}),
  };
}
