import { afterEach, describe, expect, it, vi } from 'vitest';
import { meetingDay } from './meeting-words';

// liveworkspace/docs/specs/004-index/item-calls.md "Meetings": a meeting's day heading is its calendar day in the
// reader's own zone.
describe('meetingDay', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('says Yesterday for the day before, just after midnight following a spring-forward day', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    // Sunday 8 March 2026 is 23 hours long in Los Angeles; it is now 00:30 on Monday 9 March.
    const now = new Date(2026, 2, 9, 0, 30).getTime();
    expect(meetingDay(new Date(2026, 2, 8, 10, 0).getTime(), now)).toBe('Yesterday');
    expect(meetingDay(new Date(2026, 2, 7, 23, 45).getTime(), now)).not.toBe('Yesterday');
  });
});
