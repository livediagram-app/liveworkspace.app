// A new slide's layout (docs/specs/007-editor/pages-mode.md "A new slide's layout", Work Tracker 1653, 1751): Add Slide
// and Insert Slide never make an empty slide asking for a layout. Each new slide starts on the new-slide rotation's
// Content or Highlights layout used longest ago in the slides before it, never its neighbours' (after a title, section
// or agenda slide, a Content one), freshly built (its own placeholder words, never another slide's content). The
// layout is placed through the one path a press in the gallery takes (layoutPlacedTab: the tab's theme, the page's
// half) and remembered on the slide, in the same edit that adds it. The builders and the rule load together, on the
// first slide added, as a hover's do.
import type { Page, Tab } from '@livedocuments/document';
import type { PageLayoutId } from '@livedocuments/templates';
import { layoutBuilder, layoutPlacedTab, withLayoutMarked } from './page-layout-place';

type LayoutBuild = Parameters<typeof layoutPlacedTab>[3];

/** What a new slide is laid out with: the layout the rule picked, and the builder that builds it. */
export type NewSlideLayout = { layout: PageLayoutId; build: LayoutBuild };

/** The deck around a new slide landing at `at` in `pages` (in front of `pages[at]`): the layouts of the slides before
 *  it, in order, and of the slide after it. Pure. */
export type SlidesAround = { before: (string | undefined)[]; after: string | undefined };

export function slidesAround(pages: readonly Page[], at: number): SlidesAround {
  return { before: pages.slice(0, Math.max(0, at)).map((p) => p.layout), after: pages[at]?.layout };
}

/** The layout for a slide made in the deck `around` it, once the builders are in. */
export async function newSlideLayoutFor(around: SlidesAround): Promise<NewSlideLayout> {
  const [build, rule] = await Promise.all([
    layoutBuilder(),
    import('@livedocuments/templates/page-layout-build'),
  ]);
  return { layout: rule.nextSlideLayout(around.before, around.after), build };
}

/** The tab with the new slide `pageId` laid out and remembering its layout; as it was when the slide is gone. Pure. */
export function withNewSlideLayout(tab: Tab, pageId: string, made: NewSlideLayout): Tab {
  const placed = layoutPlacedTab(tab, pageId, made.layout, made.build);
  return placed ? withLayoutMarked(placed, pageId, made.layout) : tab;
}
