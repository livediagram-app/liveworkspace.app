import { describe, expect, it } from 'vitest';
import { TIER_LIMITS } from '@liveworkspace/subscription';
import {
  AI_CREDITS_ALLOWANCE,
  BUILT_IN_AI_ALLOWANCE_SENTENCE,
  copyMustSayCredits,
  copyStrings,
  dailyAiLimitWording,
} from './ai-credits-words';

describe('ai credits words', () => {
  it('reads its numbers from the tiers', () => {
    expect(AI_CREDITS_ALLOWANCE).toBe(
      `monthly AI credits (${TIER_LIMITS.free.aiCreditsPerMonth} on Free, ${TIER_LIMITS.pro.aiCreditsPerMonth} a member on Pro)`,
    );
    expect(BUILT_IN_AI_ALLOWANCE_SENTENCE).toContain(AI_CREDITS_ALLOWANCE);
  });

  it('collects strings through arrays, objects and nested props', () => {
    expect(copyStrings(['a', { b: 'c', d: [{ props: { children: 'e' } }] }, 3, null])).toEqual([
      'a',
      'c',
      'e',
    ]);
  });

  it('finds daily limit wording and leaves the day alone', () => {
    const found = dailyAiLimitWording([
      'Included with daily limits.',
      'Built-in AI has a daily allowance.',
      '30 questions a person a day',
      'Each plan has 100 AI steps a day.',
      'Or wait a day first.',
      'Monthly AI credits (50 on Free, 300 a member on Pro).',
    ]);
    expect(found).toHaveLength(4);
    expect(found).not.toContain('Or wait a day first.');
  });

  it('guards unless the build turns Pro off', () => {
    expect(copyMustSayCredits(undefined)).toBe(true);
    expect(copyMustSayCredits('')).toBe(true);
    expect(copyMustSayCredits('true')).toBe(true);
    expect(copyMustSayCredits('false')).toBe(false);
  });
});
