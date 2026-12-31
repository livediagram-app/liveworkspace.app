// A section's own look in an agent's content (docs/specs/024-agents/site-for-agents.md "fill_section"): where a Features
// section's details sit. Kept through every layout, as the Design panel's choice is.
import { FEATURE_DETAILS, type FeatureDetails } from '@livesites/design/site';
import type { SectionLook } from '@livesites/templates/site';
import { SiteRefused } from './refused';

/** The look `content` gives, or undefined for none. */
export function lookOf(content: Record<string, unknown>): SectionLook | undefined {
  const { details } = content;
  if (details === undefined || details === null) return undefined;
  if (!FEATURE_DETAILS.includes(details as FeatureDetails))
    throw new SiteRefused(
      'invalid_change',
      `content.details is where a Features section's details sit: ${FEATURE_DETAILS.join(', ')}.`,
    );
  return { details: details as FeatureDetails };
}
