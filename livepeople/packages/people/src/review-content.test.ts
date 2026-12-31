import { describe, expect, it } from 'vitest';
import { DEFAULT_SCALE } from './reviews';
import { FREE_REVIEWS, readReview, reviewAllowed, scaleAllowed } from './review-content';

const full = {
  title: 'Year review',
  start: '2026-01-01',
  end: '2026-12-31',
  rating: 4,
  strengths: 'Calm',
  improve: 'Share sooner',
  goals: 'Lead across teams',
  summary: 'A strong year',
  pinned: ['a', 'b'],
};

describe('what a review holds', () => {
  it('is read field by field', () => {
    expect(readReview({ ...full, status: 'completed', secret: 1 })).toEqual({
      ok: true,
      review: full,
    });
    expect(readReview({ start: '2026-01-01', end: '2026-01-01' })).toEqual({
      ok: true,
      review: {
        title: '',
        start: '2026-01-01',
        end: '2026-01-01',
        rating: null,
        strengths: '',
        improve: '',
        goals: '',
        summary: '',
        pinned: [],
      },
    });
  });
  it('names the field that is wrong', () => {
    const why = (over: unknown) => {
      const read = readReview(typeof over === 'object' && over ? { ...full, ...over } : over);
      return read.ok ? null : read.why;
    };
    expect(why(null)).toBe('review');
    expect(why({ start: 'x' })).toBe('start');
    expect(why({ end: '2025-12-31' })).toBe('end');
    expect(why({ end: 4 })).toBe('end');
    for (const rating of [0, 11, 2.5, '4']) expect(why({ rating })).toBe('rating');
    expect(why({ title: 'x'.repeat(201) })).toBe('title');
    expect(why({ goals: 'x'.repeat(20_001) })).toBe('goals');
    expect(why({ pinned: 'a' })).toBe('pinned');
    expect(why({ pinned: [4] })).toBe('pinned');
    expect(why({ pinned: Array.from({ length: 51 }, (_, i) => String(i)) })).toBe('pinned');
  });
});

describe('Free and Pro', () => {
  it('allows two reviews on Free and any number on Pro', () => {
    expect(FREE_REVIEWS).toBe(2);
    expect(reviewAllowed(1, false)).toBe(true);
    expect(reviewAllowed(2, false)).toBe(false);
    expect(reviewAllowed(200, true)).toBe(true);
  });
  it('allows a custom scale on Pro, and always the default or the one already in use', () => {
    const own = ['No', 'Yes'];
    expect(scaleAllowed(own, DEFAULT_SCALE, true)).toBe(true);
    expect(scaleAllowed(own, DEFAULT_SCALE, false)).toBe(false);
    expect(scaleAllowed([...DEFAULT_SCALE], own, false)).toBe(true);
    expect(scaleAllowed([...own], own, false)).toBe(true);
  });
});
