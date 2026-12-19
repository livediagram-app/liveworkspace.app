// How the boxes of a tab connect, for tracing what a box depends on and affects, and the routes between two boxes
// (livediagram docs/specs/008-canvas/trace.md). Pure and product-neutral: it reads only ids, types and each arrow's
// two ends and arrowheads, so any editor with pinned arrows can trace with it.

import type { ArrowEnds, Endpoint } from './element';

/** The most routes listed between two boxes. */
export const TRACE_MAX_ROUTES = 20;
/** The most arrow steps a route search walks before it stops with what it has. */
export const TRACE_ROUTE_BUDGET = 20_000;

export type TraceDirection = 'upstream' | 'downstream' | 'both';
/** How many arrows away a trace reaches: 1, 2, or every box that can be reached. */
export type TraceDepth = 1 | 2 | 'all';

/** What the graph reads of an element: an arrow's ends and heads; anything else is a box (or not, as `isBox` says). */
export type TraceElement = {
  id: string;
  type: string;
  from?: Endpoint;
  to?: Endpoint;
  arrowEnds?: ArrowEnds;
};

/** From a box, each box one arrow away in a direction, with the arrows that make that hop (more than one when several
 *  arrows join the same two boxes the same way). */
type Hops = Map<string, Map<string, string[]>>;

export type TraceGraph = {
  /** Along the arrows: what each box affects next. */
  readonly down: Hops;
  /** Against the arrows: what each box depends on next. */
  readonly up: Hops;
  /** Every box an arrow joins to another box. */
  readonly joined: ReadonlySet<string>;
};

const pinnedId = (end: Endpoint | undefined): string | null =>
  end && end.kind === 'pinned' ? end.elementId : null;

function addHop(hops: Hops, from: string, to: string, arrowId: string) {
  let next = hops.get(from);
  if (!next) hops.set(from, (next = new Map<string, string[]>()));
  const arrows = next.get(to);
  if (arrows) arrows.push(arrowId);
  else next.set(to, [arrowId]);
}

/** The graph of `elements`: every arrow pinned at both ends to boxes on the tab, its heads deciding its direction (a
 *  head at `to`, the default, runs from→to; at `from` only, to→from; none or both, both ways). An arrow with a free
 *  end, an end on another arrow, an end on an element not on the tab, or both ends on one box joins nothing. */
export function buildTraceGraph(elements: readonly TraceElement[]): TraceGraph {
  const boxes = new Set<string>();
  for (const el of elements) if (el.type !== 'arrow') boxes.add(el.id);
  const down: Hops = new Map();
  const up: Hops = new Map();
  const joined = new Set<string>();
  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    const a = pinnedId(el.from);
    const b = pinnedId(el.to);
    if (a === null || b === null || a === b || !boxes.has(a) || !boxes.has(b)) continue;
    const ends = el.arrowEnds ?? 'to';
    const forward = ends !== 'from';
    const backward = ends !== 'to';
    if (forward) {
      addHop(down, a, b, el.id);
      addHop(up, b, a, el.id);
    }
    if (backward) {
      addHop(down, b, a, el.id);
      addHop(up, a, b, el.id);
    }
    joined.add(a);
    joined.add(b);
  }
  return { down, up, joined };
}

/** One box a trace reached, and how many arrows away. */
export type TraceHit = { id: string; steps: number };

export type TraceResult = {
  /** What the box depends on, fewest steps first (empty unless upstream is traced). */
  upstream: TraceHit[];
  /** What the box affects, fewest steps first (empty unless downstream is traced). */
  downstream: TraceHit[];
  /** The traced box and every box reached. */
  boxIds: Set<string>;
  /** Every arrow followed, including one closing a cycle back into the traced set. */
  arrowIds: Set<string>;
};

const limitOf = (depth: TraceDepth) => (depth === 'all' ? Infinity : depth);

// A breadth-first walk from `root` along `hops`, each box reached once at its fewest steps, so a cycle ends.
function walk(hops: Hops, root: string, limit: number, arrows: Set<string>): TraceHit[] {
  const steps = new Map<string, number>([[root, 0]]);
  const queue = [root];
  const hits: TraceHit[] = [];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    const d = steps.get(at)!;
    if (d >= limit) continue;
    const next = hops.get(at);
    if (!next) continue;
    for (const [to, ids] of next) {
      for (const id of ids) arrows.add(id);
      if (steps.has(to)) continue;
      steps.set(to, d + 1);
      hits.push({ id: to, steps: d + 1 });
      queue.push(to);
    }
  }
  return hits;
}

