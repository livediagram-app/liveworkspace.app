import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { isNoteDay } from '@livehuddle/document';
import {
  CALENDAR_WEEKS,
  calendarMonth,
  canStepMonth,
  cursorOf,
  longDay,
  monthTitle,
  shortDay,
  shortDayAt,
  stepMonth,
} from './calendar-month';

// docs/specs/009-elements/team-pieces.md "Calendar Wall": six weeks of days, Monday first, each named as a note's day.

describe('calendarMonth', () => {
  it('lays November 2026 from Monday 26 October, today marked', () => {
    const cells = calendarMonth({ year: 2026, month: 10 }, '2026-11-07');
    expect(cells).toHaveLength(CALENDAR_WEEKS * 7);
    expect(cells[0]).toEqual({ day: '2026-10-26', date: 26, inMonth: false, isToday: false });
    expect(cells[6]!.day).toBe('2026-11-01');
    expect(cells[6]!.inMonth).toBe(true);
    expect(cells.filter((c) => c.isToday).map((c) => c.day)).toEqual(['2026-11-07']);
    expect(cells.filter((c) => c.inMonth)).toHaveLength(30);
    expect(cells.at(-1)!.day).toBe('2026-12-06');
  });

  it('starts a month that begins on a Monday in the first cell, and fits a 31-day month from a Sunday', () => {
    // June 2026 begins on a Monday.
    expect(calendarMonth({ year: 2026, month: 5 }, '')[0]!.day).toBe('2026-06-01');
    // March 2026 begins on a Sunday: 31 days need the sixth week.
    const march = calendarMonth({ year: 2026, month: 2 }, '');
    expect(march[6]!.day).toBe('2026-03-01');
    expect(march.filter((c) => c.inMonth).at(-1)!.day).toBe('2026-03-31');
  });

  it('counts a leap February', () => {
    expect(calendarMonth({ year: 2028, month: 1 }, '').filter((c) => c.inMonth)).toHaveLength(29);
  });

  it('costs next to nothing to lay out, a year of months at a time', () => {
    // A month is 42 cells; a re-render lays one. ~9ms measured for 1200 (~7µs a month); best of three, on CPU time.
    const best = Math.min(
      ...[0, 1, 2].map(() =>
        cpuMsOf(() => {
          for (let i = 0; i < 1200; i += 1)
            calendarMonth({ year: 2026, month: i % 12 }, '2026-11-07');
        }),
      ),
    );
    expect(best).toBeLessThan(cpuBudgetMs(40));
  });
});

describe('stepping and naming months', () => {
  it('steps across a year either way', () => {
    expect(stepMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(stepMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(stepMonth({ year: 2026, month: 5 }, -18)).toEqual({ year: 2024, month: 11 });
  });

  // A note's day is 2000 to 2100 (isNoteDay): a month past either end offered Pin to a day the room drops unseen.
  it('stops at January 2000 and December 2100, the months a note can be pinned in', () => {
    expect(stepMonth({ year: 2100, month: 11 }, 1)).toEqual({ year: 2100, month: 11 });
    expect(stepMonth({ year: 2000, month: 0 }, -1)).toEqual({ year: 2000, month: 0 });
    expect(stepMonth({ year: 2100, month: 5 }, 24)).toEqual({ year: 2100, month: 11 });
    expect(canStepMonth({ year: 2100, month: 11 }, 1)).toBe(false);
    expect(canStepMonth({ year: 2100, month: 10 }, 1)).toBe(true);
    expect(canStepMonth({ year: 2000, month: 0 }, -1)).toBe(false);
    expect(canStepMonth({ year: 2000, month: 1 }, -1)).toBe(true);
    // Every day either end month shows in its own month is one a note can be pinned to.
    for (const cursor of [
      stepMonth({ year: 2000, month: 0 }, -1),
      stepMonth({ year: 2100, month: 11 }, 1),
    ]) {
      for (const cell of calendarMonth(cursor, '').filter((c) => c.inMonth)) {
        expect(isNoteDay(cell.day)).toBe(true);
      }
    }
  });

  it('reads the month of a day', () => {
    expect(cursorOf('2026-11-07')).toEqual({ year: 2026, month: 10 });
  });

  it('names months and days in words, whatever the clock’s zone', () => {
    expect(monthTitle({ year: 2026, month: 10 }, 'en-GB')).toBe('November 2026');
    expect(shortDay('2026-11-05', 'en-GB')).toBe('5 Nov');
    expect(shortDay('2026-11-05', 'en-US')).toBe('Nov 5');
    expect(longDay('2026-11-05', 'en-GB')).toBe('5 November');
    expect(longDay('2026-11-05', 'en-US')).toBe('November 5');
  });
});

describe('one short date for every team piece', () => {
  it('reads a pin time as the calendar writes its day, in the reader’s locale', () => {
    expect(shortDayAt(new Date(2026, 10, 7, 23, 30).getTime())).toBe(shortDay('2026-11-07'));
    expect(shortDayAt(new Date(2026, 0, 1, 0, 5).getTime())).toBe(shortDay('2026-01-01'));
  });
});
