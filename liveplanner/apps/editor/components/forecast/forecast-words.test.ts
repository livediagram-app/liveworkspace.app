// docs/specs/026-plan/forecast.md "The answers", "The history": the words the tool and its widget say.
import { describe, expect, it } from 'vitest';
import { todayNumber } from '@liveplanner/items';
import {
  dayIso,
  defaultByDay,
  forecastDayLabel,
  historyNote,
  howManyWords,
  likelihoodLabel,
  thinWords,
  weekEndDay,
  whenWords,
} from './forecast-words';

// Friday 18 December 2026.
const TODAY = todayNumber(new Date(2026, 11, 18));

describe('forecast words', () => {
  it('names a day, with its year only when it is not this year', () => {
    expect(forecastDayLabel(TODAY + 7, TODAY)).toBe('25 Dec');
    expect(forecastDayLabel(TODAY + 14, TODAY)).toBe('1 Jan 2027');
    expect(dayIso(TODAY)).toBe('2026-12-18');
    expect(weekEndDay(TODAY, 2)).toBe(TODAY + 14);
  });

  it('starts How Many on the Friday four weeks on', () => {
    expect(dayIso(defaultByDay(TODAY))).toBe('2027-01-15');
    // From a Monday, the Friday after four weeks.
    expect(dayIso(defaultByDay(TODAY + 3))).toBe('2027-01-22');
  });

  it('says When, and more than 10 years past the cap', () => {
    const w = whenWords({ kind: 'when', p50: 1, p85: 2, beyond: 0, likelihood: [] }, TODAY);
    expect(w).toEqual({
      strong: '85% likely by 1 Jan 2027',
      soft: '50% likely by 25 Dec',
      short: '85% likely by 1 Jan 2027 · 50% by 25 Dec',
    });
    const far = whenWords({ kind: 'when', p50: null, p85: null, beyond: 1, likelihood: [] }, TODAY);
    expect(far.strong).toBe('More than 10 years at this pace');
    expect(far.soft).toBe('50%: more than 10 years at this pace');
    expect(far.short).toBe('More than 10 years at this pace');
  });

  it('says How Many, never past what is left', () => {
    expect(howManyWords({ kind: 'how-many', p85: 4, p50: 9 }, 12, '15 Jan')).toEqual({
      strong: '85% likely: at least 4 cards',
      soft: '50% likely: at least 9 cards',
      short: '85% likely: at least 4 · 50%: 9 by 15 Jan',
    });
    expect(howManyWords({ kind: 'how-many', p85: 12, p50: 12 }, 12, '').strong).toBe(
      '85% likely: all 12 cards',
    );
    expect(howManyWords({ kind: 'how-many', p85: 1, p50: 1 }, 5, '').strong).toBe(
      '85% likely: at least 1 card',
    );
  });

  it('says what an answer is from, and what thin history needs', () => {
    expect(historyNote([2, 4, 3])).toBe(
      'From 3 weeks of finished cards: 3 a week on average. A forecast, not a promise.',
    );
    expect(historyNote([])).toMatch(/^From 0 weeks of finished cards: 0 a week/);
    expect(thinWords(90, 1).line).toBe(
      'Forecast needs at least 3 weeks with a finished card in the last 90 days; this plan has 1.',
    );
    expect(likelihoodLabel(1, 0.856, TODAY)).toBe('By 25 Dec: 86% likely');
  });
});
