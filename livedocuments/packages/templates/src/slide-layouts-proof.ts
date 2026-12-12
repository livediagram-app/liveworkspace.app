// The Pricing Table slide (docs/specs/007-editor/pages-mode.md "Slide layouts", comparison-tables.md "Templates"):
// plans compared in ticks and crosses with the recommended one highlighted. A pure builder on the slide kit, in units
// of the slide's height.
import { createTable, type Element, type TableElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { slideHeading } from './slide-layout-kit';

/** A comparison table filling a box: features down the side, plans across, `recommended` highlighted. */
function comparisonTable(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: readonly (readonly string[])[],
  recommended: number,
): TableElement {
  const cols = rows[0]?.length ?? 1;
  const first = Math.round(w * (cols > 3 ? 0.34 : 0.4));
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x + x),
    y: Math.round(k.box.y + y),
    width: Math.round(w),
    height: Math.round(h),
    cells: rows.map((r) => [...r]),
    colWidths: [first, ...Array.from({ length: cols - 1 }, () => null)],
    headerRow: true,
    headerColumn: false,
    zebra: true,
    textSize: 'lg',
    cellStyles: rows.map((r, ri) =>
      r.map((_, c) => (c === 0 && ri > 0 ? { alignX: 'left' } : null)),
    ),
    highlightColumn: recommended,
  };
}

const PRICING = [
  ['', 'Free', 'Pro', 'Enterprise'],
  ['Price per seat', '£0', '£8', 'Talk to us'],
  ['Unlimited decks', '✓', '✓', '✓'],
  ['Brand themes', '✗', '✓', '✓'],
  ['Presenter view', '✓', '✓', '✓'],
  ['Audit log', '✗', '✗', '✓'],
] as const;

/** Plans compared feature by feature, the recommended plan's column highlighted. */
export function pricingTableSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = slideHeading(
    k,
    'Choose your plan',
    'Every plan includes offline mode and the editor.',
  );
  const top = head.top + u * 2;
  return [...head.els, comparisonTable(k, 0, top, W, H - top - u * 4, PRICING, 2)];
}