/** Traces `root`: what it depends on (upstream), what it affects (downstream), or both, each followed on its own,
 *  to `depth` arrows away. */
export function traceFrom(
  graph: TraceGraph,
  root: string,
  direction: TraceDirection,
  depth: TraceDepth,
): TraceResult {
  const limit = limitOf(depth);
  const arrowIds = new Set<string>();
  const upstream = direction === 'downstream' ? [] : walk(graph.up, root, limit, arrowIds);
  const downstream = direction === 'upstream' ? [] : walk(graph.down, root, limit, arrowIds);
  const boxIds = new Set<string>([root]);
  for (const hit of upstream) boxIds.add(hit.id);
  for (const hit of downstream) boxIds.add(hit.id);
  return { upstream, downstream, boxIds, arrowIds };
}

/** One route: its boxes in order, first to last, and every arrow along it. */
export type TraceRoute = { boxIds: string[]; arrowIds: string[]; steps: number };

export type RouteSearch = {
  routes: TraceRoute[];
  /** True when the cap or the step budget stopped the search: there may be more. */
  capped: boolean;
};

// Steps from every box to `target` along `hops` (read against the arrows), by a breadth-first walk of the reverse.
function stepsTo(reverse: Hops, target: string): Map<string, number> {
  const steps = new Map<string, number>([[target, 0]]);
  const queue = [target];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    const next = reverse.get(at);
    if (!next) continue;
    for (const to of next.keys()) {
      if (steps.has(to)) continue;
      steps.set(to, steps.get(at)! + 1);
      queue.push(to);
    }
  }
  return steps;
}

/** Every route from `from` to `to` along the arrows, never through a box twice, shortest first: each length is
 *  searched in turn, a box tried only when the target is still reachable within that length. Stops at `max` routes or
 *  after `budget` steps, saying so. */
export function findRoutes(
  graph: TraceGraph,
  from: string,
  to: string,
  { max = TRACE_MAX_ROUTES, budget = TRACE_ROUTE_BUDGET }: { max?: number; budget?: number } = {},
): RouteSearch {
  if (from === to) return { routes: [], capped: false };
  const left = stepsTo(graph.up, to);
  const shortest = left.get(from);
  if (shortest === undefined) return { routes: [], capped: false };
  const routes: TraceRoute[] = [];
  // No simple route is longer than the boxes that can reach the target.
  const longest = left.size - 1;
  const path = [from];
  const onPath = new Set(path);
  let spent = 0;
  let capped = false;
  // Whether this length's search passed over a box only because the route through it would be longer: when none was,
  // there is no longer route, and the search ends.
  let longer: boolean;
  const search = (at: string, length: number): boolean => {
    const next = graph.down.get(at);
    if (!next) return true;
    for (const [hop] of next) {
      if (++spent > budget) {
        capped = true;
        return false;
      }
      if (onPath.has(hop)) continue;
      const rest = left.get(hop);
      if (rest === undefined) continue;
      if (path.length + rest > length) {
        longer = true;
        continue;
      }
      if (hop === to) {
        if (path.length === length) {
          const boxIds = [...path, to];
          const arrowIds: string[] = [];
          for (let i = 0; i < boxIds.length - 1; i++)
            arrowIds.push(...graph.down.get(boxIds[i]!)!.get(boxIds[i + 1]!)!);
          routes.push({ boxIds, arrowIds, steps: length });
          if (routes.length >= max) {
            capped = true;
            return false;
          }
        }
        continue;
      }
      path.push(hop);
      onPath.add(hop);
      const goOn = search(hop, length);
      path.pop();
      onPath.delete(hop);
      if (!goOn) return false;
    }
    return true;
  };
  for (let length = shortest; length <= longest; length++) {
    longer = false;
    if (!search(from, length) || !longer) break;
  }
  return { routes, capped };
}

/** The routes between two boxes for Trace: from the first to the second, or, when none runs that way, back from the
 *  second to the first (`way` says which), or none either way. */
export function traceRoutes(
  graph: TraceGraph,
  first: string,
  second: string,
  limits?: { max?: number; budget?: number },
): RouteSearch & { way: 'forward' | 'back' | 'none' } {
  const forward = findRoutes(graph, first, second, limits);
  if (forward.routes.length) return { ...forward, way: 'forward' };
  const back = findRoutes(graph, second, first, limits);
  if (back.routes.length) return { ...back, way: 'back' };
  return { routes: [], capped: forward.capped || back.capped, way: 'none' };
}
