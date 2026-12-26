// docs/specs/026-plan/plan-views.md "Dates", catch-up.md: the Gantt's week ticks and Catch Up's start date follow the
// person's own date style, never a fixed "3 Nov". A file of its own, so the runtime's locale is set before `dayLabel`
// makes (and keeps) its formatters.
import { afterAll, describe, expect, it } from 'vitest';

const RealFormat = Intl.DateTimeFormat;
// Someone reading in the US: the runtime's default locale is en-US.
Intl.DateTimeFormat = function (locale?: string | string[], options?: Intl.DateTimeFormatOptions) {
  return new RealFormat(locale ?? 'en-US', options);
} as typeof Intl.DateTimeFormat;
afterAll(() => {
  Intl.DateTimeFormat = RealFormat;
});

const { ganttModel } = await import('./plan-view-gantt');
const { catchUpStartWords } = await import('./catch-up');

describe('plan dates in the US', () => {
  it('ticks the Gantt month first', () => {
    const m = ganttModel([], new Map(), new Date(2026, 9, 5, 12), ['project']);
    expect(m.ticks[0]!.label).toBe('Sep 28');
  });

  it('names Catch Up’s start month first', () => {
    const now = new Date(2026, 11, 18, 10).getTime();
    expect(catchUpStartWords(new Date(2026, 11, 3).getTime(), now)).toBe('Dec 3');
    expect(catchUpStartWords(new Date(2025, 11, 3).getTime(), now)).toBe('Dec 3, 2025');
  });

  it('names Catch Up’s start time in the 12-hour clock', () => {
    const now = new Date(2026, 11, 18, 18).getTime();
    expect(catchUpStartWords(new Date(2026, 11, 18, 14, 5).getTime(), now)).toMatch(/^0?2:05\sPM$/);
  });
});
