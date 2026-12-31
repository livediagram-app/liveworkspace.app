// A selected concept graphic's ghost: its next row (docs/specs/008-canvas/next-item-ghosts.md "A concept graphic's
// ghosts"). A layer stack, a pyramid, an onion, a funnel, chevrons and a timeline grow by exactly one row, so the rows
// they have keep their size and place: `conceptGrowth` is the box they grow to, and the ghost is the last row of the
// graphic's own layout in that box, so it lands where it was drawn. A cycle and a hub share a ring, so their ghost
// sits in the gap between the last item and the first, and the ring closes up on it.

import {
  canAppendWebRow,
  drawnBounds,
  isConceptShape,
  type Element,
  type Rect,
  type ShapeElement,
} from '@livediagram/document';
import {
  chevronLayout,
  conceptDrawsNotes,
  cycleLayout,
  hubDrawsSpokes,
  hubLayout,
  layerStackLayout,
  onionLayout,
  pyramidLayout,
  pyramidVariantOf,
} from '@liveworkspace/element-model/concept';
import { timelineLayout } from '@liveworkspace/element-model/concept-timeline';
import type { QuickConnectDirection } from '@/lib/canvas';
import { connectorMarks } from '@/lib/ghost-marks';
import { circlePath, polygonPath, roundRectPath } from '@/lib/ghost-outline';
import {
  contains,
  edgeChipSpots,
  ghostObstacles,
  growRect,
  type GhostSlot,
  type GhostSlots,
} from '@/lib/next-ghosts';
import { WEB_ROW_ACTION } from '@/lib/web-row-actions';

type Pt = { x: number; y: number };

type ConceptGrowth = Pick<GhostSlot, 'side' | 'rect' | 'outline' | 'connector'> &
  Partial<Pick<GhostSlot, 'hit' | 'room' | 'minPx' | 'chips' | 'hides'>> & {
    /** The box the graphic grows to; its own when its rows share a ring. */
    box: Rect;
  };

/** Canvas px a ring ghost keeps from the items either side of it. */
const RING_CLEARANCE = 6;
/** The smallest ring ghost drawn whole, screen px: under it, a chip. */
const RING_MIN_PX = 28;
/** Canvas px of canvas colour that hides a cycle's arrow, its widest head included. */
const ARROW_COVER_WIDTH = 16;
/** Canvas px the cover runs past each end of the arrow, so no cap or tip shows; short of the steps' own gap. */
const ARROW_COVER_PAST = 2;

// The arrow from a cycle's last step back to its first, which the new step splits: its arc, run a little long.
function lastArrow(l: ReturnType<typeof cycleLayout>, c: Pt, n: number): GhostSlot['hides'] {
  const arc = l.arcs[n - 1];
  if (!arc) return undefined;
  // `arc.angle` is the way of travel at its end, a quarter turn on from where the end sits on the ring.
  const middle = (3 * Math.PI) / 2 - Math.PI / n;
  const half = arc.angle - Math.PI / 2 - middle + ARROW_COVER_PAST / l.ringR;
  const at = (a: number) =>
    `${(c.x + l.ringR * Math.cos(a)).toFixed(2)} ${(c.y + l.ringR * Math.sin(a)).toFixed(2)}`;
  const d = `M ${at(middle - half)} A ${l.ringR} ${l.ringR} 0 0 1 ${at(middle + half)}`;
  return { d, width: ARROW_COVER_WIDTH };
}

const boundsOf = (points: readonly Pt[]): Rect => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

const cornersOf = (r: Rect): Pt[] => [
  { x: r.x, y: r.y },
  { x: r.x + r.width, y: r.y + r.height },
];

