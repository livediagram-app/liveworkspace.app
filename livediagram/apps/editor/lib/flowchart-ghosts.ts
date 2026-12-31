// A selected flowchart step's ghosts (docs/specs/008-canvas/next-item-ghosts.md "The flowchart's ghosts"): the next
// steps likeliest to follow its type, in the next rank along the chart's direction. The first sits where Tab's own
// planner would land it; the second is an alternative, beside it.

import {
  FLOWCHART_STEP_LABEL,
  FLOWCHART_STEP_SIZE,
  drawnBounds,
  flowchartConnectors,
  flowchartDirectionOf,
  flowchartStepTypeOf,
  isFlowchartStep,
  planFlowchartStep,
  type Element,
  type FlowchartStepType,
  type Rect,
  type ShapeElement,
} from '@livediagram/document';
import { connectorMarks, lineBoxes } from '@/lib/ghost-marks';
import { stepOutline } from '@/lib/ghost-outline';
import {
  centre,
  edgeChipSpots,
  ghostObstacles,
  growRect,
  overlaps,
  type GhostSlot,
  type GhostSlots,
} from '@/lib/next-ghosts';

export type FlowchartOffer = { step: FlowchartStepType; exit?: 'Yes' | 'No' };

/** Between the ghosts of one rank: the layout's own gap between peers. */
const FLOW_GHOST_GAP = 56;
/** How far along the rank, centre to centre, a clear place is looked for. */
const FLOW_GHOST_REACH = 640;
/** Canvas px a ghost's box keeps from a neighbour while a place is chosen. */
const FLOW_GHOST_MARGIN = 8;

// Fixed ids for the planner: a ghost is never committed.
const IDS = { step: '__flow-ghost-step__', connector: '__flow-ghost-connector__' } as const;

const END_WORDS = new Set(['end', 'stop', 'finish', 'done']);
const sameWord = (label: string | undefined, word: string) =>
  (label ?? '').trim().toLowerCase() === word;

/** What each type leads to, the likeliest first. A Start / End and a Decision are read from the chart instead. */
const NEXT: Record<Exclude<FlowchartStepType, 'decision'>, readonly FlowchartStepType[]> = {
  terminator: ['process', 'io'],
  process: ['decision', 'process'],
  io: ['process', 'decision'],
  document: ['process', 'terminator'],
  database: ['process', 'decision'],
  preparation: ['process', 'decision'],
  connector: ['process', 'decision'],
};

/** The next steps `node` offers, in order (the spec's table). Empty for an end, and a Decision with no exit left. */
export function flowchartOffers(
  elements: readonly Element[],
  node: ShapeElement,
): FlowchartOffer[] {
  const type = flowchartStepTypeOf(node.shape);
  if (!type) return [];
  const connectors = flowchartConnectors(elements, node.flowchartId!);
  if (type === 'decision') {
    const exits = connectors.filter(
      (a) => a.from.kind === 'pinned' && a.from.elementId === node.id,
    );
    if (exits.length >= 2) return [];
    if (exits.length === 0)
      return [
        { step: 'process', exit: 'Yes' },
        { step: 'process', exit: 'No' },
      ];
    // The label rule's own order: Yes unless Yes is taken.
    const exit = sameWord(exits[0]!.label, 'yes') ? 'No' : 'Yes';
    return [
      { step: 'process', exit },
      { step: 'terminator', exit },
    ];
  }
  if (type === 'terminator' || type === 'connector') {
    const reached = connectors.some((a) => a.to.kind === 'pinned' && a.to.elementId === node.id);
    const ends = type === 'terminator' && END_WORDS.has((node.label ?? '').trim().toLowerCase());
    if (reached || ends) return [];
  }
  return NEXT[type].map((step) => ({ step }));
}

type Pt = { x: number; y: number };

// A chart flowing right is worked as one flowing down, mirrored across its diagonal, and mirrored back.
const flipRect = (r: Rect): Rect => ({ x: r.y, y: r.x, width: r.height, height: r.width });
const flipPt = (p: Pt): Pt => ({ x: p.y, y: p.x });

// The ways a connector may run from the step down into a ghost, the layout's own first: a Decision's exit leaves by
// the corner the ghost lies beyond and turns once; any other drops halfway, crosses and drops in.
function connectorRuns(node: Rect, ghost: Rect, decision: boolean): Pt[][] {
  const from = centre(node);
  const to = centre(ghost);
  const bottom = node.y + node.height;
  if (Math.abs(from.x - to.x) < 1)
    return [
      [
        { x: from.x, y: bottom },
        { x: to.x, y: ghost.y },
      ],
    ];
  const mid = (bottom + ghost.y) / 2;
  const bent = [
    { x: from.x, y: bottom },
    { x: from.x, y: mid },
    { x: to.x, y: mid },
    { x: to.x, y: ghost.y },
  ];
  if (!decision || (to.x > node.x && to.x < node.x + node.width)) return [bent];
  const corner = [
    { x: to.x > from.x ? node.x + node.width : node.x, y: from.y },
    { x: to.x, y: from.y },
    { x: to.x, y: ghost.y },
  ];
  return [corner, bent];
}

const pathOf = (points: readonly Pt[]) =>
  points
    .map(
      (p, i) => `${i === 0 ? 'M' : 'L'} ${Math.round(p.x * 10) / 10} ${Math.round(p.y * 10) / 10}`,
    )
    .join(' ');

