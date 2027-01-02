// Where each page of a PDF stands (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF"). Pure: every
// place in CSS pixels from the top left of the pages' sheet.

export type PageSize = { width: number; height: number };
export type PageBox = { n: number; left: number; top: number; width: number; height: number };
export type PageRow = { pages: PageBox[]; top: number; height: number };
export type PageLayout = { rows: PageRow[]; width: number; height: number; scale: number };

export const ROW_GAP = 16;
export const TWO_GAP = 24;

/** How much room is left each side of the page, and the largest a page opens at. */
export const FIT = {
  phone: { margin: 8, top: 8, max: Infinity },
  tablet: { margin: 68, top: 24, max: 1.25 },
  desktop: { margin: 76, top: 24, max: 1.25 },
  wide: { margin: 88, top: 24, max: 1.41 },
} as const;
export type FitRule = (typeof FIT)[keyof typeof FIT];

export const PDF_ZOOM_STOPS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5,
];
export const PDF_ZOOM_MIN = PDF_ZOOM_STOPS[0]!;
export const PDF_ZOOM_MAX = PDF_ZOOM_STOPS[PDF_ZOOM_STOPS.length - 1]!;

export const clampScale = (scale: number): number =>
  Number.isFinite(scale) ? Math.min(PDF_ZOOM_MAX, Math.max(PDF_ZOOM_MIN, scale)) : 1;

/** The next stop up or down from `scale`. */
export function nextStop(scale: number, dir: 1 | -1): number {
  const near = 0.005;
  if (dir > 0) return PDF_ZOOM_STOPS.find((stop) => stop > scale + near) ?? PDF_ZOOM_MAX;
  return PDF_ZOOM_STOPS.findLast((stop) => stop < scale - near) ?? PDF_ZOOM_MIN;
}

/** The scale a page opens at: as wide as the stage allows, no larger than reads well. */
export function fitScale(page: PageSize, stageWidth: number, two: boolean, rule: FitRule): number {
  const room = stageWidth - rule.margin * 2;
  const each = two ? (room - TWO_GAP) / 2 : room;
  return clampScale(Math.min(rule.max, Math.max(1, each) / page.width));
}

export function layoutPages({
  count,
  sizeOf,
  scale,
  two,
  stageWidth,
  top,
}: {
  count: number;
  sizeOf: (n: number) => PageSize;
  scale: number;
  two: boolean;
  stageWidth: number;
  top: number;
}): PageLayout {
  const rows: PageRow[] = [];
  const across = two ? 2 : 1;
  let y = top;
  let widest = 0;
  for (let n = 1; n <= count; n += across) {
    const pages: PageBox[] = [];
    let width = 0;
    let height = 0;
    for (let k = n; k < n + across && k <= count; k++) {
      const size = sizeOf(k);
      const box = {
        n: k,
        left: width,
        top: y,
        width: size.width * scale,
        height: size.height * scale,
      };
      pages.push(box);
      width += box.width + TWO_GAP;
      height = Math.max(height, box.height);
    }
    width -= TWO_GAP;
    widest = Math.max(widest, width);
    rows.push({ pages, top: y, height });
    y += height + ROW_GAP;
  }
  const sheet = Math.max(stageWidth, widest + 32);
  for (const row of rows) {
    const last = row.pages[row.pages.length - 1]!;
    // A last page alone keeps its place at the left of the pair.
    const alone = two && row.pages.length === 1;
    const rowWidth = alone ? last.width * 2 + TWO_GAP : last.left + last.width;
    const left = Math.max(0, (sheet - rowWidth) / 2);
    for (const box of row.pages) box.left += left;
  }
  return { rows, width: sheet, height: y - ROW_GAP + top, scale };
}

/** The row at `y`, or the nearest: the last one that starts at or above it. */
export function rowAt(rows: readonly PageRow[], y: number): number {
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (rows[mid]!.top <= y) low = mid;
    else high = mid - 1;
  }
  return Math.max(0, low);
}

export const rowOfPage = (n: number, two: boolean): number => (two ? (n - 1) >> 1 : n - 1);

export type Scrolled = { top: number; left: number; width: number; height: number };

/** The row being read: the one a quarter down the screen, or the last once scrolled to the end. */
export function currentRow({ rows, height }: PageLayout, at: Scrolled): number {
  if (at.top > 0 && at.top + at.height >= height - 2) return rows.length - 1;
  return rowAt(rows, at.top + at.height * 0.25);
}

/** The rows worth drawing: on screen, or within a screen of it. */
export function nearRows({ rows }: PageLayout, at: Scrolled): [number, number] {
  return [rowAt(rows, at.top - at.height), rowAt(rows, at.top + at.height * 2)];
}

/** Where to scroll so what was at `focus` (from the stage's corner) is there still, now that `before` is `after`. */
export function keepPlace(
  before: PageLayout,
  after: PageLayout,
  at: Scrolled,
  focus: { x: number; y: number },
): { top: number; left: number } {
  const y = at.top + focus.y;
  const was = before.rows[rowAt(before.rows, y)];
  const page = was?.pages[0]?.n;
  const now = after.rows.find((row) => row.pages.some((box) => box.n === page));
  if (!was || !now) return { top: at.top, left: at.left };
  const into = y - was.top;
  // Past a page's foot, in the gap, a place is so many pixels on, not a share of the page.
  const grown = now.height / (was.height || 1);
  const down = into <= was.height ? into * grown : now.height + into - was.height;
  const across = ((at.left + focus.x - before.width / 2) * after.scale) / before.scale;
  return {
    top: Math.max(0, now.top + down - focus.y),
    left: Math.max(0, after.width / 2 + across - focus.x),
  };
}
