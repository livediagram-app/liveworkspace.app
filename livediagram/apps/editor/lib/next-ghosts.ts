// Next-item ghosts (docs/specs/008-canvas/next-item-ghosts.md): the one definition of what a ghost is, where one may be
// drawn, and who sees it. Pure: the editor draws what this returns and never stores it, so a ghost is never saved,
// sent, exported or presented.
//
// Two steps, split on what they depend on:
// - a diagram type's slot maker (mind-ghosts, flowchart-ghosts, concept-ghosts) says where its next items would land.
//   It depends on the element list alone, so it is cached per list and selection (ghost-slots.ts).
// - `placeGhosts` decides, at the current zoom, whether each slot is clear to draw whole, falls back to a chip on the
//   selected item's edge, or is dropped. Cheap: a few rect tests.

import {
  drawnBounds,
  isBoxed,
  type Element,
  type FlowchartStepType,
  type Rect,
} from '@livediagram/document';
import type { QuickConnectDirection } from '@/lib/canvas';

/** What a tap on a ghost adds. */
export type GhostAction =
  | { type: 'mind'; kind: 'child' | 'sibling' }
  | { type: 'flowchart'; step: FlowchartStepType; exit?: 'Yes' | 'No' }
  | { type: 'row' };

/** A ghost before placement: where its item would land, in canvas coordinates. */
export type GhostSlot = {
  /** Unique within the selection: the ghost keeps its place on screen (and its fade) by it. */
  key: string;
  action: GhostAction;
  /** What it is called where it is spoken: "Add Decision". */
  name: string;
  /** What is drawn on it when it fits. */
  label: string;
  /** What is drawn when the label does not fit: a Decision's branch. */
  short?: string;
  /** The side of the selected item it grows toward: the "+" there stands down. */
  side: QuickConnectDirection;
  rect: Rect;
  /** The part of `rect` that takes the tap and holds the label, when not all of it (an onion's ring). */
  hit?: Rect;
  /** Its outline, as an SVG path. */
  outline: string;
  /** The share of its width a label has room in (a diamond's middle). */
  room?: number;
  /** The dashed line that joins it on, as an SVG path; empty for none. */
  connector: string;
  /** A line of its own graphic that it stands on (a cycle's last arrow, which the new step splits), in canvas
   *  coordinates and as wide as hides it. Drawn whole, the ghost covers the line and is opaque. */
  hides?: { d: string; width: number };
  /** No clear place for it whole, at any zoom. */
  chipOnly?: true;
  /** Drawn whole only when at least this many screen px each way. */
  minPx?: number;
  /** Chip spots of its own, in place of the edge's (`edgeChipSpots`). */
  chips?: (chip: number, gap: number, hit: number) => Rect[];
  /** What its chip shows in place of the "+". */
  chipFace?: { text: string } | { shape: FlowchartStepType };
};

export type GhostSlots = {
  nodeId: string;
  node: Rect;
  slots: GhostSlot[];
  /** Boxed neighbours: a ghost's target keeps clear of them. */
  obstacles: Rect[];
  /** Connectors and their labels: a ghost as drawn keeps clear of them. */
  marks: Rect[];
  /** Where the item's own label is drawn, estimated: a chip tucked on the item keeps off it. */
  label: Rect | null;
  /** A ghost with no clear spot at all is still drawn, in the item's corner, rather than dropped. */
  mustPlace: boolean;
};

/** A placed ghost: drawn whole in its slot, or as a chip on the item's edge. */
export type NextGhost = GhostSlot & { form: 'node' | 'chip' };

/** Screen px a ghost keeps clear of a neighbour (DEFAULTS D224). */
export const GHOST_CLEARANCE_PX = 4;
/** A chip's drawn size, screen px (D225). */
export const GHOST_CHIP_PX = 28;
/** How far outside the item's edge a chip sits, screen px (D225). */
export const GHOST_CHIP_GAP_PX = 6;
/** The touch target every ghost offers on a coarse pointer, screen px (WCAG 2.5.5). */
export const GHOST_TOUCH_PX = 44;
/** The smallest on-screen ghost that shows its name (D226). */
export const GHOST_LABEL_MIN_PX = 36;
export const GHOST_LABEL_MIN_WIDTH_PX = 96;
/** Canvas px around the item searched for obstacles: past any chip at the furthest zoom out. */
export const GHOST_REACH = 1200;
/** About as wide as the selection toolbar gets, screen px. */
const TOOLBAR_WIDTH_PX = 340;
/** The most ghosts one selection shows. */
export const MAX_GHOSTS = 3;

