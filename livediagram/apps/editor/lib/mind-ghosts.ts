// Where a selected mind node's ghost child and ghost sibling go (docs/specs/009-elements/mind-node.md
// "Ghost child and sibling"; blueprint "Ghosts"). Pure: the editor draws what this returns and never
// stores it, so a ghost is never saved, sent, exported or presented.
//
// Two steps, split on what they depend on:
// - `mindGhostSlots` plans each growth with the same planner Tab and Enter use (`planMindGrowth`), so a
//   ghost sits exactly where its node would land. It depends on the element list alone, so it is
//   cached per list and node and shared by the grips layer and the toolbar.
// - `placeMindGhosts` decides, at the current zoom, whether each slot is clear of its neighbours to
//   draw whole, or falls back to a chip on the node's edge. Cheap: a few rect tests.

import {
  anchorPosition,
  drawnBounds,
  isBoxed,
  isMindNode,
  isVerticalMindFlow,
  mindConnectorAnchors,
  mindFlowOf,
  planMindGrowth,
  type Anchor,
  type Element,
  type MindFlow,
  type Rect,
  type ShapeElement,
} from '@livediagram/document';
import type { QuickConnectDirection } from '@/lib/canvas';

export type MindGhostKind = 'child' | 'sibling';

/** A ghost before placement: where its node would land, relative to the node as drawn now. */
export type MindGhostSlot = {
  kind: MindGhostKind;
  /** The side of the node the growth heads toward: the ring's "+" there stands down. */
  side: QuickConnectDirection;
  rect: Rect;
  round: boolean;
  /** The dashed connector from the parent as drawn now to the slot, as an SVG path. */
  connector: string;
};

export type MindGhostSlots = {
  nodeId: string;
  node: Rect;
  slots: MindGhostSlot[];
  /** What a ghost must keep clear of: boxed neighbours near the node. */
  obstacles: Rect[];
};

/** A placed ghost: drawn whole in its slot, or as a chip on the node's edge. */
export type MindGhost = MindGhostSlot & {
  form: 'node' | 'chip';
};

/** Screen px a ghost keeps clear of a neighbour (blueprint D224). */
export const MIND_GHOST_CLEARANCE_PX = 4;
/** A chip's drawn size, screen px (D225). */
export const MIND_GHOST_CHIP_PX = 28;
/** How far outside the node's edge a chip sits, screen px (D225). */
export const MIND_GHOST_CHIP_GAP_PX = 6;
/** The touch target every ghost offers on a coarse pointer, screen px (the card, WCAG 2.5.5). */
export const MIND_GHOST_TOUCH_PX = 44;
/** The smallest on-screen ghost that shows its name (D226). */
export const MIND_GHOST_LABEL_MIN_PX = 36;
export const MIND_GHOST_LABEL_MIN_WIDTH_PX = 96;
/** Canvas px around the node searched for obstacles: past any chip at the furthest zoom out. */
export const MIND_GHOST_REACH = 1200;

// Fixed ids for the planner: a ghost is never committed, so its plan's ids only have to be stable.
const MIND_GHOST_IDS = { node: '__mind-ghost-node__', arrow: '__mind-ghost-arrow__' } as const;

const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

const overlaps = (a: Rect, b: Rect, margin: number) =>
  a.x < b.x + b.width + margin &&
  b.x < a.x + a.width + margin &&
  a.y < b.y + b.height + margin &&
  b.y < a.y + a.height + margin;

const contains = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

const grow = (r: Rect, by: number): Rect => ({
  x: r.x - by,
  y: r.y - by,
  width: r.width + by * 2,
  height: r.height + by * 2,
});

/** The side a vector from the node points to, by its dominant axis. */
function sideOf(dx: number, dy: number): QuickConnectDirection {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'below' : 'above';
}

const ANCHOR_SIDE: Partial<Record<Anchor, QuickConnectDirection>> = {
  e: 'right',
  w: 'left',
  s: 'below',
  n: 'above',
};

