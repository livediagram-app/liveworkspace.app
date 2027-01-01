import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dayWithYear, daysBetween, isDay, shortDay } from './dates';

describe('days', () => {
  it('takes a real calendar day and nothing else', () => {
    expect(isDay('2028-02-29')).toBe(true);
    for (const bad of ['2027-02-29', '2027-13-01', '2027-1-1', '', 5, null, '2027-01-01T00:00:00Z'])
      expect(isDay(bad)).toBe(false);
  });
  it('counts across a clock change and a year end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-03-30', '2026-03-28')).toBe(-2);
  });
  it('reads the same everywhere, September too', () => {
    expect(shortDay('2026-09-08')).toBe('8 Sep');
    expect(dayWithYear('2026-12-17')).toBe('17 Dec 2026');
    expect(shortDay('2026-13-01')).toBe('1 ');
  });
  it('keeps the day of the month, or takes the last', () => {
    expect(addMonths('2027-01-15', 1)).toBe('2027-02-15');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-31');
  });
});
