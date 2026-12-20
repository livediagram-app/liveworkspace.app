// Merging two people's site edits (docs/specs/030-site/site-model.md "Where it lives"): the steps a change made to the
// site's pages and sections, by id, sent beside the whole site, and applied over another copy so a page or section a
// peer changed meanwhile stays theirs. The same steps applied by a receiver over its tab and by the api over the
// stored one give both the same site. Settings, the theme and the components are whole values: the sender's stand.
import {
  applyIdListSteps,
  diffIdList,
  parseIdListSteps,
  type IdListStep,
} from '@liveworkspace/model-core/id-list-steps';
import type { Site } from './types';

export type SiteSteps = { pages: IdListStep[]; sections: IdListStep[] };

/** The most steps one change may carry: a template or a paste can touch every section. */
export const MAX_SITE_STEPS = 1_400;

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** The steps from `before` to `after`; null when either has no site (the whole site stands). */
export function siteStepsOf(before: Site | undefined, after: Site | undefined): SiteSteps | null {
  if (!before || !after) return null;
  return {
    pages: diffIdList(before.pages, after.pages, same),
    sections: diffIdList(before.sections, after.sections, same),
  };
}

export const siteStepsEmpty = (s: SiteSteps | null) =>
  !s || (s.pages.length === 0 && s.sections.length === 0);

export function parseSiteSteps(v: unknown): SiteSteps | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const pages = parseIdListSteps(o.pages, MAX_SITE_STEPS, 64);
  const sections = parseIdListSteps(o.sections, MAX_SITE_STEPS, 64);
  if (!pages || !sections) return null;
  return { pages, sections };
}

/** A peer's site (`incoming`, sent with its `steps`) applied over `local`. Without readable steps, or without a local
 *  site, the incoming site stands whole. */
export function mergeSite(
  local: Site | undefined,
  incoming: Site | undefined,
  steps: unknown,
): Site | undefined {
  if (!incoming) return incoming;
  const read = parseSiteSteps(steps);
  if (!local || !read) return incoming;
  const pages = applyIdListSteps(local.pages, read.pages, incoming.pages);
  const pageIds = new Set(pages.map((p) => p.id));
  const sections = applyIdListSteps(local.sections, read.sections, incoming.sections).filter(
    // A section whose page is gone goes with it (the header and footer have no page).
    (s) => s.pageId.startsWith('@') || pageIds.has(s.pageId),
  );
  return {
    ...incoming,
    pages: pages.length ? pages : incoming.pages,
    sections,
  };
}