// The connector drawn the way the flow draws its own: an S-curve leaving the parent's face and
// entering the child's square to it, or a bubble map's straight spoke.
function connectorPath(
  flow: MindFlow,
  from: { x: number; y: number },
  to: { x: number; y: number },
): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (flow === 'bubble') return `M ${r(from.x)} ${r(from.y)} L ${r(to.x)} ${r(to.y)}`;
  if (isVerticalMindFlow(flow)) {
    const my = (from.y + to.y) / 2;
    return `M ${r(from.x)} ${r(from.y)} C ${r(from.x)} ${r(my)}, ${r(to.x)} ${r(my)}, ${r(to.x)} ${r(to.y)}`;
  }
  const mx = (from.x + to.x) / 2;
  return `M ${r(from.x)} ${r(from.y)} C ${r(mx)} ${r(from.y)}, ${r(mx)} ${r(to.y)}, ${r(to.x)} ${r(to.y)}`;
}

const parentNodeOf = (elements: Element[], node: ShapeElement): ShapeElement | undefined => {
  if (!node.mindParentId) return undefined;
  const p = elements.find((e) => e.id === node.mindParentId);
  return p && isMindNode(p) ? p : undefined;
};

/** Whether `node` is the centre of its map: no parent that is a mind node (a dangling one counts). */
export const isMindCentre = (elements: Element[], node: ShapeElement) =>
  parentNodeOf(elements, node) === undefined;

function slotFor(
  elements: Element[],
  node: ShapeElement,
  kind: MindGhostKind,
): MindGhostSlot | null {
  const plan = planMindGrowth(elements, node.id, kind, MIND_GHOST_IDS);
  if (!plan) return null;
  // A tidy growth may move the node itself (a re-centred parent); the slot is drawn relative to the
  // node as it stands now, which is where the person is looking.
  const moved = plan.moves.find((m) => m.id === node.id);
  const dx = moved ? node.x - moved.x : 0;
  const dy = moved ? node.y - moved.y : 0;
  const rect: Rect = {
    x: plan.node.x + dx,
    y: plan.node.y + dy,
    width: plan.node.width,
    height: plan.node.height,
  };
  const parent = kind === 'child' ? node : parentNodeOf(elements, node);
  if (!parent) return null;
  const flow = mindFlowOf(elements, parent);
  const ghost: ShapeElement = { ...plan.node, ...rect };
  const [pa, ca] = mindConnectorAnchors(flow, parent, ghost);
  const at = centre(node);
  const to = centre(rect);
  const side =
    kind === 'child' && flow !== 'bubble'
      ? (ANCHOR_SIDE[pa] ?? sideOf(to.x - at.x, to.y - at.y))
      : sideOf(to.x - at.x, to.y - at.y);
  return {
    kind,
    side,
    rect,
    round: plan.styleFrom?.borderRadius === 'full',
    connector: connectorPath(flow, anchorPosition(parent, pa), anchorPosition(ghost, ca)),
  };
}

/**
 * The ghost slots of the mind node `nodeId`: a child, and a sibling unless it is the map's centre
 * (Enter on a root starts another map, not a sibling). Null for anything but a mind node.
 */
export function mindGhostSlots(elements: Element[], nodeId: string): MindGhostSlots | null {
  const node = elements.find((e) => e.id === nodeId);
  if (!node || !isMindNode(node)) return null;
  const kinds: MindGhostKind[] = isMindCentre(elements, node) ? ['child'] : ['child', 'sibling'];
  const slots = kinds.flatMap((k) => slotFor(elements, node, k) ?? []);
  const nodeRect = drawnBounds(node);
  const near = grow(nodeRect, MIND_GHOST_REACH);
  const obstacles: Rect[] = [];
  for (const el of elements) {
    if (el.id === node.id || !isBoxed(el) || el.type === 'freehand') continue;
    const r = drawnBounds(el);
    // A frame, lane or page the node sits in is its backdrop, not a neighbour.
    if (contains(r, nodeRect)) continue;
    if (overlaps(r, near, 0) || slots.some((s) => overlaps(r, s.rect, 0))) obstacles.push(r);
  }
  return { nodeId, node: nodeRect, slots, obstacles };
}

