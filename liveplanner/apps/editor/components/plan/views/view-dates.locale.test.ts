// @vitest-environment jsdom
// docs/specs/026-plan/plan-views.md "Dates": the Gantt's drag labels, the flow charts' days and a calendar's move
// announcement follow the person's own date style, never a fixed "3 Nov". A file of its own, so the runtime's locale
// is set before `dayLabel` makes (and keeps) its formatters.
import { afterAll, describe, expect, it } from 'vitest';

const RealFormat = Intl.DateTimeFormat;
// Someone reading in the US: the runtime's default locale is en-US.
Intl.DateTimeFormat = function (locale?: string | string[], options?: Intl.DateTimeFormatOptions) {
  return new RealFormat(locale ?? 'en-US', options);
} as typeof Intl.DateTimeFormat;
afterAll(() => {
  Intl.DateTimeFormat = RealFormat;
});

const { dayNumber } = await import('@liveplanner/items');
const { ganttDayLabel, ganttPreviewLabel } = await import('./gantt-drag');
const { flowDayLabel, periodLabel } = await import('./flow-chart-model');
const { movedDayLabel } = await import('./CalendarView');

const NOV_3 = dayNumber('2026-11-03')!;

describe('plan view dates in the US', () => {
  it('names a dragged Gantt day month first', () => {
    expect(ganttDayLabel(NOV_3)).toBe('Nov 3');
    expect(
      ganttPreviewLabel({ itemId: 'a', from: NOV_3, to: NOV_3 + 2, day: NOV_3, whole: true }),
    ).toBe('Nov 3 → Nov 5');
  });

  it('names a flow chart day month first', () => {
    expect(flowDayLabel(NOV_3)).toBe('Nov 3');
    expect(periodLabel(NOV_3, 'week')).toBe('Week of Nov 3');
  });

  it('announces a calendar move month first, with its year', () => {
    expect(movedDayLabel(NOV_3)).toBe('November 3, 2026');
  });
});
