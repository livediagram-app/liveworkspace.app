// Start a Site's choices as data (docs/specs/004-interface-design/site-editor.md, docs/specs/030-site/section-library.md
// "Site templates"): what each way in makes, and the name a site takes when its start gives none.
import type { Site } from '@livesite/design/site';
import {
  SITE_TEMPLATES,
  blankSite,
  buildSiteFromTemplate,
  type SiteTemplate,
} from '@livesite/templates/site';
import { isUntitledDesignName } from '@livesite/templates';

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

/** The name the item takes once a start makes its site: the site's own, while the item is still untitled and the site
 *  has a name of its own (a template's, a description's, a wireframe's); else null, so a name someone gave is kept and
 *  the Publish sheet and the Explorer never call a Harbour & Hearth site "Untitled site". */
export function itemNameAfterStart(
  designName: string | null | undefined,
  site: Pick<Site, 'settings'>,
): string | null {
  if (designName && !isUntitledDesignName(designName)) return null;
  const name = site.settings.name.trim();
  return name && !UNTITLED.test(name) ? name : null;
}
