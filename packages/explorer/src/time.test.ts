import { describe, expect, it } from 'vitest';
import { relativeSince } from './time';
import { minutesAgo } from './explorer/home/HomeItem';
import { formatAgo } from './explorer/details/details-format';

// one-explorer.md "Relative times": a card, Live Now and the Details view word the same time the same way.
describe('relativeSince', () => {
  const now = Date.UTC(2026, 11, 11, 12, 0);
  it('words minutes and seconds as the rest of the Explorer does', () => {
    expect(relativeSince(now - 2_000, now)).toBe('just now');
    expect(relativeSince(now - 12_000, now)).toBe('12 sec ago');
    expect(relativeSince(now - 60_000, now)).toBe('1 min ago');
    expect(relativeSince(now - 7 * 60_000, now)).toBe('7 min ago');
    expect(relativeSince(now - 3 * 3_600_000, now)).toBe('3 hours ago');
  });

  it('agrees with Live Now and the Details view', () => {
    const at = now - 7 * 60_000;
    expect(relativeSince(at, now)).toBe(minutesAgo(at, now));
    expect(formatAgo(at, { now, locale: 'en-GB', timeZone: 'UTC' })).toBe('7 min ago');
  });
});
