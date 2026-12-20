// What a new cloud design is made of (docs/specs/007-editor/new-design-route.md): the template's tabs, the
// first named after its template unless the template names it; or, for no template, one blank tab in the theme's
// backdrop. Shared by /new and the
// workspace frame's New design (docs/specs/013-workspace/blueprints/workbench-embeds.md, WB58), so a design
// made in either is the same design.
import type { Tab } from '@livesite/design';
import type { TemplateKind } from '@livesite/templates';
import { buildTemplatedTabs } from '@/lib/template-builders';
import { templateTabName } from '@/lib/template-tab-name';
import { makeStartSite } from '@/components/site/start/start-site';

// The theme every new design starts in.
export const NEW_DESIGN_THEME_ID = 'brand';

type NewDesignContent = {
  // The template's tabs, or null for no template.
  tabs: Tab[] | null;
  // The tab that opens: the template's first, or the blank one.
  tab: Tab;
};

// `templateChosen` marks the blank tab as decided (Skip, Start Blank): its start stays closed. A blank the editor
// should open on its start, with the templates, leaves it out. `blankSite` (Start Blank: `?blank=1`, `?start=blank`)
// puts the Blank Site on the first tab, the same site Start a Site's Blank Site makes, so whoever asked for a blank
// opens on an empty site and is shown no templates (new-design-route.md "Start Blank").
export async function newDesignContent(input: {
  templateKind: TemplateKind | null;
  themeId: string;
  tabId: string;
  templateChosen?: boolean;
  blankSite?: { name: string };
}): Promise<NewDesignContent> {
  const made = await newDesignTabs(input);
  if (!input.blankSite) return made;
  const site = makeStartSite('blank', null, input.blankSite.name);
  const tab: Tab = { ...made.tab, site };
  return { tabs: made.tabs ? [tab, ...made.tabs.slice(1)] : null, tab };
}

async function newDesignTabs(input: {
  templateKind: TemplateKind | null;
  themeId: string;
  tabId: string;
  templateChosen?: boolean;
}): Promise<NewDesignContent> {
  const { templateKind, themeId, tabId, templateChosen = true } = input;
  // A template makes its tabs; the first opens.
  const built = templateKind ? buildTemplatedTabs(templateKind, themeId, tabId, 'Tab 1') : null;
  // The first tab is named after its template unless the template names it (template-tab-name.ts).
  const tabs =
    built && templateKind && built[0]!.name === 'Tab 1'
      ? [{ ...built[0]!, name: templateTabName(templateKind) ?? 'Tab 1' }, ...built.slice(1)]
      : built;
  // No template: the blank's one tab, its page still to be chosen (livesite has only wireframe pages, so a tab is
  // never a page-less board), marked decided only when a blank was asked for.
  const tab: Tab = tabs ? tabs[0]! : blankTab(themeId, tabId, templateChosen);
  return { tabs, tab };
}

function blankTab(themeId: string, tabId: string, templateChosen: boolean): Tab {
  const { templateChosen: _chosen, ...tab } = buildTemplatedTabs(
    'blank',
    themeId,
    tabId,
    'Tab 1',
  )[0]!;
  return templateChosen ? { ...tab, templateChosen: true } : tab;
}
