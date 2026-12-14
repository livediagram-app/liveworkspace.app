// What a drawn result looks like to a reader, measured where the lint's numbers stop short (docs/specs/024-agents/
// ai-drawing.md "The quality gate"; blueprint ai-drawing.md "The gate"). The lint counts a pair of crossing arrows
// once and lets a crossing near any arrow's end go; it does not see a line running along a frame's border, a line
// passing through a frame neither of its ends is in, a line through or grazing a shape it does not join, or a line
// merging into another's path on the way into the same box. Each is measured here as a set of keys, so a draft is
// judged by what it brings in that the tab did not have. Pure.
import {
  arrowRoutePoints,
  isBoxed,
  type ArrowElement,
  type BoxedElement,
  type Element,
  type Tab,
} from '@livediagram/document';

type Pt = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/** How close a line may run along a frame's border, or pass a shape it does not join, before it reads as on it. */
export const MEASURE_CLEARANCE_PX = 12;
/** How near a line may pass a shape it does not join before it reads as touching it. */
export const MEASURE_SHAPE_CLEARANCE_PX = 12;
/** The shortest run along a border, or shared with another line, that reads as one. */
export const MEASURE_RUN_MIN_PX = 12;
// A crossing this near a line's own end is where it meets its box, not a crossing.
const END_TOLERANCE_PX = 3;

export type LayoutMeasure = {
  /** `a|b` (sorted ids) for each pair of arrows whose paths cross, and how many times each pair crosses. */
  crossings: Map<string, number>;
  /** `arrow|frame` for each line that runs along a frame's or lane's border. */
  borderRuns: Set<string>;
  /** `arrow|frame` for each line that passes through a frame neither of its ends is in. */
  throughFrames: Set<string>;
  /** `arrow|box` for each line through or grazing a shape it does not join. */
  throughShapes: Set<string>;
  /** `a|b` for each pair of lines into the same box from different places that share a stretch of path. */
  merges: Set<string>;
};

/** The total a measure counts: what the eval scores and a layout search lowers. */
export function measureTotal(m: LayoutMeasure): number {
  let crossings = 0;
  for (const n of m.crossings.values()) crossings += n;
  return (
    crossings + m.borderRuns.size + m.throughFrames.size + m.throughShapes.size + m.merges.size
  );
}

const isContainer = (el: Element) =>
  el.type === 'shape' && (el.shape === 'frame' || el.shape === 'lane' || el.shape === 'boundary');

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const centre = (b: Box): Pt => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const holds = (outer: Box, p: Pt) =>
  p.x > outer.x && p.x < outer.x + outer.width && p.y > outer.y && p.y < outer.y + outer.height;

function hit(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const qx = c.x - a.x;
  const qy = c.y - a.y;
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

// Whether a segment passes through a rectangle grown by `pad` (Liang-Barsky clip), away from the segment's ends.
function segmentInRect(a: Pt, b: Pt, r: Box, pad: number): boolean {
  const x0 = r.x - pad;
  const y0 = r.y - pad;
  const x1 = r.x + r.width + pad;
  const y1 = r.y + r.height + pad;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - x0],
    [dx, x1 - a.x],
    [-dy, a.y - y0],
    [dy, y1 - a.y],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  const length = Math.hypot(dx, dy);
  return (t1 - t0) * length > 1;
}

// The length two axis-aligned segments share, lying on one line within `tol`; 0 for any other pair.
function sharedRun(a: Pt, b: Pt, c: Pt, d: Pt, tol: number): number {
  const horizontal = (p: Pt, q: Pt) => Math.abs(p.y - q.y) < 0.5;
  const vertical = (p: Pt, q: Pt) => Math.abs(p.x - q.x) < 0.5;
  if (horizontal(a, b) && horizontal(c, d) && Math.abs(a.y - c.y) <= tol) {
    const lo = Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x));
    const hi = Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x));
    return Math.max(0, hi - lo);
  }
  if (vertical(a, b) && vertical(c, d) && Math.abs(a.x - c.x) <= tol) {
    const lo = Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y));
    const hi = Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y));
    return Math.max(0, hi - lo);
  }
  return 0;
}

const borders = (r: Box): [Pt, Pt][] => [
  [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
  ],
  [
    { x: r.x, y: r.y + r.height },
    { x: r.x + r.width, y: r.y + r.height },
  ],
  [
    { x: r.x, y: r.y },
    { x: r.x, y: r.y + r.height },
  ],
  [
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
  ],
];

type Drawn = {
  arrow: ArrowElement;
  path: Pt[];
  from: BoxedElement | null;
  to: BoxedElement | null;
};

const endBox = (end: ArrowElement['from'], byId: Map<string, Element>): BoxedElement | null => {
  if (end.kind !== 'pinned') return null;
  const el = byId.get(end.elementId);
  return el && isBoxed(el) ? el : null;
};

