import { describe, expect, it } from 'vitest';
import { SHARE_LINK_EXPIRY_MS } from '@liveworkspace/index-client';
import { passEndingSoon } from './pass-time';

describe('when a pass warns that it is running out', () => {
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;
  const pass = (expiry: 'week' | 'month' | 'sixMonths', left: number, now = 1e12) => ({
    expiry,
    expiresAt: now + left,
    createdAt: now + left - SHARE_LINK_EXPIRY_MS[expiry],
  });

  it('stays calm with time ahead, whatever the lifetime', () => {
    expect(passEndingSoon(pass('week', 7 * DAY), 1e12)).toBe(false);
    expect(passEndingSoon(pass('week', 18 * HOUR), 1e12)).toBe(false);
    expect(passEndingSoon(pass('month', 2 * DAY), 1e12)).toBe(false);
    expect(passEndingSoon(pass('sixMonths', 30 * DAY), 1e12)).toBe(false);
    expect(passEndingSoon({ expiry: 'never', expiresAt: null, createdAt: 0 }, 1e12)).toBe(false);
  });

  it('warns in the last tenth of its life or its last day, whichever is shorter', () => {
    // A week's tenth is 16.8 hours, shorter than a day.
    expect(passEndingSoon(pass('week', 16 * HOUR), 1e12)).toBe(true);
    expect(passEndingSoon(pass('month', 23 * HOUR), 1e12)).toBe(true);
    expect(passEndingSoon(pass('sixMonths', DAY), 1e12)).toBe(true);
    expect(passEndingSoon(pass('sixMonths', 0), 1e12)).toBe(true);
  });

  it('measures an extended pass by the lifetime it was issued for, not since it was first made', () => {
    // Made a year ago and extended a week: still calm with six days to go.
    expect(
      passEndingSoon(
        { expiry: 'week', expiresAt: 1e12 + 6 * DAY, createdAt: 1e12 - 365 * DAY },
        1e12,
      ),
    ).toBe(false);
  });
});
