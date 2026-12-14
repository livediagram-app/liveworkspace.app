// Lines a drawn result routes badly go round (docs/specs/024-agents/ai-drawing.md "The quality gate"; blueprint
// ai-drawing.md "Routing round"). After the layout, each elbow the measure flags (crossing another line, running along
// a frame's border, through a frame or shape it does not join, merging into another line) is searched again by the
// graph look's detour router: every shape solid, every frame holding neither end a wall, every frame border and every
// other line a run it pays to share or cross. The new way is kept only when the whole drawing measures better. Only
// the lines the caller names may move, so an edit never reroutes what the person drew. Bounded and pure.
import {
  anchorsInUse,
  arrowRoutePoints,
  bestRoute,
  frameHeadingRect,
  isBackdrop,
  isBoxed,
  ROUTER_BUDGET,
  runsOf,
  through,
  type ArrowElement,
  type BoxedElement,
  type Element,
  type RouterBudget,
  type Run,
  type Tab,
} from '@livediagram/document';
import type { EditOperation } from '@livediagram/edit-operations';
import { tabLineStyle } from './place';
import { measureAdded, measureLayout, measureTotal, type LayoutMeasure } from './measure';

/** Passes over the flagged lines, and the most lines searched in one pass. */
const REROUTE_PASSES = 3;
const REROUTE_MAX_PER_PASS = 24;

const pinned = (end: ArrowElement['from']) => (end.kind === 'pinned' ? end.elementId : null);
const round = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });

// How many of the measure's findings name each line.
function flagsOf(m: LayoutMeasure): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string, n = 1) => out.set(id, (out.get(id) ?? 0) + n);
  for (const [k, n] of m.crossings) for (const id of k.split('|')) add(id, n);
  for (const k of m.merges) for (const id of k.split('|')) add(id);
  for (const set of [m.borderRuns, m.throughFrames, m.throughShapes])
    for (const k of set) add(k.split('|')[0]!);
  return out;
}

const borderRuns = (f: BoxedElement): Run[] => [
  { horizontal: true, at: f.y, lo: f.x, hi: f.x + f.width },
  { horizontal: true, at: f.y + f.height, lo: f.x, hi: f.x + f.width },
  { horizontal: false, at: f.x, lo: f.y, hi: f.y + f.height },
  { horizontal: false, at: f.x + f.width, lo: f.y, hi: f.y + f.height },
];

/** `elements` with each flagged elbow that `movable` allows rerouted where the drawing then measures better. */
export function rerouteLines(
  elements: Element[],
  movable: (arrow: ArrowElement) => boolean,
): Element[] {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  const solid = [...boxes.values()].filter((b) => !isBackdrop(b));
  const frames = [...boxes.values()].filter(isBackdrop);
  const holds = (f: BoxedElement, b: BoxedElement) => {
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return f.id === b.id || (cx > f.x && cx < f.x + f.width && cy > f.y && cy < f.y + f.height);
  };
  const headings: BoxedElement[] = frames.flatMap((f) => {
    const r = frameHeadingRect(f);
    return r
      ? [{ id: `${f.id}#heading`, type: 'shape' as const, shape: 'square' as const, ...r }]
      : [];
  });
  const walls = frames.flatMap(borderRuns);
  const budget: RouterBudget = { left: ROUTER_BUDGET };
  const angledTab = tabLineStyle({ elements }) === 'angled';

  let next = elements;
  let measure = measureLayout({ elements: next });
  let total = measureTotal(measure);
  for (let pass = 0; pass < REROUTE_PASSES && total > 0 && budget.left > 0; pass++) {
    const flags = flagsOf(measure);
    const candidates = next
      .filter((el): el is ArrowElement => el.type === 'arrow')
      .filter((a) => {
        if (!flags.get(a.id) || !movable(a)) return false;
        // An elbow, or a straight line on a tab of elbows (the layout draws an aligned pair straight).
        if (
          a.arrowStyle !== 'angled' &&
          !(angledTab && (a.arrowStyle ?? 'straight') === 'straight')
        )
          return false;
        const [f, t] = [pinned(a.from), pinned(a.to)];
        return !!f && !!t && f !== t && boxes.has(f) && boxes.has(t);
      })
      .sort((p, q) => flags.get(q.id)! - flags.get(p.id)!)
      .slice(0, REROUTE_MAX_PER_PASS);
    let moved = false;
    for (const a of candidates) {
      if (budget.left <= 0 || total === 0) break;
      const current = next.find((el) => el.id === a.id) as ArrowElement;
      const src = boxes.get(pinned(current.from)!)!;
      const dst = boxes.get(pinned(current.to)!)!;
      const others = next
        .filter((el): el is ArrowElement => el.type === 'arrow' && el.id !== a.id)
        .flatMap((el) => runsOf(arrowRoutePoints(el, next).map(round)));
      const found = bestRoute(
        src,
        dst,
        [
          ...solid,
          ...frames.filter((f) => !holds(f, src) && !holds(f, dst)),
          ...headings.filter((h) => !holds(h, src) && !holds(h, dst)),
        ],
        [...others, ...walls],
        anchorsInUse(next.filter((el) => el.id !== a.id)),
        budget,
      );
      if (!found) continue;
      const anchored: ArrowElement = {
        ...current,
        from: { kind: 'pinned', elementId: src.id, anchor: found.fromAnchor },
        to: { kind: 'pinned', elementId: dst.id, anchor: found.toAnchor },
        exactStart: true,
        exactEnd: true,
      };
      const placed = next.map((el) => (el.id === a.id ? anchored : el));
      const routed = through(anchored, found.corners, placed);
      const trial = placed.map((el) => (el.id === a.id ? routed : el));
      const m = measureLayout({ elements: trial });
      const t = measureTotal(m);
      if (t >= total) continue;
      next = trial;
      measure = m;
      total = t;
      moved = true;
    }
    if (!moved) break;
  }
  return next;
}

const ROUTE_FIELDS = ['from', 'to', 'arrowStyle', 'curvePoints', 'exactStart', 'exactEnd'] as const;

/** The `set` operations that reroute a result's lines (rerouteLines), as the draft writes them: the lines it added or
 *  changed, and a line the person drew only where the result brings in a finding on it (a box set down on its path),
 *  so an edit never reroutes what it did not disturb. */
export function rerouteOperations(
  before: Pick<Tab, 'elements'> | null,
  tab: Pick<Tab, 'elements'>,
  touched: ReadonlySet<string>,
): EditOperation[] {
  const disturbed = new Set<string>();
  if (before) {
    const added = measureAdded(measureLayout(before), measureLayout(tab));
    for (const id of flagsOf(added).keys()) disturbed.add(id);
  }
  const next = rerouteLines(tab.elements, (a) => touched.has(a.id) || disturbed.has(a.id));
  if (next === tab.elements) return [];
  const was = new Map(tab.elements.map((el) => [el.id, el]));
  const ops: EditOperation[] = [];
  for (const el of next) {
    const old = was.get(el.id);
    if (el.type !== 'arrow' || !old || old === el) continue;
    const fields: Record<string, unknown> = {};
    for (const key of ROUTE_FIELDS) {
      const value = (el as Record<string, unknown>)[key];
      if (JSON.stringify(value) !== JSON.stringify((old as Record<string, unknown>)[key]))
        fields[key] = value ?? null;
    }
    if (Object.keys(fields).length) ops.push({ op: 'set', target: el.id, fields } as EditOperation);
  }
  return ops;
}
