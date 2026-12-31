// Where a selected mind node's ghost child and ghost sibling go (docs/specs/009-elements/mind-node.md
// "Ghost child and sibling"; docs/specs/008-canvas/next-item-ghosts.md). Each growth is planned with the planner
// Tab and Enter use (`planMindGrowth`), so a ghost sits exactly where its node would land. An org chart's people
// are mind nodes, so they are planned here too.

import {
  anchorPosition,
  drawnBounds,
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
import { roundRectPath } from '@/lib/ghost-outline';
import { mindLabelFontPx, mindLabelPadding } from '@/lib/mind-label-fit';
import { centre, ghostObstacles, type GhostSlot, type GhostSlots } from '@/lib/next-ghosts';

type MindGrowthKind = 'child' | 'sibling';

/** A mind node's own corner (blueprint "Presentation and UX"). */
const NODE_RADIUS = 12;

// A label's average glyph width and line height, as a share of its font px: generous, so an estimate
// of where the text sits errs wide (blueprint D228).
const LABEL_GLYPH_EM = 0.62;
const LABEL_LINE_EM = 1.3;

/**
 * Where a node's label is drawn, estimated from its text (blueprint D228): its lines, each as wide as
 * its characters at the label's px (wrapping at the node's width less its padding), centred in the node
 * as a mind node draws it. Null for an empty label.
 */
export function mindLabelBox(node: ShapeElement): Rect | null {
  const text = (node.label ?? '').trim();
  if (!text) return null;
  const font = mindLabelFontPx(node);
  const pad = mindLabelPadding(node);
  const room = Math.max(1, node.width - pad * 2);
  let width = 0;
  let lines = 0;
  for (const line of text.split('\n')) {
    const w = line.length * font * LABEL_GLYPH_EM;
    width = Math.max(width, Math.min(room, w));
    lines += Math.max(1, Math.ceil(w / room));
  }
  const height = Math.min(node.height - pad * 2, lines * font * LABEL_LINE_EM);
  const c = centre(node);
  return { x: c.x - width / 2, y: c.y - height / 2, width, height };
}

// Fixed ids for the planner: a ghost is never committed, so its plan's ids only have to be stable.
const MIND_GHOST_IDS = { node: '__mind-ghost-node__', arrow: '__mind-ghost-arrow__' } as const;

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

function slotFor(elements: Element[], node: ShapeElement, kind: MindGrowthKind): GhostSlot | null {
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
  const name = kind === 'child' ? 'Add Child' : 'Add Sibling';
  return {
    key: kind,
    action: { type: 'mind', kind },
    name,
    label: name,
    side,
    rect,
    outline: roundRectPath(rect, plan.styleFrom?.borderRadius === 'full' ? Infinity : NODE_RADIUS),
    connector: connectorPath(flow, anchorPosition(parent, pa), anchorPosition(ghost, ca)),
  };
}

/**
 * The ghost slots of the mind node `nodeId`: a child, and a sibling unless it is the map's centre
 * (Enter on a root starts another map, not a sibling). Null for anything but a mind node.
 */
export function mindGhostSlots(elements: Element[], nodeId: string): GhostSlots | null {
  const node = elements.find((e) => e.id === nodeId);
  if (!node || !isMindNode(node)) return null;
  const kinds: MindGrowthKind[] = isMindCentre(elements, node) ? ['child'] : ['child', 'sibling'];
  const slots = kinds.flatMap((k) => slotFor(elements, node, k) ?? []);
  const nodeRect = drawnBounds(node);
  const obstacles = ghostObstacles(
    elements,
    nodeId,
    nodeRect,
    slots.map((s) => s.rect),
  );
  // A held slot's chip is this growth's only control beside the item, so one is always drawn.
  return {
    nodeId,
    node: nodeRect,
    slots,
    obstacles,
    marks: [],
    label: mindLabelBox(node),
    mustPlace: true,
  };
}
