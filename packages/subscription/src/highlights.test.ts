import { describe, expect, it } from 'vitest';
import { historyTitle, proHighlights } from './highlights';
import { TIER_LIMITS } from './tiers';

describe('the biggest steps up a paid tier gives', () => {
  it('names four, each figure from the tiers’ table', () => {
    const pro = proHighlights('pro');
    expect(pro.map((h) => h.key)).toEqual(['history', 'ai', 'storage', 'publish']);
    const ai = pro.find((h) => h.key === 'ai')!;
    expect(ai.detail).toContain(String(TIER_LIMITS.pro.aiCreditsPerMonth));
    expect(ai.detail).not.toContain('a member');
    expect(pro.find((h) => h.key === 'storage')!.title).not.toContain('Each');
  });

  it('says a team’s AI and storage are each member’s', () => {
    const team = proHighlights('team');
    expect(team.find((h) => h.key === 'ai')!.detail).toContain('a member');
    expect(team.find((h) => h.key === 'storage')!.title).toMatch(/ Each$/);
  });

  it('says unlimited history as such, and a number of days otherwise', () => {
    expect(historyTitle(null)).toBe('Unlimited Version History');
    expect(historyTitle(90)).toBe('90 Days of History');
  });
});