/** The ghost slots of the step `nodeId`; null for anything but a step with something to offer. */
export function flowchartGhostSlots(
  elements: Element[],
  nodeId: string,
  inert: ReadonlySet<string>,
): GhostSlots | null {
  const node = elements.find((e) => e.id === nodeId);
  if (!node || !isFlowchartStep(node)) return null;
  const offers = flowchartOffers(elements, node);
  if (offers.length === 0) return null;
  const lockedIds = new Set(inert);
  for (const el of elements) if (el.locked === true) lockedIds.add(el.id);
  const plan = planFlowchartStep(elements, node.id, 'next', IDS, offers[0]!.step, { lockedIds });
  if (!plan) return null;

  const right = flowchartDirectionOf(elements, node.flowchartId!) === 'right';
  const side = right ? 'right' : 'below';
  const flip = right ? flipRect : (r: Rect) => r;
  const nodeRect = drawnBounds(node);
  const n = flip(nodeRect);
  // The layout may move the step itself; the ghost is drawn against the step as it stands now.
  const moved = plan.layout.steps.get(node.id) ?? node;
  const planned = flip({
    x: plan.step.x + node.x - moved.x,
    y: plan.step.y + node.y - moved.y,
    width: plan.step.width,
    height: plan.step.height,
  });

  const obstacles = ghostObstacles(elements, nodeId, nodeRect, [flip(planned)]);
  const marks = connectorMarks(elements, growRect(nodeRect, FLOW_GHOST_REACH + 240));
  const boxes = obstacles.map(flip);
  const blockers = [...boxes, ...marks.map(flip)];
  const decision = node.shape === 'diamond';
  const nx = centre(n).x;

  // The nearest clear place on the rank, from `x` one way: past each blocker in turn.
  const scan = (x: number, y: number, w: number, h: number, dir: 1 | -1) => {
    for (let i = 0; i < 12 && Math.abs(x + w / 2 - nx) <= FLOW_GHOST_REACH; i++) {
      const rect = { x, y, width: w, height: h };
      const hit = blockers.find((b) => overlaps(rect, b, FLOW_GHOST_MARGIN));
      if (hit) {
        x = dir > 0 ? hit.x + hit.width + FLOW_GHOST_GAP : hit.x - FLOW_GHOST_GAP - w;
        continue;
      }
      const run = connectorRuns(n, rect, decision).find(
        (points) => !lineBoxes(points, 1).some((l) => boxes.some((b) => overlaps(l, b, 0))),
      );
      if (run) return { rect, run };
      x += dir * FLOW_GHOST_GAP;
    }
    return null;
  };
  const place = (startRight: number, startLeft: number, y: number, w: number, h: number) => {
    const a = scan(startRight, y, w, h, 1);
    const b = scan(startLeft, y, w, h, -1);
    if (!a || !b) return a ?? b;
    return Math.abs(centre(b.rect).x - nx) < Math.abs(centre(a.rect).x - nx) - 1 ? b : a;
  };

  const rank = centre(planned).y;
  let first: Rect | null = null;
  const sameShape = offers.every((o) => o.step === offers[0]!.step);
  const slots = offers.map((offer, i): GhostSlot => {
    const size = FLOWCHART_STEP_SIZE[offer.step];
    const box = flip({ x: 0, y: 0, ...size });
    const y = i === 0 ? planned.y : rank - box.height / 2;
    // The first where its step would land; another beside the ghosts already placed.
    const start = centre(planned).x - box.width / 2;
    const [startRight, startLeft] = first
      ? [first.x + first.width + FLOW_GHOST_GAP, first.x - FLOW_GHOST_GAP - box.width]
      : [start, start];
    const found = place(startRight, startLeft, y, box.width, box.height);
    if (found) {
      first ??= found.rect;
      blockers.push(found.rect);
    }
    const rect = flip(found?.rect ?? { ...box, x: start, y });
    const title = offer.step === 'terminator' ? 'End' : FLOWCHART_STEP_LABEL[offer.step];
    const label = offer.exit ? `${offer.exit}: ${title}` : title;
    return {
      key: `${i}:${offer.exit ?? ''}:${offer.step}`,
      action: { type: 'flowchart', ...offer },
      name: `Add ${label}`,
      label,
      ...(offer.exit ? { short: offer.exit } : {}),
      side,
      rect,
      outline: stepOutline(offer.step, rect),
      ...(offer.step === 'decision' ? { room: 0.62 } : {}),
      connector: found ? pathOf(right ? found.run.map(flipPt) : found.run) : '',
      ...(found ? {} : { chipOnly: true as const }),
      chipFace: sameShape && offer.exit ? { text: offer.exit } : { shape: offer.step },
      // A row of chips along the edge, each a finger from the next, before the edge's own spots.
      chips: (chip, gap, hit) => {
        const pitch = Math.max(chip + gap, hit + gap);
        const along = (i - (offers.length - 1) / 2) * pitch;
        const [outside, ...rest] = edgeChipSpots(nodeRect, side, chip, gap);
        return [
          right ? { ...outside!, y: outside!.y + along } : { ...outside!, x: outside!.x + along },
          ...rest,
        ];
      },
    };
  });
  return {
    nodeId,
    node: nodeRect,
    slots,
    obstacles,
    marks,
    label: stepLabelBox(node),
    mustPlace: false,
  };
}

/** Where a step's label is drawn, near enough: the middle of its box, as wide as its words. */
function stepLabelBox(node: ShapeElement): Rect | null {
  const text = (node.label ?? '').trim();
  if (!text) return null;
  const r = drawnBounds(node);
  const width = Math.min(r.width * 0.9, Math.max(...text.split('\n').map((l) => l.length)) * 9);
  const height = Math.min(r.height, text.split('\n').length * 21);
  const c = centre(r);
  return { x: c.x - width / 2, y: c.y - height / 2, width, height };
}
