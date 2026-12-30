import { AI_CREDIT_COSTS, TIER_LIMITS, proEnabled } from '@liveworkspace/subscription';

// How a marketing site says what built-in AI is limited by (Work Tracker 1954). Production meters built-in AI in
// monthly AI credits (packages/subscription tiers.ts), so every public statement of the limit says credits, with the
// numbers read from the tiers and never typed again. The daily caps that came before Pro are abuse ceilings
// (built-in-ceilings.ts) that no one with credits left meets, so marketing copy does not quote them.

/** The tiers' numbers, for a sentence that names them. */
export const AI_CREDITS_FREE = TIER_LIMITS.free.aiCreditsPerMonth;
export const AI_CREDITS_PRO = TIER_LIMITS.pro.aiCreditsPerMonth;

/** One credit is a question; Describe to Set Up is the dearer step (liveknowledge). */
export const AI_CREDIT_SETUP_COST = AI_CREDIT_COSTS.knowledgeSetup;

/** "monthly AI credits (50 on Free, 300 a member on Pro)": the allowance, to drop into a sentence. */
export const AI_CREDITS_ALLOWANCE = `monthly AI credits (${AI_CREDITS_FREE} on Free, ${AI_CREDITS_PRO} a member on Pro)`;

/** "Built-in AI is included, within monthly AI credits (50 on Free, 300 a member on Pro)." */
export const BUILT_IN_AI_ALLOWANCE_SENTENCE = `Built-in AI is included, within ${AI_CREDITS_ALLOWANCE}.`;

// What reads as a daily limit on built-in AI: "daily limits", "daily allowance", "30 questions a person a day",
// "100 AI steps a day". A word of the day on its own ("wait a day first") is not one.
const DAILY_AI_LIMIT_WORDING: RegExp[] = [
  /\bdaily (?:limits?|allowance|caps?|quota|ceilings?)\b/i,
  /\b(?:questions?|steps?|drafts?|suggestions?|checks?|requests?)\b[^.]{0,40}\b(?:a|per|each) day\b/i,
];

/** Every string inside a value of copy (an array, an object, a JSX element's props), in order. */
export function copyStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(copyStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(copyStrings);
  return [];
}

/** The sentences of `copy` that describe a daily limit on built-in AI, for a guard to fail on. */
export function dailyAiLimitWording(copy: unknown): string[] {
  return copyStrings(copy).filter((text) => DAILY_AI_LIMIT_WORDING.some((re) => re.test(text)));
}

/** Whether marketing copy must say credits: Pro is on in production, so unless a build sets the flag off (the
 *  `NEXT_PUBLIC_PRO_ENABLED` value, as `proEnabled` reads it) the guard runs. */
export const copyMustSayCredits = (flag: string | undefined | null): boolean =>
  flag === undefined || flag === null || flag.trim() === '' ? true : proEnabled(flag);
