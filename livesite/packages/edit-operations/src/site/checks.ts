// What the editor flags on a site after a change (docs/specs/024-agents/site-for-agents.md "change_site" answer):
// each page whose route breaks a rule, and each colour pair of the theme that fails the contrast check.
import { ROUTE_PROBLEM_TEXT, checkPalette, checkRoutes, type Site } from '@livesite/design/site';

const ratio = (r: number) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`;

export function siteChecks(site: Site): string[] {
  const out: string[] = [];
  for (const [id, problem] of checkRoutes(site.pages)) {
    const page = site.pages.find((p) => p.id === id);
    out.push(`route ${page?.route ?? id}: ${ROUTE_PROBLEM_TEXT[problem]}`);
  }
  for (const r of checkPalette(site.theme.palette))
    if (!r.pass)
      out.push(
        `contrast: ${r.label} is ${ratio(r.ratio)}, under ${r.min}:1 (theme fixContrast fixes it)`,
      );
  return out;
}
