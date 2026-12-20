// Start a Site's choices as data (docs/specs/004-interface-design/site-editor.md, docs/specs/030-site/section-library.md
// "Site templates"): what each way in makes, and the name a site takes when its start gives none.
import type { Site } from '@livesite/design/site';
import {
  SITE_TEMPLATES,
  blankSite,
  buildSiteFromTemplate,
  type SiteTemplate,
} from '@livesite/templates/site';

/** The ways in this build offers. */
export type StartWay = 'template' | 'describe' | 'wireframe' | 'blank';

/** The telemetry type each way's Make the Site sends (`track('Template', 'Used', ...)`). */
export const START_TELEMETRY: Readonly<Record<StartWay, string>> = {
  template: 'SiteTemplate',
  describe: 'SiteDescribed',
  wireframe: 'SiteWireframe',
  blank: 'SiteBlank',
};

const UNTITLED = /^untitled( site| design)?$/i;

/** The site's name from the item's name: the item's own, unless it is still the untitled default. */
export function siteNameFrom(designName: string | null | undefined): string {
  const name = designName?.trim() ?? '';
  return name && !UNTITLED.test(name) ? name : 'Untitled Site';
}

/** The site a choice makes, built afresh (every id new). A template that is not there makes a blank site. */
export function makeStartSite(
  way: StartWay,
  templateId: string | null,
  designName: string | null | undefined,
): Site {
  const template = way === 'template' ? SITE_TEMPLATES.find((t) => t.id === templateId) : undefined;
  if (template) return buildSiteFromTemplate(template);
  return blankSite(siteNameFrom(designName));
}

/** How many pages a template makes, in words. */
export const pageCount = (t: Pick<SiteTemplate, 'pages'>): string =>
  `${t.pages.length} ${t.pages.length === 1 ? 'page' : 'pages'}`;