export const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

export const overlaps = (a: Rect, b: Rect, margin: number) =>
  a.x < b.x + b.width + margin &&
  b.x < a.x + a.width + margin &&
  a.y < b.y + b.height + margin &&
  b.y < a.y + a.height + margin;

export const contains = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

export const growRect = (r: Rect, by: number): Rect => ({
  x: r.x - by,
  y: r.y - by,
  width: r.width + by * 2,
  height: r.height + by * 2,
});

/** The boxed neighbours of `node` within reach, or meeting a slot. */
export function ghostObstacles(
  elements: readonly Element[],
  nodeId: string,
  node: Rect,
  slots: readonly Rect[],
): Rect[] {
  const near = growRect(node, GHOST_REACH);
  const obstacles: Rect[] = [];
  for (const el of elements) {
    if (el.id === nodeId || !isBoxed(el) || el.type === 'freehand') continue;
    const r = drawnBounds(el);
    // A frame, lane or page the item sits in is its backdrop, not a neighbour.
    if (contains(r, node)) continue;
    if (overlaps(r, near, 0) || slots.some((s) => overlaps(r, s, 0))) obstacles.push(r);
  }
  return obstacles;
}

// The chip spots on one side of the item, in the order tried: just outside the edge's middle; across
// the edge one chip off its middle (clear of the edge's resize grip); then just inside the edge, tucked
// into its start corner, then its end corner, clear of a centred label; then, for a chip too big to tuck
// in (far out of zoom), beside the item past either end of that edge.
export function edgeChipSpots(
  node: Rect,
  side: QuickConnectDirection,
  chip: number,
  gap: number,
): Rect[] {
  const c = centre(node);
  const half = chip / 2;
  const box = (x: number, y: number): Rect => ({
    x: x - half,
    y: y - half,
    width: chip,
    height: chip,
  });
  const horizontal = side === 'left' || side === 'right';
  const sign = side === 'right' || side === 'below' ? 1 : -1;
  // A point `depth` out from the edge (negative: inside), `along` from the item's start along it.
  const at = (depth: number, along: number) =>
    horizontal
      ? box((side === 'right' ? node.x + node.width : node.x) + sign * depth, node.y + along)
      : box(node.x + along, (side === 'below' ? node.y + node.height : node.y) + sign * depth);
  const length = horizontal ? node.height : node.width;
  const middle = horizontal ? c.y - node.y : c.x - node.x;
  // Inside, the corner keeps a gap from each edge and from the corner's own resize grip.
  const corner = gap * 2 + half;
  const inside = -(half + gap);
  // Level with the edge, past the item's start or end: its centre a half chip in from the edge, or level
  // with the item's middle when the chip is the bigger.
  const level = -Math.min(half, (horizontal ? node.width : node.height) / 2);
  return [
    at(gap + half, middle),
    at(0, middle - chip),
    at(inside, Math.min(corner, middle)),
    at(inside, Math.max(length - corner, middle)),
    at(level, -gap - half),
    at(level, length + gap + half),
  ];
}

/**
 * Place the slots at `zoom`: each drawn whole where its hit box (grown to `hitPx` screen px each way on a
 * coarse pointer) keeps clear of every neighbour and of the ghosts placed before it, else a chip on the
 * item's edge on its side, else (unless `mustPlace`) not at all.
 */
