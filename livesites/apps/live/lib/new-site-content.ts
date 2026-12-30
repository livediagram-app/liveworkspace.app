// What a new cloud site is made of (docs/specs/007-editor/new-site-route.md): one blank tab in the theme's backdrop,
// holding the site asked for, or none. Shared by /new and the workspace frame's New site
// (docs/specs/013-workspace/blueprints/workbench-embeds.md, WB58), so a site made in either is the same site.
import type { Tab } from '@livesites/design';
import { blankTab } from '@/lib/blank-tab';
import { makeStartSite } from '@/components/site/start/start-site';
import { siteStartName, siteTemplate } from '@livesites/templates/site';

// The theme every new site starts in.
export const NEW_SITE_THEME_ID = 'brand';

// Every new site's tab is decided (livesites's start is Start a Site, which offers itself on any tab with no site).
// `blankSite` (Start Blank: `?blank=1`, `?start=blank`) puts the Blank Site on it, the same site Start a Site's Blank
// Site makes, so whoever asked for a blank opens on an empty site and is shown no templates (new-site-route.md "Start
// Blank"). `siteTemplateId` (`?template=<site id>`) puts that site template's site there, built as Start a Site's From
// a Template builds it, so it opens on the site itself. Either tab is named after its site, never "Tab 1".
export async function newSiteContent(input: {
  themeId: string;
  tabId: string;
  blankSite?: { name: string };
  siteTemplateId?: string;
}): Promise<Tab> {
  const tab = blankTab(input.themeId, input.tabId, 'Tab 1');
  const site = input.blankSite
    ? makeStartSite('blank', null, input.blankSite.name)
    : input.siteTemplateId
      ? makeStartSite('template', input.siteTemplateId, null)
      : null;
  if (!site) return tab;
  // Named after its site, as the kits' template door (apps/api internal-template.ts) names its tab: the template's
  // site's name, or the Blank Site's, the site's name.
  const template = input.siteTemplateId ? siteTemplate(input.siteTemplateId) : undefined;
  const name = siteStartName(
    template ? { template } : { blank: true },
    input.blankSite?.name ?? site.settings.name,
  );
  return { ...tab, name, site };
}
