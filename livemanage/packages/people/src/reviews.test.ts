import { describe, expect, it } from 'vitest';
import { DEFAULT_SCALE, isScale, periodOf, recordsIn, reviewStatus, scaleOf } from './reviews';

describe('a rating scale', () => {
  it('is 1 to 5 by default', () =>
    expect(DEFAULT_SCALE).toEqual(['Well Below', 'Below', 'On Track', 'Strong', 'Outstanding']));
  it('has 2 to 10 labelled steps', () => {
    expect(isScale(DEFAULT_SCALE)).toBe(true);
    expect(isScale(['No', 'Yes'])).toBe(true);
    const many = (n: number) => Array.from({ length: n }, (_, i) => `Step ${i}`);
    expect(isScale(many(10))).toBe(true);
    for (const bad of [many(1), many(11), ['a', ' '], ['a', 'x'.repeat(61)], ['a', 2], 'ab', null])
      expect(isScale(bad)).toBe(false);
  });
  it('is the finished review’s own copy, whatever the person’s is now', () => {
    const old = ['Low', 'High'];
    expect(scaleOf({ scale: old }, DEFAULT_SCALE)).toBe(old);
    expect(scaleOf({ scale: null }, DEFAULT_SCALE)).toBe(DEFAULT_SCALE);
  });
});

describe('a period', () => {
  it('takes both ends', () => {
    const at = (date: string) => ({ date });
    const records = ['2026-03-31', '2026-04-01', '2026-06-30', '2026-07-01'].map(at);
    expect(recordsIn(records, { start: '2026-04-01', end: '2026-06-30' })).toEqual([
      at('2026-04-01'),
      at('2026-06-30'),
    ]);
  });
  it('is worked out from its preset, in whole months where it ends on a month’s last day', () => {
    expect(periodOf('quarter', '2026-06-30').start).toBe('2026-04-01');
    expect(periodOf('half-year', '2026-12-31').start).toBe('2026-07-01');
    expect(periodOf('year', '2026-06-30')).toEqual({ start: '2025-07-01', end: '2026-06-30' });
    expect(periodOf('quarter', '2026-05-14').start).toBe('2026-02-15');
  });
});

describe('moving a review on', () => {
  const draft = { status: 'draft' as const, rating: null, scale: null };
  it('completes only once rated, keeping a copy of the scale', () => {
    expect(reviewStatus(draft, 'completed', DEFAULT_SCALE)).toEqual({ ok: false, why: 'unrated' });
    const done = reviewStatus({ ...draft, rating: 4 }, 'completed', DEFAULT_SCALE);
    expect(done).toEqual({
      ok: true,
      review: { status: 'completed', rating: 4, scale: DEFAULT_SCALE },
    });
    expect(done.ok && done.review.scale).not.toBe(DEFAULT_SCALE);
  });
  it('refuses a rating off its scale', () => {
    for (const rating of [0, 6, 2.5])
      expect(reviewStatus({ ...draft, rating }, 'completed', DEFAULT_SCALE)).toEqual({
        ok: false,
        why: 'off-scale',
      });
  });
  it('reopens on its own copy', () => {
    const done = { status: 'completed' as const, rating: 2, scale: ['Low', 'High'] };
    const open = reviewStatus(done, 'in-progress', DEFAULT_SCALE);
    expect(open).toEqual({ ok: true, review: { ...done, status: 'in-progress' } });
    expect(open.ok && reviewStatus(open.review, 'completed', DEFAULT_SCALE)).toMatchObject({
      review: { scale: ['Low', 'High'] },
    });
  });
});
