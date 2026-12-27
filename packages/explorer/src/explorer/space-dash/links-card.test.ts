// Shared by Link's words (LinksCard.tsx, Work Tracker 1687): a link lapsing within the week says when; each item counts
// by its most open link, a public one before its level.
import { describe, expect, it } from 'vitest';
import { expiryWords, partOf } from './LinksCard';

const D = 24 * 60 * 60 * 1000;

describe('Shared by Link words', () => {
  it('says when a link lapses within the week, and nothing past it', () => {
    // Nine in the morning, the reader's time.
    const now = new Date(2026, 5, 10, 9).getTime();
    expect(expiryWords(null, now)).toBeNull();
    expect(expiryWords(now + 8 * D, now)).toBeNull();
    expect(expiryWords(now + 3 * D, now)).toBe('Expires in 3 days');
    expect(expiryWords(now + D, now)).toBe('Expires tomorrow');
    // Later the same day is today; just past midnight, hours away, is tomorrow.
    expect(expiryWords(now + 8 * 60 * 60 * 1000, now)).toBe('Expires today');
    expect(expiryWords(now + 16 * 60 * 60 * 1000, now)).toBe('Expires tomorrow');
    expect(expiryWords(now, now)).toBe('Expires today');
  });

  it('counts a public link as Public whatever its level', () => {
    expect(partOf({ level: 'edit', public: true })).toBe('public');
    expect(partOf({ level: 'participate', public: false })).toBe('participate');
  });
});
