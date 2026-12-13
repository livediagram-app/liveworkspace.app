// The feature table both catalogues set (docs/specs/007-editor/pages-mode.md "Slide layouts", Detail, and "Detail
// infographics"; Work Tracker 1737, 1748): one real table element an author edits cell by cell, never a grid of loose
// shapes. A part, like the hairline or the chart highlight (layout-chart-kit.ts), not a layout: the Feature Matrix
// slide and the Feature Matrix infographic each build their own page round it.
import { createTable, type TableElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { labelPx } from './slide-layout-kit';

/** The least row height, in px, that keeps the large padding and still draws a tick or a cross at a readable size. */
const ROOMY_ROW_PX = 66;

/** One table of ticks and crosses filling a box: a quiet header row, features down the left (`firstCol` of the width),
 *  read as rows, the featured column in a soft wash with its words in bold, the last row (the price) in bold. Cell
 *  words `units` tall, the header's `headUnits`. */
export function featureTable(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: readonly (readonly string[])[],
  featured: number,
  { units = 3.5, headUnits = 2.7, firstCol = 0.4 } = {},
): TableElement {
  const cols = rows[0]?.length ?? 1;
  const last = rows.length - 1;
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x + x),
    y: Math.round(k.box.y + y),
    width: Math.round(w),
    height: Math.round(h),
    cells: rows.map((r) => [...r]),
    colWidths: [Math.round(w * firstCol), ...Array.from({ length: cols - 1 }, () => null)],
    headerRow: true,
    headerColumn: false,
    headerFill: 'transparent',
    tableRules: 'rows',
    // Short rows (a square's) pad less, so a tick or a cross keeps the room to draw (its mark is the row less its padding).
    padding: h / rows.length >= ROOMY_ROW_PX ? 'lg' : 'md',
    zebra: false,
    textSize: labelPx(k, units),
    cellStyles: rows.map((r, ri) =>
      r.map((_, c) => ({
        alignX: c === 0 ? ('left' as const) : ('center' as const),
        ...(ri === 0 ? { textSize: labelPx(k, headUnits), bold: true } : {}),
        ...(ri > 0 && (c === featured || ri === last) ? { bold: true } : {}),
      })),
    ),
    highlightColumn: featured,
  };
}
