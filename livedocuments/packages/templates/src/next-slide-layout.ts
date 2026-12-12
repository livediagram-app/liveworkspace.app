// The layout a new slide takes (docs/specs/007-editor/pages-mode.md "A new slide's layout", Work Tracker 1653): after
// an Intro slide (a cover, a section opener) or an Agenda one (Work Tracker 1729), the title-and-content layout; after a content slide, that slide's own
// layout again; after a slide whose layout is not known (a blank one, one from before the rule, a template's, one
// whose layout has since left the catalogue), title and content. Pure.
// Loaded with the layout builders (page-layout-build.ts), never with the editor's first load.
import type { PageLayoutId } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';
import { INTRO_SLIDE_LAYOUTS } from './slide-layouts-intro';

/** The title-and-content layout: a claim and four points behind it (Key Points, Work Tracker 1730). */
export const TITLE_AND_CONTENT_LAYOUT: PageLayoutId = 'slide-key-points';

/** The slide layouts that open a talk or a part of it (the Intro category) or say what is coming in it (the Agenda
 *  category, a deck's one agenda or contents slide): a slide after one of these starts on title and content. */
export const TITLE_SLIDE_LAYOUTS: ReadonlySet<string> = new Set<PageLayoutId>(
  [...INTRO_SLIDE_LAYOUTS, ...AGENDA_SLIDE_LAYOUTS].map((l) => l.id),
);

const SLIDE_LAYOUT_IDS: ReadonlySet<string> = new Set(SLIDE_LAYOUTS.map((l) => l.id));

/** The layout a slide made after a slide wearing `previous` (its `Page.layout`, absent when not known) takes. */
export function nextSlideLayout(previous: string | undefined): PageLayoutId {
  if (!previous || TITLE_SLIDE_LAYOUTS.has(previous) || !SLIDE_LAYOUT_IDS.has(previous)) {
    return TITLE_AND_CONTENT_LAYOUT;
  }
  return previous as PageLayoutId;
}