// The chip spots on one side of the node, in the order tried: just outside the edge's middle, across
// the edge one chip off its middle (clear of the edge's resize grip), then just inside at that offset.
function chipSpots(node: Rect, side: QuickConnectDirection, chip: number, gap: number): Rect[] {
  const c = centre(node);
  const half = chip / 2;
  const box = (x: number, y: number): Rect => ({
    x: x - half,
    y: y - half,
    width: chip,
    height: chip,
  });
  const horizontal = side === 'left' || side === 'right';
  // Along the edge: the middle, then one chip toward the edge's start.
  const along = (offset: number) => (horizontal ? { x: 0, y: offset } : { x: offset, y: 0 });
  const sign = side === 'right' || side === 'below' ? 1 : -1;
  const edge = horizontal
    ? { x: side === 'right' ? node.x + node.width : node.x, y: c.y }
    : { x: c.x, y: side === 'below' ? node.y + node.height : node.y };
  const out = (depth: number, offset: number) => {
    const a = along(offset);
    return horizontal
      ? box(edge.x + sign * depth + a.x, edge.y + a.y)
      : box(edge.x + a.x, edge.y + sign * depth + a.y);
  };
  const off = -chip;
  return [out(gap + half, 0), out(0, off), out(-(half + gap), off)];
}

/**
 * Place the slots at `zoom`: each drawn whole where its hit box (grown to `hitPx` screen px each way
 * on a coarse pointer) keeps clear of every neighbour and of the ghosts placed before it, else a chip
 * on the node's edge on its side.
 */
export function placeMindGhosts(slots: MindGhostSlots, zoom: number, hitPx = 0): MindGhost[] {
  const z = zoom > 0 ? zoom : 1;
  const margin = MIND_GHOST_CLEARANCE_PX / z;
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
      !taken.some((t) => overlaps(hit, t, margin))
    );
  };
  return slots.slots.map((slot) => {
    if (clear(slot.rect)) {
      taken.push(hitOf(slot.rect));
      return { ...slot, form: 'node' as const };
    }
    const spots = chipSpots(
      slots.node,
      slot.side,
      MIND_GHOST_CHIP_PX / z,
      MIND_GHOST_CHIP_GAP_PX / z,
    );
    const rect = spots.find(clear) ?? spots[spots.length - 1]!;
    taken.push(hitOf(rect));
    return { ...slot, rect, round: true, form: 'chip' as const };
  });
}

/** The sides the ghosts grow toward, where the quick-connect "+" stands down. */
export const mindGhostSides = (ghosts: readonly MindGhost[]): ReadonlySet<QuickConnectDirection> =>
  new Set(ghosts.map((g) => g.side));

/**
 * The toolbar's anchor (blueprint "Ghosts" 4): the selection bounds grown vertically over each ghost
 * whose x-range meets the node's, so a popover below the node (a phone) sits past the sibling ghost.
 */
export function mindGhostExtent(bounds: Rect, ghosts: readonly MindGhost[]): Rect {
  let top = bounds.y;
  let bottom = bounds.y + bounds.height;
  for (const g of ghosts) {
    if (g.rect.x >= bounds.x + bounds.width || g.rect.x + g.rect.width <= bounds.x) continue;
    top = Math.min(top, g.rect.y);
    bottom = Math.max(bottom, g.rect.y + g.rect.height);
  }
  return top === bounds.y && bottom === bounds.y + bounds.height
    ? bounds
    : { x: bounds.x, y: top, width: bounds.width, height: bottom - top };
}

/** Whether the selection shows ghosts (blueprint "Ghosts"): who may grow, on what, and when. */
export function mindGhostsShown(input: {
  selected: Element | null;
  multiSelectedCount: number;
  readOnly: boolean;
  // A Participant grows maps (share-roles.md): read-only, but with a palette of its own.
  participant: boolean;
  tabLocked: boolean;
  isPaintMode: boolean;
  elementMenuOpen: boolean;
  esBoard: boolean;
  // On a hidden or locked layer.
  inert: boolean;
  // A drag, resize or reshape of the selection under way.
  moving: boolean;
  canGrow: (id: string) => boolean;
}): boolean {
  const { selected } = input;
  return (
    !!selected &&
    isMindNode(selected) &&
    selected.locked !== true &&
    input.multiSelectedCount === 0 &&
    (!input.readOnly || input.participant) &&
    !input.tabLocked &&
    !input.isPaintMode &&
    !input.elementMenuOpen &&
    !input.esBoard &&
    !input.inert &&
    !input.moving &&
    input.canGrow(selected.id)
  );
}
