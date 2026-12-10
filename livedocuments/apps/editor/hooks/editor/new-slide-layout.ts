// A new slide's layout (docs/specs/007-editor/pages-mode.md "A new slide's layout", Work Tracker 1653): Add Slide and
// Insert Slide never make an empty slide asking for a layout. After a title or section slide the new one is title and
// content; after a content slide it repeats that slide's layout, freshly built (its own placeholder words, never the
// slide's content); after a slide whose layout is not known, title and content. The layout is placed through the one
// path a press in the gallery takes (layoutPlacedTab: the tab's theme, the page's half) and remembered on the slide,
// in the same edit that adds it. The builders and the rule load together, on the first slide added, as a hover's do.
import type { Tab } from '@livedocuments/document';
import type { PageLayoutId } from '@livedocuments/templates';
import { layoutBuilder, layoutPlacedTab, withLayoutMarked } from './page-layout-place';

type LayoutBuild = Parameters<typeof layoutPlacedTab>[3];

/** What a new slide is laid out with: the layout the rule picked, and the builder that builds it. */
export type NewSlideLayout = { layout: PageLayoutId; build: LayoutBuild };

/** The layout for a slide made beside a slide wearing `previous` (its `Page.layout`), once the builders are in. */
export async function newSlideLayoutFor(previous: string | undefined): Promise<NewSlideLayout> {
  const [build, rule] = await Promise.all([
    layoutBuilder(),
    import('@livedocuments/templates/page-layout-build'),
  ]);
  return { layout: rule.nextSlideLayout(previous), build };
}

/** The tab with the new slide `pageId` laid out and remembering its layout; as it was when the slide is gone. Pure. */
export function withNewSlideLayout(tab: Tab, pageId: string, made: NewSlideLayout): Tab {
  const placed = layoutPlacedTab(tab, pageId, made.layout, made.build);
  return placed ? withLayoutMarked(placed, pageId, made.layout) : tab;
}
