import { describe, expect, it } from 'vitest';
import { dayNear, fullDay, howLong, MONTHS, monthAndYear, plural, shortDay, today } from './dates';

describe('days as people read them', () => {
  it('formats a day without a time zone moving it', () => {
    expect(fullDay('2026-12-17')).toBe('Thursday 17 December');
    expect(shortDay('2026-01-08')).toBe('8 Jan');
    expect(monthAndYear('2025-03-01')).toBe('March 2025');
    expect(MONTHS).toHaveLength(12);
  });
  it('says the year only when it is another one', () => {
    expect(dayNear('2026-12-22', '2026-12-31')).toBe('22 Dec');
    expect(dayNear('2025-12-22', '2026-12-31')).toBe('22 Dec 2025');
  });
  it('reads today where the reader is', () => {
    expect(today(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
  it('says how long and how many', () => {
    expect([45, 60, 80, 121].map(howLong)).toEqual([
      '45 minutes',
      '1 hour',
      '1 hour 20 minutes',
      '2 hours 1 minute',
    ]);
    expect(plural(1, 'record')).toBe('1 record');
    expect(plural(2, 'person', 'people')).toBe('2 people');
  });
});
