import { describe, expect, it } from 'vitest';
import { stepDueDay } from './cross-app-door';

// liveworkspace/docs/specs/018-automations/automations.md "Steps in other apps": Create a Card in a Plan is due N days
// after the day it fires, in the rule's time zone.
describe('a Create a Card step’s due day', () => {
  // 09:00 on Monday 14 December in Auckland is 20:00 on Sunday 13 December in UTC.
  const aucklandMorning = Date.UTC(2026, 11, 13, 20);

  it('counts from the day the rule fired in its own zone', () => {
    expect(stepDueDay(0, aucklandMorning, 'Pacific/Auckland')).toBe('2026-12-14');
    expect(stepDueDay(7, aucklandMorning, 'Pacific/Auckland')).toBe('2026-12-21');
    // 17:00 on Sunday 13 December in Los Angeles is 01:00 on the 14th in UTC.
    expect(stepDueDay(1, Date.UTC(2026, 11, 14, 1), 'America/Los_Angeles')).toBe('2026-12-14');
  });

  it('counts in UTC with no zone, or one the runtime does not know', () => {
    expect(stepDueDay(0, aucklandMorning, undefined)).toBe('2026-12-13');
    expect(stepDueDay(0, aucklandMorning, 'Mars/Olympus')).toBe('2026-12-13');
  });
});
