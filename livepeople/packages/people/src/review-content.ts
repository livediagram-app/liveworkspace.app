// What a review holds, and what Free and Pro allow (livepeople/docs/specs/006-person/reviews.md, 013-workspace/limits.md).
import { isDay } from './dates';
import { attempt, check, isFields, isId, orNull, upTo, Wrong } from './read';
import { RECORD_LIMITS } from './records';
import { DEFAULT_SCALE, type Scale } from './reviews';

export const PINNED_MAX = 50;
/** Reviews one person's file can hold on Free. Pro has no limit. */
export const FREE_REVIEWS = 2;

export type ReviewContent = {
  title: string;
  start: string;
  end: string;
  rating: number | null;
  strengths: string;
  improve: string;
  goals: string;
  summary: string;
  /** The records picked as evidence, by id. */
  pinned: string[];
};

export type ReviewRead = { ok: true; review: ReviewContent } | { ok: false; why: string };

// Up to the longest scale there can be; completing it checks it against the scale in use.
const isRating = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 10;

function readPinned(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > PINNED_MAX) throw new Wrong('pinned');
  return value.map((id) => check('pinned', id, isId));
}

export function readReview(value: unknown): ReviewRead {
  if (!isFields(value)) return { ok: false, why: 'review' };
  const text = (field: string) => check(field, value[field] ?? '', upTo(RECORD_LIMITS.text));
  const read = attempt((): ReviewContent => {
    const start = check('start', value.start, isDay);
    const end = check('end', value.end, isDay);
    if (end < start) throw new Wrong('end');
    return {
      title: check('title', value.title ?? '', upTo(RECORD_LIMITS.title)),
      start,
      end,
      rating: check('rating', value.rating ?? null, orNull(isRating)),
      strengths: text('strengths'),
      improve: text('improve'),
      goals: text('goals'),
      summary: text('summary'),
      pinned: readPinned(value.pinned ?? []),
    };
  });
  return read.ok ? { ok: true, review: read.value } : read;
}

/** Whether a file holding `held` reviews may start another. */
export const reviewAllowed = (held: number, pro: boolean): boolean => pro || held < FREE_REVIEWS;

const sameScale = (a: Scale, b: Scale) => a.length === b.length && a.every((l, i) => l === b[i]);

/** Whether the scale may be saved. On Free: the default, or the one already in use since before a downgrade. */
export const scaleAllowed = (next: Scale, now: Scale, pro: boolean): boolean =>
  pro || sameScale(next, DEFAULT_SCALE) || sameScale(next, now);
