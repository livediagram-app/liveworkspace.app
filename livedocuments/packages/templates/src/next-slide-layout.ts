// The layout a new slide takes (docs/specs/007-editor/pages-mode.md "A new slide's layout", Work Tracker 1653, 1751):
// the new-slide rotation's layout used longest ago in the slides before it, never the slide right after it, so it
// differs from its neighbours and slides added in a row each look different. After an Intro slide (a cover, a section
// opener) or an Agenda one (Work Tracker 1729) only the rotation's Content layouts are picked, so a part starts on plain
// content. Slides of other layouts, blank ones and ones whose layout has left the catalogue are not uses. Pure: the
// same deck always gives the same layout, so nothing flickers on a re-render or undo.
// Loaded with the layout builders (page-layout-build.ts), never with the editor's first load.
import type { PageLayoutId } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';
import { CONTENT_SLIDE_LAYOUTS } from './slide-layouts-explain';
import { INTRO_SLIDE_LAYOUTS } from './slide-layouts-intro';

/** The title-and-content layout: a claim and four points behind it (Key Points, Work Tracker 1730). The rotation's
 *  first, so a new deck's first content slide. */
export const TITLE_AND_CONTENT_LAYOUT: PageLayoutId = 'slide-key-points';

/** The slide layouts that open a talk or a part of it (the Intro category) or say what is coming in it (the Agenda
 *  category, a deck's one agenda or contents slide): a slide after one of these starts on a Content layout. */
export const TITLE_SLIDE_LAYOUTS: ReadonlySet<string> = new Set<PageLayoutId>(
  [...INTRO_SLIDE_LAYOUTS, ...AGENDA_SLIDE_LAYOUTS].map((l) => l.id),
);

const SLIDE_LAYOUT_IDS: ReadonlySet<string> = new Set(SLIDE_LAYOUTS.map((l) => l.id));
const CONTENT_LAYOUT_IDS: ReadonlySet<string> = new Set(CONTENT_SLIDE_LAYOUTS.map((l) => l.id));

/** The new-slide rotation: the general-purpose Content and Highlights layouts, in the order Add Slide offers them.
 *  Layouts that need very particular content (Quote, Big Number, Customer Story, Trusted By, Announcement, and
 *  Walkthrough with its picture) are left out, so a plain new slide never looks odd. */
export const NEW_SLIDE_ROTATION: readonly PageLayoutId[] = [
  TITLE_AND_CONTENT_LAYOUT,
  'slide-three-ideas',
  'slide-key-takeaway',
  'slide-tips',
  'slide-statement-support',
  'slide-questions-answers',
  'slide-key-idea',
  'slide-change',
];

// A layout that has left the catalogue leaves the rotation too.
const ROTATION = NEW_SLIDE_ROTATION.filter((id) => SLIDE_LAYOUT_IDS.has(id));
const CONTENT_ROTATION = ROTATION.filter((id) => CONTENT_LAYOUT_IDS.has(id));

/** The layout a new slide takes, from the deck around the place it lands: `before`, the layouts (`Page.layout`,
 *  absent when not known) of the slides before it in deck order, the one it follows last; `after`, the layout of the
 *  slide right after it, if any. */
export function nextSlideLayout(
  before: readonly (string | undefined)[],
  after?: string,
): PageLayoutId {
  const previous = before.at(-1);
  const pool = previous && TITLE_SLIDE_LAYOUTS.has(previous) ? CONTENT_ROTATION : ROTATION;
  // Where each layout was last used, so the pick is the one used longest ago (never used: -1, first in order).
  const lastUsed = new Map<string, number>();
  before.forEach((id, at) => {
    if (id) lastUsed.set(id, at);
  });
  let pick: PageLayoutId | undefined;
  let pickUsed = Infinity;
  for (const id of pool) {
    const used = lastUsed.get(id) ?? -1;
    if (id !== after && used < pickUsed) {
      pick = id;
      pickUsed = used;
    }
  }
  return pick ?? TITLE_AND_CONTENT_LAYOUT;
}
