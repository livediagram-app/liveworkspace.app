// Where the pages sit (docs/specs/007-editor/pages-mode.md "The pages"): the row anchor, the row they are laid out in,
// and which page a point is on.
import type { RowAt } from '@liveworkspace/model-core/page-fit';
import { PAGE_GAP } from './page-sizes';
import type { LaidOut, Page, PageRect } from './page';

/** The row anchor the pages carry: the first page's centre (the canvas origin when none does). */
export function rowAnchorOf(pages: readonly Pick<Page, 'rowAt'>[]): RowAt {
  return pages.find((p) => p.rowAt)?.rowAt ?? { x: 0, y: 0 };
}

/** Where each page sits, by the sides the product gives it: the first centred on the row anchor, each further one a
 *  gap to the right, every page centred on the row's horizontal axis. */
export function layOutPagesBy<P extends Page>(
  dimensions: (page: P) => { width: number; height: number },
): (pages: readonly P[]) => LaidOut<P>[] {
  return (pages) => {
    const at = rowAnchorOf(pages);
    let x = 0;
    return pages.map((page, index) => {
      const { width, height } = dimensions(page);
      if (index === 0) x = at.x - width / 2;
      const rect = { x, y: at.y - height / 2, width, height };
      x += width + PAGE_GAP;
      return { ...page, index, rect };
    });
  };
}

function contains(r: PageRect, p: { x: number; y: number }): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

/** The page a canvas point lies on (edges included), if any. */
export function pageAt<P extends { rect: PageRect }>(
  pages: readonly P[],
  point: { x: number; y: number },
): P | undefined {
  return pages.find((p) => contains(p.rect, point));
}

/** The page of a laid-out row (as layOutPagesBy answers it: left to right, never
 *  overlapping) a point lies on, found by halving: the walk over a tab's elements asks once each. */
export function rowPageAt<P extends { rect: PageRect }>(
  row: readonly P[],
  point: { x: number; y: number },
): P | undefined {
  let lo = 0;
  let hi = row.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (row[mid]!.rect.x <= point.x) lo = mid;
    else hi = mid - 1;
  }
  const page = row[lo];
  return page && contains(page.rect, point) ? page : undefined;
}
