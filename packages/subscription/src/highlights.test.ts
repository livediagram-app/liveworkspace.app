import { describe, expect, it } from 'vitest';
import { historyTitle, proHighlights } from './highlights';
import { TIER_LIMITS } from './tiers';

describe('the biggest steps up a paid tier gives', () => {
  it('names four, each figure from the tiers’ table', () => {
    const pro = proHighlights();
    expect(pro.map((h) => h.key)).toEqual(['history', 'ai', 'storage', 'publish']);
    const ai = pro.find((h) => h.key === 'ai')!;
    expect(ai.title).toBe('6× the AI');
    expect(ai.detail).toBe(
      `${TIER_LIMITS.pro.aiCreditsPerMonth} credits a month a member, up from ${TIER_LIMITS.free.aiCreditsPerMonth}`,
    );
    expect(pro.find((h) => h.key === 'storage')!.title).toBe('5 GB of Storage Each');
  });

  it('says unlimited history as such, and a number of days otherwise', () => {
    expect(historyTitle(null)).toBe('Unlimited Version History');
    expect(historyTitle(90)).toBe('90 Days of History');
  });
});
