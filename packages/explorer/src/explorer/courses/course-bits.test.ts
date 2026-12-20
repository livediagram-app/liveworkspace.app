// A course's due date in the reader's locale (liveworkspace/docs/specs/004-index/one-explorer.md "Dates"), never a
// fixed one: "3 Nov" in the UK, "Nov 3" in the US, with the year when it is not this one.
import { describe, expect, it } from 'vitest';
import { shortDate } from './course-bits';

describe('shortDate', () => {
  const now = new Date(2026, 10, 20).getTime();

  it('orders the day and month as the locale does', () => {
    const due = new Date(2026, 10, 3).getTime();
    expect(shortDate(due, now, 'en-GB')).toBe('3 Nov');
    expect(shortDate(due, now, 'en-US')).toBe('Nov 3');
  });

  it('adds the year for another year', () => {
    const due = new Date(2027, 0, 5).getTime();
    expect(shortDate(due, now, 'en-GB')).toBe('5 Jan 2027');
    expect(shortDate(due, now, 'en-US')).toBe('Jan 5, 2027');
  });
});
