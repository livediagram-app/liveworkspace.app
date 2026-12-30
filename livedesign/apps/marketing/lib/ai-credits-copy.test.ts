import { describe, expect, it } from 'vitest';
import {
  AI_CREDITS_ALLOWANCE,
  copyMustSayCredits,
  dailyAiLimitWording,
} from '@liveworkspace/marketing-site/lib/ai-credits-words';
import { COMPARISONS } from './alternatives';
import { FAQ_CATEGORIES } from './faq-content';
import { LANDING_SECTIONS } from './landing-content';

// Built-in AI is metered in monthly AI credits (Work Tracker 1954; liveworkspace 019-subscription "Credits first,
// ceilings behind"), so marketing copy never states a daily limit on it while Pro is on. The numbers come from the
// tiers through AI_CREDITS_ALLOWANCE.
describe.runIf(copyMustSayCredits(process.env.NEXT_PUBLIC_PRO_ENABLED))('AI limit copy', () => {
  it('never states a daily limit on built-in AI', () => {
    const found = dailyAiLimitWording([FAQ_CATEGORIES, LANDING_SECTIONS, COMPARISONS]);
    expect(found).toEqual([]);
  });

  it('names the monthly allowance with the tiers numbers', () => {
    expect(AI_CREDITS_ALLOWANCE).toMatch(
      /^monthly AI credits \(\d+ on Free, \d+ a member on Pro\)$/,
    );
  });
});