// The gap between the last of `n` items on a ring and the first: its middle, and the disc that clears both.
function ringGap(
  c: Pt,
  first: Pt,
  itemR: number,
  n: number,
): { at: Pt; r: number; chips: NonNullable<GhostSlot['chips']>; out: Pt } {
  const ringR = Math.hypot(first.x - c.x, first.y - c.y);
  const angle = -Math.PI / 2 - Math.PI / n;
  const out = { x: Math.cos(angle), y: Math.sin(angle) };
  const apart = 2 * ringR * Math.sin(Math.PI / (2 * n));
  return {
    out,
    at: { x: c.x + ringR * out.x, y: c.y + ringR * out.y },
    r: Math.max(0, Math.min(itemR, apart - itemR - RING_CLEARANCE)),
    chips: (chip, gap) => {
      const d = ringR + itemR + gap + chip / 2;
      return [
        {
          x: c.x + d * out.x - chip / 2,
          y: c.y + d * out.y - chip / 2,
          width: chip,
          height: chip,
        },
      ];
    },
  };
}

/** Where `el`'s next row goes and the box it grows to; null for a graphic with no free place (or no room) for one. */
export function conceptGrowth(el: ShapeElement): ConceptGrowth | null {
  if (!isConceptShape(el.shape) || !canAppendWebRow(el) || el.rotation) return null;
  const rows = el.conceptRows ?? [];
  const n = rows.length;
  if (n === 0) return null;
  const { x, y, width: w, height: h } = el;
  const notes = conceptDrawsNotes(el) && rows.some((r) => !!r.note);
  const shift = (r: Rect, dx = x, dy = y): Rect => ({ ...r, x: r.x + dx, y: r.y + dy });
  const shiftPt = (p: Pt, dx = x, dy = y): Pt => ({ x: p.x + dx, y: p.y + dy });

  switch (el.shape) {
    case 'layer-stack': {
      const band = layerStackLayout(w, h, n, notes).bands;
      const height = h + (n > 1 ? band[1]!.y - band[0]!.y : band[0]!.height + 6);
      const rect = shift(layerStackLayout(w, height, n + 1, notes).bands[n]!);
      return {
        box: { x, y, width: w, height },
        side: 'below',
        rect,
        outline: roundRectPath(rect, 8),
        connector: '',
      };
    }
    case 'pyramid': {
      const variant = pyramidVariantOf(el);
      // An inverted pyramid's last tier is its point: there is nowhere after it.
      if (variant === 'inverted') return null;
      const tier = (h - 4 * (n - 1)) / n;
      const height = h + tier + 4;
      if (variant === 'funnel') {
        // Drawn as wide as the neck it sits under; the slopes above are cut again when it lands.
        const width = w * 0.35;
        const rect = { x: x + (w - width) / 2, y: y + h + 4, width, height: tier };
        return {
          box: { x, y, width: w, height },
          side: 'below',
          rect,
          outline: roundRectPath(rect, 2),
          connector: '',
        };
      }
      const width = (w * height) / Math.max(1, h);
      const left = x - (width - w) / 2;
      const base = pyramidLayout(width, height, n + 1, variant).tiers[n]!;
      const points = base.points.map((p) => shiftPt(p, left));
      const rect = boundsOf(points);
      return {
        box: { x: left, y, width, height },
        side: 'below',
        rect,
        outline: polygonPath(points),
        room: base.label.width / Math.max(1, rect.width),
        connector: '',
      };
    }
    case 'onion': {
      const band = Math.min(w, h) / 2 / n;
      const box = growRect({ x, y, width: w, height: h }, band);
      const l = onionLayout(box.width, box.height, n + 1);
      const c = shiftPt(l.centre, box.x, box.y);
      const outer = l.radii[n]!;
      return {
        box,
        side: 'above',
        rect: { x: c.x - outer, y: c.y - outer, width: outer * 2, height: outer * 2 },
        hit: shift(l.labels[n]!, box.x, box.y),
        outline: `${circlePath(c, outer)} ${circlePath(c, l.radii[n - 1]! + 3)}`,
        connector: '',
      };
    }
    case 'chevrons': {
      const stages = chevronLayout(w, h, n, notes).stages;
      const pitch = n > 1 ? stages[1]!.points[0]!.x - stages[0]!.points[0]!.x : w;
      const width = w + pitch;
      const stage = chevronLayout(width, h, n + 1, notes).stages[n]!;
      const points = stage.points.map((p) => shiftPt(p));
      const rect = boundsOf(points);
      return {
        box: { x, y, width, height: h },
        side: 'right',
        rect,
        outline: polygonPath(points),
        room: stage.label.width / Math.max(1, rect.width),
        connector: '',
      };
    }
    case 'timeline-rail': {
      const slot = timelineLayout(w, h, n).milestones[0]!.dot.x * 2;
      const width = w + slot;
      const l = timelineLayout(width, h, n + 1);
      const m = l.milestones[n]!;
      const words = shift(boundsOf([m.note, m.label].flatMap(cornersOf)));
      const card = Math.min(words.width, slot * 0.92);
      const dot = shiftPt(m.dot);
      const hit = { ...words, x: dot.x - card / 2, width: card };
      const all = boundsOf([
        ...cornersOf(hit),
        { x: dot.x - l.dotR, y: dot.y - l.dotR },
        { x: dot.x + l.dotR, y: dot.y + l.dotR },
      ]);
      return {
        box: { x, y, width, height: h },
        side: 'right',
        rect: all,
        hit,
        outline: `${circlePath(dot, l.dotR)} ${roundRectPath(hit, 8)}`,
        connector: `M ${x + w} ${dot.y} L ${dot.x - l.dotR} ${dot.y} M ${dot.x} ${y + m.stem.y1} L ${dot.x} ${y + m.stem.y2}`,
      };
    }
    case 'cycle': {
      const l = cycleLayout(w, h, n);
      const gap = ringGap(shiftPt(l.centre), shiftPt(l.discs[0]!), l.discR, n);
      return { ...ringGrowth(el, gap, ''), hides: lastArrow(l, shiftPt(l.centre), n) };
    }
    case 'hub': {
      const l = hubLayout(w, h, n);
      const c = shiftPt(l.centre);
      const gap = ringGap(c, shiftPt(l.satellites[0]!), l.satR, n);
      const { at, r, out } = gap;
      const spoke = `M ${c.x + out.x * l.hubR} ${c.y + out.y * l.hubR} L ${at.x - out.x * r} ${at.y - out.y * r}`;
      return ringGrowth(el, gap, hubDrawsSpokes(el) ? spoke : '');
    }
    default:
      return null;
  }
}

