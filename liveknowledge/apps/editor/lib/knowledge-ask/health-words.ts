// The knowledgebase's average health in words (docs/specs/030-knowledgebase/insights.md "Knowledge Health", Work
// Tracker 1694): the average leads Page Health, with its word from the same `healthLabel` each page's own Health
// Score uses, and pages verified is the line under it. Pure.
import type { KnowledgeHealthCounts } from '@liveknowledge/api-schema';
import { HEALTH_LABEL_WORDS, healthLabel, type PageHealthLabel } from '@liveknowledge/knowledge';
import { verifiedCaption, type VerifiedParts } from './tile-visuals';

/** The average and its word; null with no pages (never 0), and from an older api with no average. */
export function averageHealthOf(
  health: KnowledgeHealthCounts,
): { average: number; label: PageHealthLabel } | null {
  if (health.total === 0 || health.average === undefined) return null;
  return { average: health.average, label: healthLabel(health.average) };
}

/** "Average health 71 of 100, Fair." for a screen reader; "No pages yet." with none. */
export function averageHealthSpoken(
  average: { average: number; label: PageHealthLabel } | null,
): string {
  if (!average) return 'No pages yet.';
  return `Average health ${average.average} of 100, ${HEALTH_LABEL_WORDS[average.label]}.`;
}

/** The verified share, a whole percent rounded down so one page unverified never reads as 100%; null with none. */
export const verifiedShareOf = (health: KnowledgeHealthCounts): number | null =>
  health.total === 0 ? null : Math.floor((health.verified / health.total) * 100);

/** Pages verified as the secondary line: "66% of pages verified: 2 verified, 1 never"; null with no pages. */
export function verifiedLine(health: KnowledgeHealthCounts, parts: VerifiedParts): string | null {
  const share = verifiedShareOf(health);
  if (share === null) return null;
  return `${share}% of pages verified: ${verifiedCaption(parts)}`;
}
