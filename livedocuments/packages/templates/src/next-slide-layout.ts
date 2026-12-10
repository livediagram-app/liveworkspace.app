// The layout a new slide takes (docs/specs/007-editor/pages-mode.md "A new slide's layout", Work Tracker 1653): after
// a title or section slide, the title-and-content layout; after a content slide, that slide's own layout again; after
// a slide whose layout is not known (a blank one, one from before the rule, a template's), title and content. Pure.
// Loaded with the layout builders (page-layout-build.ts), never with the editor's first load.
import type { PageLayoutId } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

/** The title-and-content layout: a title over five bullet points (Title and Bullets). */
export const TITLE_AND_CONTENT_LAYOUT: PageLayoutId = 'slide-bullets';

/** The slide layouts that open a talk or a part of it: a slide after one of these starts on title and content. */
export const TITLE_SLIDE_LAYOUTS: ReadonlySet<string> = new Set<PageLayoutId>([
  'slide-title',
  'slide-section',
  'slide-keynote',
  'slide-title-image',
]);

const SLIDE_LAYOUT_IDS: ReadonlySet<string> = new Set(SLIDE_LAYOUTS.map((l) => l.id));

/** The layout a slide made after a slide wearing `previous` (its `Page.layout`, absent when not known) takes. */
export function nextSlideLayout(previous: string | undefined): PageLayoutId {
  if (!previous || TITLE_SLIDE_LAYOUTS.has(previous) || !SLIDE_LAYOUT_IDS.has(previous)) {
    return TITLE_AND_CONTENT_LAYOUT;
  }
  return previous as PageLayoutId;
}
