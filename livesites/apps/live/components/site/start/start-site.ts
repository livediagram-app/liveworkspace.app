// Start a Site's choices as data (docs/specs/004-interface-design/site-editor.md, docs/specs/030-site/section-library.md
// "Site templates"): what each way in makes, and the name a site takes when its start gives none.
import type { Site } from '@livesites/design/site';
import { type SiteTemplate } from '@livesites/templates/site';
import { isUntitledDesignName } from '@livesites/templates';

/** The ways in this build offers. */
export type StartWay = 'template' | 'describe' | 'wireframe' | 'blank';

/** The telemetry type each way's Make the Site sends (`track('Template', 'Used', ...)`). */
export const START_TELEMETRY: Readonly<Record<StartWay, string>> = {
  template: 'SiteTemplate',
  describe: 'SiteDescribed',
  wireframe: 'SiteWireframe',
  blank: 'SiteBlank',
};

export { makeStartSite, siteNameFrom } from '@livesites/templates/site';

const UNTITLED = /^untitled( site| design)?$/i;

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
