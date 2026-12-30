// Where an item's controls go on the frame, pure (docs/specs/004-interface-design/site-editor.md "Items in a
// section"): which way a section's items run, where its + handles sit, and where a dragged item lands.

export type Box = { top: number; left: number; width: number; height: number };
export type Flow = 'row' | 'column';

const centreX = (b: Box) => b.left + b.width / 2;
const centreY = (b: Box) => b.top + b.height / 2;

/** Which way items run, from the item's box and a neighbour's: side by side when the neighbour shares its line,
 *  else one under another. With no neighbour, `fallback` (the parent's own direction). */
export function flowOf(item: Box, neighbour: Box | null, fallback: Flow): Flow {
  if (!neighbour) return fallback;
  const sameLine =
    Math.abs(centreY(neighbour) - centreY(item)) < Math.min(item.height, neighbour.height) / 2;
  return sameLine ? 'row' : 'column';
}

/** The + handles' centres, before and after the item: the middles of its left and right edges in a row, its top and
 *  bottom edges near its right in a column (clear of the item toolbar over its top-left), never nearer each other than
 *  a little more than `inset`. */
export function handlePoints(
  item: Box,
  flow: Flow,
  inset: number,
): { before: { x: number; y: number }; after: { x: number; y: number } } {
  if (flow === 'row')
    return {
      before: { x: item.left, y: centreY(item) },
      after: { x: item.left + item.width, y: centreY(item) },
    };
  const x = item.left + Math.max(item.width / 2, item.width - inset);
  // A short item (a line of words) holds them a little more than the inset apart, round its middle, so they never
  // crowd each other.
  const half = Math.max(item.height, inset * 1.25) / 2;
  return { before: { x, y: centreY(item) - half }, after: { x, y: centreY(item) + half } };
}

const covered = (a: Box, list: Box[]) =>
  list.reduce((sum, b) => {
    const w = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
    const h = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? sum + w * h : sum;
  }, 0);

/** Where the item toolbar sits: above the item's top-left, or below it when there is no room above (the frame's
 *  top, or the section's). Like the section toolbar it keeps off the page's words (`content`, the page's leaves
 *  outside the item): below when above covers some and below none, else the place covering less, above on a tie. */
export function toolbarPoint(
  item: Box,
  size: { width: number; height: number },
  gap: number,
  frameWidth: number,
  ceiling: number,
  content: Box[] = [],
): { top: number; left: number } {
  const left = Math.max(0, Math.min(frameWidth - size.width, item.left));
  const above = item.top - size.height - gap;
  const below = item.top + item.height + gap;
  // No room above (the item at its frame's top, a header's button): below it, never over it (Thomas, 2026-12-29:
  // "when I click the button in the top right, the toolbar covers it").
  if (above < ceiling) return { top: below, left };
  const cost = (top: number) =>
    covered({ top, left, width: size.width, height: size.height }, content);
  return { top: cost(below) < cost(above) ? below : above, left };
}

/** The slot a drag at a point lands in: beside the item nearest it, on the side of its centre the point is on. */
export function dropSlot(
  boxes: Box[],
  point: { x: number; y: number },
  flow: Flow,
): { index: number; side: 'before' | 'after' } | null {
  if (!boxes.length) return null;
  let best = 0;
  let bestDist = Infinity;
  boxes.forEach((b, i) => {
    const dx = Math.max(b.left - point.x, 0, point.x - (b.left + b.width));
    const dy = Math.max(b.top - point.y, 0, point.y - (b.top + b.height));
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  const b = boxes[best]!;
  const before = flow === 'row' ? point.x < centreX(b) : point.y < centreY(b);
  return { index: best, side: before ? 'before' : 'after' };
}

/** The caret for a slot: a bar along the edge it lands at. */
export function caretBox(box: Box, side: 'before' | 'after', flow: Flow, thick: number): Box {
  if (flow === 'row') {
    const x = side === 'before' ? box.left : box.left + box.width;
    return { top: box.top, left: x - thick / 2, width: thick, height: box.height };
  }
  const y = side === 'before' ? box.top : box.top + box.height;
  return { top: y - thick / 2, left: box.left, width: box.width, height: thick };
}