function ringGrowth(
  el: ShapeElement,
  gap: ReturnType<typeof ringGap>,
  connector: string,
): ConceptGrowth {
  const { at, r, chips } = gap;
  return {
    box: { x: el.x, y: el.y, width: el.width, height: el.height },
    side: 'above',
    rect: { x: at.x - r, y: at.y - r, width: r * 2, height: r * 2 },
    outline: circlePath(at, r),
    room: 0.8,
    minPx: RING_MIN_PX,
    chips,
    connector,
  };
}

/** The ghost of the concept graphic `nodeId`'s next row; null for one with none. */
export function conceptGhostSlots(elements: Element[], nodeId: string): GhostSlots | null {
  const el = elements.find((e) => e.id === nodeId);
  if (!el || el.type !== 'shape') return null;
  const growth = conceptGrowth(el);
  const action = WEB_ROW_ACTION[el.shape];
  if (!growth || !action) return null;
  const { box: _box, ...drawn } = growth;
  const node = drawnBounds(el);
  const side: QuickConnectDirection = growth.side;
  const slot: GhostSlot = {
    // Outside its edge, or beside the graphic level with it: never on its own rows.
    chips: (chip, gap) => {
      const spots = edgeChipSpots(node, side, chip, gap);
      return [spots[0]!, spots[4]!, spots[5]!];
    },
    ...drawn,
    key: 'row',
    action: { type: 'row' },
    name: action.label,
    label: action.label,
  };
  // Something standing on the graphic itself (a sticker on an onion) is no neighbour of its next row.
  const obstacles = ghostObstacles(elements, nodeId, node, [slot.rect]).filter(
    (o) => !contains(node, o),
  );
  const marks = connectorMarks(elements, growRect(slot.rect, 40));
  return { nodeId, node, slots: [slot], obstacles, marks, label: null, mustPlace: false };
}
