// The one model the comments view and the overview read (docs/specs/024-agents/blueprints/site-views.md "The view
// model"), built once per render: a tab's refs, its header facts and the elements that can carry a thread.
import {
  computeRefs,
  kindWordOf,
  tabKindOf,
  visibleLayerElements,
  type Element,
  type RefTable,
  type Tab,
} from '@livesites/design';
import { isSectionThreadHost } from '@livesites/design/site';
import { threadCounts, type HeaderFacts } from './header';

// What the caller knows beyond the tab: its revision, and the site's tab ids in order (VW4).
export type ViewContext = { rev?: number; tabIds?: readonly string[] };

export type ViewModel = {
  // The tab's elements on its shown layers: a hidden layer's threads are not listed.
  printed: readonly Element[];
  refs: RefTable;
  tabRefOf: (tabId: string) => string;
  kindOf: (el: Element) => string;
  facts: HeaderFacts;
};

// Tab refs unique among the site's tabs; a tab outside them (no site context) takes the
// ref it would have alone (VW4).
function tabRefsFor(tabId: string, tabIds: readonly string[] | undefined): (id: string) => string {
  const tabRefs = computeRefs(tabIds?.includes(tabId) ? tabIds : [tabId]);
  const known = new Set(tabRefs.ids);
  return (id) => (known.has(id) ? tabRefs.refOf(id) : computeRefs([id]).refOf(id));
}

const factsOf = (
  tab: Tab,
  printed: readonly Element[],
  tabRefOf: (id: string) => string,
  rev: number | undefined,
): HeaderFacts => ({
  tab: { id: tab.id, ref: tabRefOf(tab.id), name: tab.name, kind: tabKindOf(tab) },
  ...(tab.site
    ? { site: { pages: tab.site.pages.length, sections: tab.site.sections.length } }
    : {}),
  elements: tab.elements.filter((el) => !isSectionThreadHost(el)).length,
  threads: threadCounts(printed),
  rev: rev ?? null,
});

// A tab's header facts alone, without its refs: what `overview` keeps of each tab body it reads.
export function headerFactsOf(tab: Tab, context: ViewContext = {}): HeaderFacts {
  const printed = visibleLayerElements(tab.elements, tab.layers);
  return factsOf(tab, printed, tabRefsFor(tab.id, context.tabIds), context.rev);
}

export function buildViewModel(tab: Tab, context: ViewContext = {}): ViewModel {
  const printed = visibleLayerElements(tab.elements, tab.layers);
  const tabRefOf = tabRefsFor(tab.id, context.tabIds);
  return {
    printed,
    refs: computeRefs(tab.elements.map((el) => el.id)),
    tabRefOf,
    // A section's thread lives on a host nobody sees, so it reads as the section it is about.
    kindOf: (el) => (isSectionThreadHost(el) ? 'section' : kindWordOf(el)),
    facts: factsOf(tab, printed, tabRefOf, context.rev),
  };
}
