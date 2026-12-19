import { isBoxed, type Element } from '@liveworkspace/element-model/element';
import type { Rect } from '@liveworkspace/model-core/geometry-primitives';
import {
  FLOATING_CONTROL_GAP,
  FLOATING_CONTROL_SIZE,
} from '../components/chrome/floating-controls';
import type { QuickConnectDirection } from './quick-connect';

// Where each quick-connect "+" sits around the selected element (docs/specs/008-canvas/canvas-and-palette.md
// "Quick add + connect"). A plus floats a fixed distance beyond the middle of its edge; on a tight layout (an org
// chart's reports close under their manager, a mind map's children on a phone) that spot lands on the neighbour
// below, over its label. So each plus takes the first spot that keeps clear of every neighbour: its usual one or
// slid along its edge, then the same just clear of the edge, and at last slid along the element's own edge or just
// inside it (off the edge's middle, which holds the edge's resize grip, unless the edge is too short to slide). It never moves
// further out, so it can't be pushed off the screen at the canvas edge. Worked out when the selection, the board or
// the zoom changes, never per pointer move.

// The usual distance, in screen px, from the edge to the plus centre.
export const QUICK_PLUS_REACH = FLOATING_CONTROL_GAP + FLOATING_CONTROL_SIZE / 2;
// Screen px kept clear between a plus and a neighbour.
const CLEARANCE = 4;
const HALF = FLOATING_CONTROL_SIZE / 2;
// The reaches tried, in screen px from the edge, nearest the usual first: the usual spot, then just clear of the
// edge's resize grip (which stands 4px proud of the edge), each slid along the edge where it must.
const OUTSIDE = [QUICK_PLUS_REACH, HALF + 4] as const;
// Then astride the edge, then just inside the element (which is selected, so a plus over it covers nothing of anyone
// else's), slid off the edge's middle first, where the edge's resize grip sits.
const TUCKED = [0, -(HALF + 2)] as const;
// One slide step along the edge, in screen px: a plus width and its clearance.
const SLIDE_STEP = FLOATING_CONTROL_SIZE + CLEARANCE;

export type QuickPlusSide<P extends QuickConnectDirection = QuickConnectDirection> = {
  placement: P;
  // The edge midpoint, in canvas coords.
  x: number;
  y: number;
};

// `x` / `y` is the point on the edge the plus stands off from: the midpoint, or slid along the edge when it had to be.
export type QuickPlusSpot<P extends QuickConnectDirection = QuickConnectDirection> =
  QuickPlusSide<P> & {
    // Screen px from that point to the plus centre, outward (negative: inside the element).
    reach: number;
  };

const OUTWARD: Record<QuickConnectDirection, { x: number; y: number }> = {
  right: { x: 1, y: 0 },
  below: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  above: { x: 0, y: -1 },
};

// The axis-aligned box an element covers, turned with its rotation.
function boxOf(el: Element): Rect | null {
  if (!isBoxed(el)) return null;
  const { x, y, width, height } = el;
  const turn = ((el.rotation ?? 0) * Math.PI) / 180;
  if (!turn) return { x, y, width, height };
  const cos = Math.abs(Math.cos(turn));
  const sin = Math.abs(Math.sin(turn));
  const w = width * cos + height * sin;
  const h = width * sin + height * cos;
  return { x: x + width / 2 - w / 2, y: y + height / 2 - h / 2, width: w, height: h };
}

const contains = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// The neighbours a plus around `bounds` could land on: every element near enough to reach, but not the selection
// itself, an arrow (a plus over a connector covers no node), a freehand sketch, or a container the selection sits
// inside (a frame, lane or page around it, which every plus is over anyway).
export function quickPlusObstacles(
  elements: readonly Element[],
  selectedId: string | undefined,
  bounds: Rect,
  zoom: number,
): Rect[] {
  const margin = (QUICK_PLUS_REACH + HALF + CLEARANCE) / zoom;
  const near: Rect = {
    x: bounds.x - margin,
    y: bounds.y - margin,
    width: bounds.width + margin * 2,
    height: bounds.height + margin * 2,
  };
  const out: Rect[] = [];
  for (const el of elements) {
    if (el.id === selectedId || el.type === 'freehand') continue;
    const box = boxOf(el);
    if (!box || !overlaps(box, near) || contains(box, bounds)) continue;
    out.push(box);
  }
  return out;
}

// The slide offsets (screen px) along an edge `edge` screen px long: none first, then a step each way, further each
// time, while the plus stays half a plus clear of the corner (and its resize grip).
function slides(edge: number): number[] {
  const room = edge / 2 - FLOATING_CONTROL_SIZE;
  const out = [0];
  for (let d = SLIDE_STEP; d <= room; d += SLIDE_STEP) out.push(d, -d);
  return out;
}

// Each side's plus spot. A spot clears a neighbour by `CLEARANCE` screen px, and the pluses placed first count as
// neighbours of the ones after, so two tucked into a small element don't stack. With no clear spot at all a side
// keeps its usual one.
export function placeQuickPluses<P extends QuickConnectDirection>(
  sides: readonly QuickPlusSide<P>[],
  bounds: Rect,
  obstacles: readonly Rect[],
  zoom: number,
): QuickPlusSpot<P>[] {
  const taken: Rect[] = [...obstacles];
  const r = (HALF + CLEARANCE) / zoom;
  return sides.map((side) => {
    const out = OUTWARD[side.placement];
    const across = { x: out.y === 0 ? 0 : 1, y: out.x === 0 ? 0 : 1 };
    const edge = (across.x ? bounds.width : bounds.height) * zoom;
    const steps = slides(edge);
    const slid = steps.slice(1);
    const tries: [reach: number, slide: number][] = [
      ...OUTSIDE.flatMap((reach) => steps.map((slide): [number, number] => [reach, slide])),
      ...TUCKED.flatMap((reach) => slid.map((slide): [number, number] => [reach, slide])),
      ...TUCKED.map((reach): [number, number] => [reach, 0]),
    ];
    let spot: QuickPlusSpot<P> = { ...side, reach: QUICK_PLUS_REACH };
    for (const [reach, slide] of tries) {
      const ax = side.x + (across.x * slide) / zoom;
      const ay = side.y + (across.y * slide) / zoom;
      const cx = ax + (out.x * reach) / zoom;
      const cy = ay + (out.y * reach) / zoom;
      const box = { x: cx - r, y: cy - r, width: r * 2, height: r * 2 };
      if (taken.some((o) => overlaps(box, o))) continue;
      spot = { ...side, x: ax, y: ay, reach };
      break;
    }
    const cx = spot.x + (out.x * spot.reach) / zoom;
    const cy = spot.y + (out.y * spot.reach) / zoom;
    taken.push({ x: cx - r, y: cy - r, width: r * 2, height: r * 2 });
    return spot;
  });
}
