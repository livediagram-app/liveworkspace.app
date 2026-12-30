// Where the pages sit (docs/specs/007-editor/pages-mode.md "The pages"), over the shared row: each page's margin and
// the box the view fits. Re-exported from ./page.
import * as model from '@liveworkspace/design-model/page-layout';
import { A4_LONG_SIDE } from '@liveworkspace/design-model/page-sizes';
import { LOGO_SAFE_FRACTION, pageDimensions } from './page-sizes';
import type { LaidOutPage, Page, PageRect } from './page';

export { rowAnchorOf } from '@liveworkspace/design-model/page-layout';

// The shared two, over a design's pages.
type FindPage = (
  pages: readonly LaidOutPage[],
  point: { x: number; y: number },
) => LaidOutPage | undefined;
export const pageAt: FindPage = model.pageAt;
export const rowPageAt: FindPage = model.rowPageAt;

export const layOutPages = model.layOutPagesBy<Page>(pageDimensions);

/** The page's own margin, in canvas px: what layouts keep clear and snapping offers. */
export function pageMargin(page: Pick<Page, 'orientation' | 'size' | 'fit'>): number {
  const { width, height } = pageDimensions(page);
  if (page.size === 'photo' || page.size === 'model') return 0;
  const fraction = page.size === 'logo' ? LOGO_SAFE_FRACTION : PAGE_MARGIN_FRACTION;
  return Math.round(Math.min(width, height) * fraction);
}

// A page's margin as a share of its short side (docs/specs/007-editor/pages-mode.md).
const PAGE_MARGIN_FRACTION = 0.07;

/** The box the view fits to frame a page (the first by default): the page itself, so it fills the
 *  screen whatever its shape (a landscape page on a wide screen too). With no page, a square of
 *  an A4 long side at the origin. */
export function pageFitBox(page?: Pick<LaidOutPage, 'rect'>): PageRect {
  if (!page) {
    return {
      x: -A4_LONG_SIDE / 2,
      y: -A4_LONG_SIDE / 2,
      width: A4_LONG_SIDE,
      height: A4_LONG_SIDE,
    };
  }
  return page.rect;
}
