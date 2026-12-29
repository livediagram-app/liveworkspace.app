// Start a Site's sites (docs/specs/030-site/section-library.md "Site templates"): what a template or Start Blank
// makes, and the name a site takes when its start gives none. Shared by the editor's Start a Site and agents'
// change_site `start` (docs/specs/024-agents/site-for-agents.md).
import type { Site } from '@livesites/design/site';
import { blankSite, buildSiteFromTemplate } from './site-template';
import { SITE_TEMPLATES } from './sites';

/** The ways in that make a site with no AI. */
export type StartSiteWay = 'template' | 'describe' | 'wireframe' | 'blank';

const UNTITLED = /^untitled( site| design)?$/i;

/** The site's name from the item's name: the item's own, unless it is still the untitled default. */
export function siteNameFrom(designName: string | null | undefined): string {
  const name = designName?.trim() ?? '';
  return name && !UNTITLED.test(name) ? name : 'Untitled Site';
}

/** The site a choice makes, built afresh (every id new). A template that is not there makes a blank site. */
export function makeStartSite(
  way: StartSiteWay,
  templateId: string | null,
  designName: string | null | undefined,
): Site {
  const template = way === 'template' ? SITE_TEMPLATES.find((t) => t.id === templateId) : undefined;
  if (template) return buildSiteFromTemplate(template);
  return blankSite(siteNameFrom(designName));
}
