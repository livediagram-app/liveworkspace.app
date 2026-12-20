// docs/specs/026-plan/forecast.md "The answers": Forecast's dates follow the person's own date style, never a fixed
// "12 Feb". A file of its own, so the runtime's locale is set before `dayLabel` makes (and keeps) its formatters.
import { afterAll, describe, expect, it } from 'vitest';

const RealFormat = Intl.DateTimeFormat;
// Someone reading in the US: the runtime's default locale is en-US.
Intl.DateTimeFormat = function (locale?: string | string[], options?: Intl.DateTimeFormatOptions) {
  return new RealFormat(locale ?? 'en-US', options);
} as typeof Intl.DateTimeFormat;
afterAll(() => {
  Intl.DateTimeFormat = RealFormat;
});

const { todayNumber } = await import('@liveplanner/items');
const { forecastDayLabel, likelihoodLabel, whenWords } = await import('./forecast-words');

// Friday 18 December 2026.
const TODAY = todayNumber(new Date(2026, 11, 18));

describe('forecast dates in the US', () => {
  it('reads month first, as a card date there does', () => {
    expect(forecastDayLabel(TODAY + 7, TODAY)).toBe('Dec 25');
    expect(forecastDayLabel(TODAY + 14, TODAY)).toBe('Jan 1, 2027');
    expect(likelihoodLabel(1, 0.856, TODAY)).toBe('By Dec 25: 86% likely');
    expect(
      whenWords({ kind: 'when', p50: 1, p85: 2, beyond: 0, likelihood: [] }, TODAY).strong,
    ).toBe('85% likely by Jan 1, 2027');
  });
});
