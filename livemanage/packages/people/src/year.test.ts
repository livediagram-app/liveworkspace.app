import { describe, expect, it } from 'vitest';
import type { Catchup, PersonRecord, Sentiment } from './records';
import { compareReviews } from './reviews';
import { yearOf, yearsOf } from './year';

const catchup = (date: string, sentiment: Sentiment | null, more: Partial<Catchup> = {}) =>
  ({
    kind: 'catchup',
    date,
    time: null,
    minutes: null,
    draft: false,
    sentiment,
    headline: '',
    parts: [],
    themes: [],
    actions: [],
    ...more,
  }) satisfies Catchup;

const YEAR: PersonRecord[] = [
  catchup('2025-12-20', 'rough'),
  catchup('2026-01-08', 'okay', { themes: ['Workload'] }),
  catchup('2026-04-02', 'good'),
  catchup('2026-05-02', 'great', { themes: ['workload', 'Growth'] }),
  catchup('2026-06-01', 'great'),
  catchup('2026-09-10', 'tough'),
  catchup('2026-09-24', null),
  catchup('2026-12-03', 'good'),
  catchup('2026-12-31', 'rough', { draft: true }),
  { kind: 'comment', date: '2026-03-01', text: 'Praised' },
];

describe('a year of someone', () => {
  it('counts only finished catchups in the year', () => {
    const year = yearOf(YEAR, 2026);
    expect(year.catchups.map((c) => c.date)).toEqual([
      '2026-01-08',
      '2026-04-02',
      '2026-05-02',
      '2026-06-01',
      '2026-09-10',
      '2026-09-24',
      '2026-12-03',
    ]);
  });

  it('finds the best quarter, the toughest month, the lowest and the latest', () => {
    const year = yearOf(YEAR, 2026);
    expect(year.best).toEqual({ from: 4, to: 6 });
    expect(year.toughest).toBe(9);
    expect(year.lowest?.date).toBe('2026-09-10');
    expect(year.latest?.date).toBe('2026-12-03');
  });

  it('says how it mostly was, in the two commonest feelings next to each other', () => {
    expect(yearOf(YEAR, 2026).mostly).toEqual(['good', 'great']);
    for (const only of ['rough', 'great'] as const)
      expect(yearOf([catchup('2026-01-01', only)], 2026).mostly).toEqual([only]);
  });

  it('names the longest gap once it is five weeks or more', () => {
    expect(yearOf(YEAR, 2026).gap).toEqual({ from: '2026-06-01', to: '2026-09-10', weeks: 14 });
    expect(
      yearOf([catchup('2026-01-01', 'okay'), catchup('2026-01-29', 'okay')], 2026).gap,
    ).toBeNull();
  });

  it('leads with what was talked about most', () => {
    expect(yearOf(YEAR, 2026).themes[0]).toEqual({ theme: 'Workload', catchups: 2 });
  });

  it('claims nothing from too little', () => {
    const empty = yearOf([], 2026);
    expect(empty).toEqual({
      catchups: [],
      lowest: null,
      latest: null,
      gap: null,
      best: null,
      toughest: null,
      mostly: [],
      themes: [],
    });
    const steady = yearOf([catchup('2026-01-01', 'good'), catchup('2026-07-01', 'good')], 2026);
    expect(steady.best).toBeNull();
    expect(steady.toughest).toBeNull();
    expect(steady.lowest).toBeNull();
  });

  it('lists the years with anything in them and this one, newest first', () => {
    expect(yearsOf(YEAR, 2027)).toEqual([2027, 2026, 2025]);
  });
});

describe('against the last review', () => {
  const now = { rating: 4, scale: ['a', 'b', 'c', 'd', 'e'] };
  it('says which way the rating moved on the same scale', () => {
    expect(compareReviews(now, { rating: 3, scale: now.scale })).toEqual({ from: 3, change: 1 });
    expect(compareReviews(now, { rating: 4, scale: now.scale })).toEqual({ from: 4, change: 0 });
  });
  it('says nothing across two scales, or without both ratings', () => {
    expect(compareReviews(now, { rating: 3, scale: ['x', 'y'] })).toBeNull();
    expect(compareReviews({ ...now, rating: null }, { rating: 3, scale: now.scale })).toBeNull();
    expect(compareReviews(now, { rating: null, scale: now.scale })).toBeNull();
  });
});
