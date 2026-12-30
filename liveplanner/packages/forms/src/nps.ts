// NPS and Agree or Disagree (docs/specs/030-forms/forms.md "Question types", "The Summary"): the two scales every
// survey asks on, and the NPS score worked out from how many gave each. Pure, and apart from the Summary's reading of
// cards and rows, so any set of answers can be scored.

// The NPS scale: 0 to 10, never another. 0 is an answer.
export const NPS_MAX = 10;
export const NPS_SCORES: readonly number[] = Array.from({ length: NPS_MAX + 1 }, (_, n) => n);
export const NPS_LOW_LABEL = 'Not likely';
export const NPS_HIGH_LABEL = 'Very likely';

// Agree or Disagree's five answers, in scale order.
export const AGREE_OPTIONS = [
  'Strongly Disagree',
  'Disagree',
  'Neither Agree nor Disagree',
  'Agree',
  'Strongly Agree',
] as const;

/** A score on the NPS scale, given as a number or as digits; null for anything else (a tick or a list never reads as
 *  one, nor does an empty text as 0). */
export function npsScoreOf(v: unknown): number | null {
  const n =
    typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= NPS_MAX ? n : null;
}

export const NPS_GROUPS = ['promoters', 'passives', 'detractors'] as const;
export type NpsGroup = (typeof NPS_GROUPS)[number];

// Each group's scores, as the Summary and the rule picker say them.
export const NPS_GROUP_NAMES: Readonly<Record<NpsGroup, string>> = {
  promoters: 'Promoters',
  passives: 'Passives',
  detractors: 'Detractors',
};

export const npsGroupOf = (score: number): NpsGroup =>
  score >= 9 ? 'promoters' : score >= 7 ? 'passives' : 'detractors';

export interface NpsResult {
  answered: number;
  // Null when nobody scored: 0 is a real score.
  score: number | null;
  // Each group's people, and its share in tenths of a percent (667 is 66.7%); the three add up to 1000.
  groups: Record<NpsGroup, { count: number; tenths: number }>;
}

/** The NPS score from how many gave each of 0 to 10 (forms.md "How an NPS score is rounded"): shares to a tenth that
 *  add up to 100%, and the score from the shares as shown, so the two always agree. */
export function npsOf(counts: readonly number[]): NpsResult {
  const people: Record<NpsGroup, number> = { promoters: 0, passives: 0, detractors: 0 };
  for (const n of NPS_SCORES) people[npsGroupOf(n)] += counts[n] ?? 0;
  const answered = people.promoters + people.passives + people.detractors;
  const tenths: Record<NpsGroup, number> = { promoters: 0, passives: 0, detractors: 0 };
  if (answered > 0) {
    const lost = (g: NpsGroup) => (people[g] * 1000) % answered;
    for (const g of NPS_GROUPS) tenths[g] = Math.floor((people[g] * 1000) / answered);
    const over = 1000 - tenths.promoters - tenths.passives - tenths.detractors;
    // The tenths left over (two at most) go to the shares that lost most; on a tie to Passives, then to the larger
    // group, so a form with its promoters and detractors swapped scores the exact opposite. As many promoters as
    // detractors always show the same share: one left over goes to Passives, two one each to them.
    const even = people.promoters === people.detractors;
    const order: NpsGroup[] =
      even && over === 2 ? ['promoters', 'detractors'] : ['passives', 'promoters', 'detractors'];
    if (!even)
      order.sort(
        (a, b) =>
          lost(b) - lost(a) ||
          Number(b === 'passives') - Number(a === 'passives') ||
          people[b] - people[a],
      );
    for (const g of order.slice(0, over)) tenths[g] += 1;
  }
  const diff = tenths.promoters - tenths.detractors;
  return {
    answered,
    // Half away from zero, and never -0.
    score: answered ? Math.sign(diff) * Math.round(Math.abs(diff) / 10) || 0 : null,
    groups: {
      promoters: { count: people.promoters, tenths: tenths.promoters },
      passives: { count: people.passives, tenths: tenths.passives },
      detractors: { count: people.detractors, tenths: tenths.detractors },
    },
  };
}

/** A group's share as shown: "66.7%", "50%"; never "0%" for someone nor "100%" short of everyone. */
export function npsShareText(
  { count, tenths }: { count: number; tenths: number },
  answered: number,
) {
  if (count > 0 && tenths === 0) return '<0.1%';
  if (count < answered && tenths === 1000) return '>99.9%';
  return `${tenths / 10}%`;
}
