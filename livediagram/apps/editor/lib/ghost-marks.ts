// The connectors near a ghost, and their labels, as small boxes it must not cover
// (docs/specs/008-canvas/next-item-ghosts.md "Never in the way"). Each is read as it is drawn, by the shared arrow
// route and label layout, over the few arrows near enough to matter.

import {
  arrowRoutePoints,
  isBoxed,
  layoutArrowLabels,
  type ArrowElement,
  type Element,
  type Rect,
} from '@livediagram/document';
import { overlaps } from '@/lib/next-ghosts';

/** Canvas px kept each side of a connector's line. */
const LINE_PAD = 4;
/** A slanted run is cut into boxes this long, so its box is its line and not its whole corner. */
const SLANT_STEP = 40;

type Pt = { x: number; y: number };

const boxOf = (a: Pt, b: Pt, pad: number): Rect => ({
  x: Math.min(a.x, b.x) - pad,
  y: Math.min(a.y, b.y) - pad,
  width: Math.abs(a.x - b.x) + pad * 2,
  height: Math.abs(a.y - b.y) + pad * 2,
});

/** A line as boxes: one for a level or an upright run, several along a slanted one. */
export function lineBoxes(points: readonly Pt[], pad = LINE_PAD): Rect[] {
  const out: Rect[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const slanted = Math.abs(dx) > 1 && Math.abs(dy) > 1;
    const steps = slanted ? Math.max(1, Math.ceil(Math.hypot(dx, dy) / SLANT_STEP)) : 1;
    for (let k = 0; k < steps; k++)
      out.push(
        boxOf(
          { x: a.x + (dx * k) / steps, y: a.y + (dy * k) / steps },
          { x: a.x + (dx * (k + 1)) / steps, y: a.y + (dy * (k + 1)) / steps },
          pad,
        ),
      );
  }
  return out;
}

/** Every connector and connector label drawn within `area`. */
export function connectorMarks(elements: readonly Element[], area: Rect): Rect[] {
  const arrows = elements.filter((e): e is ArrowElement => e.type === 'arrow');
  if (arrows.length === 0) return [];
  const byId = new Map<string, Element>();
  for (const el of elements) byId.set(el.id, el);
  const boxesOf = (end: ArrowElement['from']): { box: Rect; el?: Element } | null => {
    if (end.kind === 'free') return { box: { x: end.x, y: end.y, width: 0, height: 0 } };
    if (end.kind !== 'pinned') return null;
    const el = byId.get(end.elementId);
    return el && isBoxed(el) ? { box: el, el } : null;
  };
  const near = new Set<Element>();
  const nearArrows: ArrowElement[] = [];
  for (const a of arrows) {
    const from = boxesOf(a.from);
    const to = boxesOf(a.to);
    if (!from || !to) continue;
    const x = Math.min(from.box.x, to.box.x);
    const y = Math.min(from.box.y, to.box.y);
    const span: Rect = {
      x,
      y,
      width: Math.max(from.box.x + from.box.width, to.box.x + to.box.width) - x,
      height: Math.max(from.box.y + from.box.height, to.box.y + to.box.height) - y,
    };
    // A loop runs a little outside its ends.
    if (!overlaps(span, area, 80)) continue;
    nearArrows.push(a);
    if (from.el) near.add(from.el);
    if (to.el) near.add(to.el);
  }
  if (nearArrows.length === 0) return [];
  const scene: Element[] = [...near, ...nearArrows];
  const marks = nearArrows.flatMap((a) => lineBoxes(arrowRoutePoints(a, scene)));
  for (const l of layoutArrowLabels(scene).values())
    marks.push({
      x: l.center.x - l.width / 2,
      y: l.center.y - l.height / 2,
      width: l.width,
      height: l.height,
    });
  return marks.filter((m) => overlaps(m, area, 0));
}
