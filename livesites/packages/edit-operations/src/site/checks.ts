// What the editor flags on a site after a change (docs/specs/024-agents/site-for-agents.md "change_site" answer):
// each page whose route breaks a rule, and the words that are hard to read where the site draws them.
import { kindLabel } from '@livesites/templates/site';
import {
  ROUTE_PROBLEM_TEXT,
  checkRoutes,
  contrastLines,
  siteContrast,
  type Site,
} from '@livesites/design/site';

export function siteChecks(site: Site): string[] {
  const out: string[] = [];
  for (const [id, problem] of checkRoutes(site.pages)) {
    const page = site.pages.find((p) => p.id === id)!;
    out.push(`route ${page.route}: ${ROUTE_PROBLEM_TEXT[problem]}`);
  }
  const contrast = contrastLines(site, siteContrast(site), kindLabel);
  contrast.forEach((line, i) =>
    out.push(`contrast: ${line}${i === 0 ? '; theme fixContrast fixes what it can' : ''}`),
  );
  return out;
}