/** The tab's lines measured against each other, its frames and its shapes. */
export function measureLayout(tab: Pick<Tab, 'elements'>): LayoutMeasure {
  const elements = tab.elements;
  const byId = new Map(elements.map((el) => [el.id, el]));
  const frames = elements.filter((el): el is BoxedElement => isContainer(el) && isBoxed(el));
  const shapes = elements.filter(
    (el): el is BoxedElement => isBoxed(el) && !isContainer(el) && el.type !== 'text',
  );
  const drawn: Drawn[] = elements
    .filter((el): el is ArrowElement => el.type === 'arrow')
    // A rule (free ends, no heads) and a line drawn over what it crosses on purpose cross by design.
    .filter((a) => a.routeBehind !== false && !(a.from.kind === 'free' && a.to.kind === 'free'))
    .map((arrow) => ({
      arrow,
      path: arrowRoutePoints(arrow, elements) as Pt[],
      from: endBox(arrow.from, byId),
      to: endBox(arrow.to, byId),
    }))
    .filter((d) => d.path.length >= 2);

  const crossings = new Map<string, number>();
  const merges = new Set<string>();
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      const p = drawn[i]!;
      const q = drawn[j]!;
      const ends = [p.path[0]!, p.path.at(-1)!, q.path[0]!, q.path.at(-1)!];
      let count = 0;
      let shared = 0;
      for (let s = 0; s < p.path.length - 1; s++) {
        for (let t = 0; t < q.path.length - 1; t++) {
          const [a, b, c, d] = [p.path[s]!, p.path[s + 1]!, q.path[t]!, q.path[t + 1]!];
          const at = hit(a, b, c, d);
          if (at && !ends.some((e) => Math.hypot(e.x - at.x, e.y - at.y) <= END_TOLERANCE_PX))
            count++;
          shared += sharedRun(a, b, c, d, 1);
        }
      }
      if (count) crossings.set(pairKey(p.arrow.id, q.arrow.id), count);
      // Lines out of one place may share a trunk (a bus); lines into one box from different places may not: the
      // later one reads as a branch of the other.
      const sameSource = p.from && q.from && p.from.id === q.from.id;
      if (shared >= MEASURE_RUN_MIN_PX && !sameSource) merges.add(pairKey(p.arrow.id, q.arrow.id));
    }
  }

  const borderRuns = new Set<string>();
  const throughFrames = new Set<string>();
  const throughShapes = new Set<string>();
  for (const d of drawn) {
    const ends = [d.from, d.to].filter((b): b is BoxedElement => !!b);
    for (const frame of frames) {
      if (ends.some((b) => b.id === frame.id)) continue;
      const inside = ends.some((b) => holds(frame, centre(b)));
      let run = 0;
      let through = false;
      for (let s = 0; s < d.path.length - 1; s++) {
        const [a, b] = [d.path[s]!, d.path[s + 1]!];
        for (const [c, e] of borders(frame)) run += sharedRun(a, b, c, e, MEASURE_CLEARANCE_PX);
        if (!inside && segmentInRect(a, b, frame, -MEASURE_CLEARANCE_PX)) through = true;
      }
      if (run >= MEASURE_RUN_MIN_PX) borderRuns.add(`${d.arrow.id}|${frame.id}`);
      if (through) throughFrames.add(`${d.arrow.id}|${frame.id}`);
    }
    for (const shape of shapes) {
      if (ends.some((b) => b.id === shape.id)) continue;
      // A shape that holds an end (a lane's heading, a card over its group) is the end's surroundings.
      if (ends.some((b) => holds(shape, centre(b)))) continue;
      for (let s = 0; s < d.path.length - 1; s++) {
        if (segmentInRect(d.path[s]!, d.path[s + 1]!, shape, MEASURE_SHAPE_CLEARANCE_PX)) {
          throughShapes.add(`${d.arrow.id}|${shape.id}`);
          break;
        }
      }
    }
  }
  return { crossings, borderRuns, throughFrames, throughShapes, merges };
}

/** What `after` has that `before` did not: new crossing pairs (or pairs crossing more often), and new keys. */
export function measureAdded(before: LayoutMeasure, after: LayoutMeasure): LayoutMeasure {
  const crossings = new Map<string, number>();
  for (const [k, n] of after.crossings) {
    const was = before.crossings.get(k) ?? 0;
    if (n > was) crossings.set(k, n - was);
  }
  const added = (a: Set<string>, b: Set<string>) => new Set([...b].filter((k) => !a.has(k)));
  return {
    crossings,
    borderRuns: added(before.borderRuns, after.borderRuns),
    throughFrames: added(before.throughFrames, after.throughFrames),
    throughShapes: added(before.throughShapes, after.throughShapes),
    merges: added(before.merges, after.merges),
  };
}

export const EMPTY_MEASURE: LayoutMeasure = {
  crossings: new Map(),
  borderRuns: new Set(),
  throughFrames: new Set(),
  throughShapes: new Set(),
  merges: new Set(),
};
