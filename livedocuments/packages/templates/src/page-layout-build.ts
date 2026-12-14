// A page layout built for one page (docs/specs/007-editor/pages-mode.md "Layouts"): laid out
// in the page's content box: the page less its margins. Shared by placing a layout, its picker
// tile and its hover preview, so all three show the same arrangement.
import {
  pageContentBox,
  pageMargin,
  settleChips,
  type Element,
  type LaidOutPage,
  type TextFace,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { softenLayoutBoxes } from './layout-soft-boxes';
import { carryPageContent } from './page-layout-carry';
import type { PageLayoutId } from './page-layouts';
import type { LayoutWords } from './page-layout-kit';

type LayoutPage = Pick<LaidOutPage, 'rect' | 'orientation' | 'size'>;

export function buildPageLayout(
  layout: PageLayoutId,
  page: LayoutPage,
  // The canvas's measure, where the editor places it (pages-mode.md "Stacks measured as the canvas sets them").
  face?: TextFace,
  // The words a change will write into it, for a layout that shapes itself by them (Month Calendar's month).
  words?: LayoutWords,
): Element[] {
  // Settled as a template is (build-template.ts): a layout's steps are sized after they're made.
  // A slide's picture or panel may run to the page's own edge (a full bleed): the margin is how far.
  const built = pageLayoutById(layout).build({
    ...pageContentBox(page),
    bleed: pageMargin(page),
    ...(face ? { face } : {}),
    ...(words ? { words } : {}),
  });
  // Its boxes soft panels in the theme's Soft look (layout-soft-boxes.ts).
  const soft = softenLayoutBoxes(built, Math.min(page.rect.width, page.rect.height));
  return settleChips([], soft, { attachLoose: false });
}

/** The layout built for the page with the page's own content carried into it (`previous`, the
 *  elements on the page now): what placing it lands, and what its hover preview shows. */
export function buildPageLayoutOver(
  layout: PageLayoutId,
  page: LayoutPage,
  previous: readonly Element[],
  face?: TextFace,
): Element[] {
  const placed = buildPageLayout(layout, page, face);
  // Words that find no place are kept at the foot of the page's content box (page-layout-carry.ts).
  return previous.length ? carryPageContent(previous, placed, pageContentBox(page)) : placed;
}

// Add Slide reads which layout a new slide takes with the builders, in the same lazy chunk.
export { nextSlideLayout } from './next-slide-layout';