export function placeGhosts(slots: GhostSlots, zoom: number, hitPx = 0): NextGhost[] {
  const z = zoom > 0 ? zoom : 1;
  const margin = GHOST_CLEARANCE_PX / z;
  const hitOf = (r: Rect): Rect => {
    const min = hitPx / z;
    const px = Math.max(0, (min - r.width) / 2);
    const py = Math.max(0, (min - r.height) / 2);
    return { x: r.x - px, y: r.y - py, width: r.width + px * 2, height: r.height + py * 2 };
  };
  const taken: Rect[] = [];
  const clear = (r: Rect) => {
    const hit = hitOf(r);
    return (
      !slots.obstacles.some((o) => overlaps(hit, o, margin)) &&
      !slots.marks.some((m) => overlaps(r, m, 0)) &&
      !taken.some((t) => overlaps(hit, t, margin))
    );
  };
  return slots.slots.slice(0, MAX_GHOSTS).flatMap((slot): NextGhost[] => {
    // One sized to a gap (`minPx`) has the items either side to miss, so no touch pad may reach past it.
    const big =
      slot.minPx === undefined ||
      Math.min(slot.rect.width, slot.rect.height) * z >= Math.max(slot.minPx, hitPx);
    if (!slot.chipOnly && big && clear(slot.rect)) {
      taken.push(hitOf(slot.rect));
      return [{ ...slot, form: 'node' }];
    }
    const chip = GHOST_CHIP_PX / z;
    const gap = GHOST_CHIP_GAP_PX / z;
    const edge = edgeChipSpots(slots.node, slot.side, chip, gap);
    const spots = slot.chips?.(chip, gap, hitPx / z) ?? edge;
    // A chip on or inside the item keeps off its label, so the item still reads.
    const clearOfLabel = (r: Rect) => !slots.label || !overlaps(r, slots.label, margin);
    // Far out of zoom a finger's pad reaches past everything: then a chip clear by sight of its neighbours
    // will do. Never over another ghost's target.
    const seen = (r: Rect) =>
      !slots.obstacles.some((o) => overlaps(r, o, 0)) &&
      !slots.marks.some((m) => overlaps(r, m, 0)) &&
      !taken.some((t) => overlaps(slots.mustPlace ? r : hitOf(r), t, 0));
    const rect =
      spots.find((r) => clear(r) && clearOfLabel(r)) ??
      spots.find((r) => seen(r) && clearOfLabel(r)) ??
      (slots.mustPlace ? (edge.slice(2, 4).find(clearOfLabel) ?? edge[2]!) : undefined);
    if (!rect) return [];
    taken.push(hitOf(rect));
    return [{ ...slot, rect, form: 'chip' }];
  });
}

/** The sides the ghosts grow toward, where the quick-connect "+" stands down. */
export const ghostSides = (ghosts: readonly NextGhost[]): ReadonlySet<QuickConnectDirection> =>
  new Set(ghosts.map((g) => g.side));

/**
 * The toolbar's anchor: the selection bounds grown vertically over each ghost the toolbar's own width reaches, so a
 * popover below the item (a phone) sits past the ghosts there, one standing to the side included.
 */
export function ghostExtent(bounds: Rect, ghosts: readonly NextGhost[], zoom = 1): Rect {
  const reach = Math.max(bounds.width, TOOLBAR_WIDTH_PX / (zoom > 0 ? zoom : 1)) / 2;
  const middle = bounds.x + bounds.width / 2;
  let top = bounds.y;
  let bottom = bounds.y + bounds.height;
  for (const g of ghosts) {
    if (g.rect.x >= middle + reach || g.rect.x + g.rect.width <= middle - reach) continue;
    top = Math.min(top, g.rect.y);
    bottom = Math.max(bottom, g.rect.y + g.rect.height);
  }
  return top === bounds.y && bottom === bounds.y + bounds.height
    ? bounds
    : { x: bounds.x, y: top, width: bounds.width, height: bottom - top };
}

/** Whether the selection shows ghosts (the spec's "Who sees them"): who may add, on what, and when. */
export function ghostsShown(input: {
  selected: Element | null;
  multiSelectedCount: number;
  readOnly: boolean;
  // A Participant grows maps and flowcharts (share-roles.md): read-only, but with a palette of its own.
  participant: boolean;
  tabLocked: boolean;
  isPaintMode: boolean;
  elementMenuOpen: boolean;
  esBoard: boolean;
  // On a hidden or locked layer.
  inert: boolean;
  // A drag, resize or reshape of the selection under way.
  moving: boolean;
  // Whether this session may add to this element, on a diagram that has ghosts.
  can: (el: Element) => boolean;
}): boolean {
  const { selected } = input;
  return (
    !!selected &&
    selected.locked !== true &&
    input.multiSelectedCount === 0 &&
    (!input.readOnly || input.participant) &&
    !input.tabLocked &&
    !input.isPaintMode &&
    !input.elementMenuOpen &&
    !input.esBoard &&
    !input.inert &&
    !input.moving &&
    input.can(selected)
  );
}
