// Performance reviews (livepeople/docs/specs/006-person/reviews.md): the period, the scale and the moves between states.
import { addDays, addMonths } from './dates';

/** A scale's labels, lowest first: step 1 is the first. */
export type Scale = readonly string[];

export const DEFAULT_SCALE: Scale = [
  'Needs support',
  'Developing',
  'On track',
  'Strong',
  'Outstanding',
];
export const SCALE_LABEL_MAX = 60;

export function isScale(value: unknown): value is Scale {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.length <= 10 &&
    value.every(
      (label) =>
        typeof label === 'string' && label.trim() !== '' && label.length <= SCALE_LABEL_MAX,
    )
  );
}

export const REVIEW_STATUSES = ['draft', 'in-progress', 'completed'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** The part of a review its state turns on. `scale` is its own copy, kept from the moment it is completed. */
export type ReviewState = { status: ReviewStatus; rating: number | null; scale: Scale | null };

/** The scale a review is read against: its own copy, or the person's while it has none. */
export const scaleOf = (review: Pick<ReviewState, 'scale'>, persons: Scale): Scale =>
  review.scale ?? persons;

export type ReviewMove =
  { ok: true; review: ReviewState } | { ok: false; why: 'unrated' | 'off-scale' };

export function reviewStatus(review: ReviewState, to: ReviewStatus, persons: Scale): ReviewMove {
  if (to !== 'completed') return { ok: true, review: { ...review, status: to } };
  if (review.rating === null) return { ok: false, why: 'unrated' };
  const scale = [...scaleOf(review, persons)];
  if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > scale.length)
    return { ok: false, why: 'off-scale' };
  return { ok: true, review: { status: to, rating: review.rating, scale } };
}

export const PERIOD_PRESETS = ['quarterly', 'annual', 'probation', '30-60-90'] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];
export type Period = { start: string; end: string };

const MONTHS = { quarterly: 3, annual: 12, probation: 6 } as const;

/** The preset's period ending on `end`, both days in it. */
export function periodOf(preset: PeriodPreset, end: string): Period {
  const start =
    preset === '30-60-90' ? addDays(end, -89) : addDays(addMonths(end, -MONTHS[preset]), 1);
  return { start, end };
}

/** Every record dated within the period, both ends included, in the order given. */
export const recordsIn = <R extends { date: string }>(records: readonly R[], period: Period): R[] =>
  records.filter(({ date }) => date >= period.start && date <= period.end);
