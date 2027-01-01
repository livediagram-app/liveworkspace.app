// What the editor flags on a site after a change (docs/specs/024-agents/site-for-agents.md "change_site" answer):
// each page whose route breaks a rule, the words that are hard to read where the site draws them, and the sample text
// left in the sections the call added or changed (./sample-notes.ts).
import { kindLabel } from '@livesites/templates/site';
import {
  ROUTE_PROBLEM_TEXT,
  checkRoutes,
  contrastLines,
  siteContrast,
  type Site,
} from '@livesites/design/site';
import { sampleChecks } from './sample-notes';

/** `before` is the site as the call found it: only what it added or changed is checked for sample text. */
export function siteChecks(site: Site, before?: Site): string[] {
  const out: string[] = [];
  for (const [id, problem] of checkRoutes(site.pages)) {
    const page = site.pages.find((p) => p.id === id)!;
    out.push(`route ${page.route}: ${ROUTE_PROBLEM_TEXT[problem]}`);
  }
  const contrast = contrastLines(site, siteContrast(site), kindLabel);
  contrast.forEach((line, i) =>
    out.push(`contrast: ${line}${i === 0 ? '; theme fixContrast fixes what it can' : ''}`),
  );
  return [...out, ...sampleChecks(site, before)];
}
