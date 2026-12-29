// What a new cloud design is made of (docs/specs/007-editor/new-design-route.md): the template's tabs, the
// first named after its template unless the template names it; or, for no template, one blank tab in the theme's
// backdrop. Shared by /new and the
// workspace frame's New design (docs/specs/013-workspace/blueprints/workbench-embeds.md, WB58), so a design
// made in either is the same design.
import type { Tab } from '@livesites/design';
import type { TemplateKind } from '@livesites/templates';
import { buildTemplatedTabs } from '@/lib/template-builders';
import { templateTabName } from '@/lib/template-tab-name';
import { makeStartSite } from '@/components/site/start/start-site';
import { siteStartName, siteTemplate } from '@livesites/templates/site';

// The theme every new design starts in.
export const NEW_DESIGN_THEME_ID = 'brand';

type NewDesignContent = {
  // The template's tabs, or null for no template.
  tabs: Tab[] | null;
  // The tab that opens: the template's first, or the blank one.
  tab: Tab;
};

// Every new design's first tab is decided (its fork start never shows: livesites's start is Start a Site, which offers
// itself on any tab with no site). `blankSite` (Start Blank: `?blank=1`, `?start=blank`) puts the Blank Site on the
// first tab, the same site Start a Site's Blank Site makes, so whoever asked for a blank opens on an empty site and is
// shown no templates (new-design-route.md "Start Blank"). `siteTemplateId` (`?template=<site id>`) puts that site
// template's site there, built as Start a Site's From a Template builds it, so it opens on the site itself. Either
// tab is named after its site, never "Tab 1".
export async function newDesignContent(input: {
  templateKind: TemplateKind | null;
  themeId: string;
  tabId: string;
  blankSite?: { name: string };
  siteTemplateId?: string;
}): Promise<NewDesignContent> {
  // A site decided here (a blank or a site template, a fork kind mapped to one included) takes the tab alone: the kind's
  // wireframe tabs are never built beside it.
  const decided = !!(input.blankSite || input.siteTemplateId);
  const made = newDesignTabs(decided ? { ...input, templateKind: null } : input);
  const site = input.blankSite
    ? makeStartSite('blank', null, input.blankSite.name)
    : input.siteTemplateId
      ? makeStartSite('template', input.siteTemplateId, null)
      : null;
  if (!site) return made;
  // Named after its site, as the kits' template door (apps/api internal-template.ts) names its tab: the template's
  // site's name, or the Blank Site's, the design's name.
  const template = input.siteTemplateId ? siteTemplate(input.siteTemplateId) : undefined;
  const name = siteStartName(
    template ? { template } : { blank: true },
    input.blankSite?.name ?? site.settings.name,
  );
  const tab: Tab = { ...made.tab, name, site };
  return { tabs: [tab], tab };
}

function newDesignTabs(input: {
  templateKind: TemplateKind | null;
  themeId: string;
  tabId: string;
}): NewDesignContent {
  const { templateKind, themeId, tabId } = input;
  // A template makes its tabs; the first opens.
  const built = templateKind ? buildTemplatedTabs(templateKind, themeId, tabId, 'Tab 1') : null;
  // The first tab is named after its template unless the template names it (template-tab-name.ts).
  const tabs =
    built && templateKind && built[0]!.name === 'Tab 1'
      ? [{ ...built[0]!, name: templateTabName(templateKind) ?? 'Tab 1' }, ...built.slice(1)]
      : built;
  // No template: the blank's one tab, its wireframe page still to be chosen (livesites has only wireframe pages, so a
  // tab is never a page-less board), which Start a Site's Cancel leaves.
  const tab: Tab = tabs ? tabs[0]! : buildTemplatedTabs('blank', themeId, tabId, 'Tab 1')[0]!;
  return { tabs, tab };
}
