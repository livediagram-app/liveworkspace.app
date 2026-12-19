import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  buildTraceGraph,
  findRoutes,
  traceFrom,
  traceRoutes,
  TRACE_MAX_ROUTES,
  type TraceElement,
} from './trace-graph';
import type { ArrowEnds, Endpoint } from './element';

const box = (id: string, type = 'shape'): TraceElement => ({ id, type });
const pin = (elementId: string): Endpoint => ({ kind: 'pinned', elementId, anchor: 'e' });
const arrow = (id: string, from: string, to: string, arrowEnds?: ArrowEnds): TraceElement => ({
  id,
  type: 'arrow',
  from: pin(from),
  to: pin(to),
  ...(arrowEnds ? { arrowEnds } : {}),
});
const ids = (hits: { id: string }[]) => hits.map((h) => h.id);

// Web -> Api -> Payments -> Ledger, Api -> Orders.
const SERVICES: TraceElement[] = [
  box('web'),
  box('api'),
  box('pay'),
  box('ledger'),
  box('orders'),
  arrow('a1', 'web', 'api'),
  arrow('a2', 'api', 'pay'),
  arrow('a3', 'pay', 'ledger'),
  arrow('a4', 'api', 'orders'),
];

describe('buildTraceGraph', () => {
  it('runs an arrow from its from box to its to box by default', () => {
    const g = buildTraceGraph([box('a'), box('b'), arrow('x', 'a', 'b')]);
    expect([...g.down.get('a')!.keys()]).toEqual(['b']);
    expect(g.down.get('b')).toBeUndefined();
    expect([...g.up.get('b')!.keys()]).toEqual(['a']);
    expect([...g.joined]).toEqual(['a', 'b']);
  });

  it('runs a head at the from end only the other way', () => {
    const g = buildTraceGraph([box('a'), box('b'), arrow('x', 'a', 'b', 'from')]);
    expect([...g.down.get('b')!.keys()]).toEqual(['a']);
    expect(g.down.get('a')).toBeUndefined();
  });

  it.each(['none', 'both'] as const)('counts a %s-headed arrow both ways', (ends) => {
    const g = buildTraceGraph([box('a'), box('b'), arrow('x', 'a', 'b', ends)]);
    expect([...g.down.get('a')!.keys()]).toEqual(['b']);
    expect([...g.down.get('b')!.keys()]).toEqual(['a']);
    expect([...g.up.get('a')!.keys()]).toEqual(['b']);
    expect([...g.up.get('b')!.keys()]).toEqual(['a']);
  });

  it('leaves out free ends, arrows on arrows, missing boxes and self loops', () => {
    const g = buildTraceGraph([
      box('a'),
      box('b'),
      { id: 'free', type: 'arrow', from: pin('a'), to: { kind: 'free', x: 0, y: 0 } },
      {
        id: 'onArrow',
        type: 'arrow',
        from: pin('a'),
        to: { kind: 'on-arrow', arrowId: 'free', t: 0.5 },
      },
      arrow('gone', 'a', 'elsewhere'),
      arrow('toArrow', 'a', 'free'),
      arrow('self', 'a', 'a'),
      { id: 'noEnds', type: 'arrow' },
    ]);
    expect(g.down.size).toBe(0);
    expect(g.joined.size).toBe(0);
  });

  it('keeps every arrow between the same two boxes on one hop', () => {
    const g = buildTraceGraph([box('a'), box('b'), arrow('x', 'a', 'b'), arrow('y', 'a', 'b')]);
    expect(g.down.get('a')!.get('b')).toEqual(['x', 'y']);
  });
});

describe('traceFrom', () => {
  const g = buildTraceGraph(SERVICES);

  it('traces what a box affects, fewest steps first', () => {
    const t = traceFrom(g, 'api', 'downstream', 'all');
    expect(t.downstream).toEqual([
      { id: 'pay', steps: 1 },
      { id: 'orders', steps: 1 },
      { id: 'ledger', steps: 2 },
    ]);
    expect(t.upstream).toEqual([]);
    expect([...t.boxIds].sort()).toEqual(['api', 'ledger', 'orders', 'pay']);
    expect([...t.arrowIds].sort()).toEqual(['a2', 'a3', 'a4']);
  });

  it('traces what a box depends on', () => {
    const t = traceFrom(g, 'ledger', 'upstream', 'all');
    expect(t.upstream).toEqual([
      { id: 'pay', steps: 1 },
      { id: 'api', steps: 2 },
      { id: 'web', steps: 3 },
    ]);
    expect(t.downstream).toEqual([]);
  });

  it('traces both ways, each on its own, so a sibling is not part of it', () => {
    const t = traceFrom(g, 'pay', 'both', 'all');
    expect(ids(t.upstream)).toEqual(['api', 'web']);
    expect(ids(t.downstream)).toEqual(['ledger']);
    expect(t.boxIds.has('orders')).toBe(false);
    expect(t.arrowIds.has('a4')).toBe(false);
  });

  it('stops at the depth asked', () => {
    expect(ids(traceFrom(g, 'web', 'downstream', 1).downstream)).toEqual(['api']);
    expect(ids(traceFrom(g, 'web', 'downstream', 2).downstream)).toEqual(['api', 'pay', 'orders']);
    expect(traceFrom(g, 'web', 'downstream', 1).arrowIds).toEqual(new Set(['a1']));
  });

  it('ends on a cycle, and keeps the arrow that closes it', () => {
    const cycle = buildTraceGraph([
      box('a'),
      box('b'),
      box('c'),
      arrow('ab', 'a', 'b'),
      arrow('bc', 'b', 'c'),
      arrow('ca', 'c', 'a'),
    ]);
    const t = traceFrom(cycle, 'a', 'downstream', 'all');
    expect(t.downstream).toEqual([
      { id: 'b', steps: 1 },
      { id: 'c', steps: 2 },
    ]);
    expect(t.arrowIds).toEqual(new Set(['ab', 'bc', 'ca']));
  });

  it('traces nothing from a box with no arrows', () => {
    const t = traceFrom(g, 'nowhere', 'both', 'all');
    expect(t.upstream).toEqual([]);
    expect(t.downstream).toEqual([]);
    expect(t.boxIds).toEqual(new Set(['nowhere']));
  });

  it('follows a frame’s own arrows, never its members’', () => {
    const framed = buildTraceGraph([
      box('frame', 'frame'),
      box('inner'),
      box('outside'),
      box('other'),
      arrow('f', 'frame', 'outside'),
      arrow('i', 'inner', 'other'),
    ]);
    expect(ids(traceFrom(framed, 'frame', 'downstream', 'all').downstream)).toEqual(['outside']);
    expect(ids(traceFrom(framed, 'inner', 'downstream', 'all').downstream)).toEqual(['other']);
  });
});

describe('findRoutes', () => {
  // a -> b -> d, a -> c -> d, a -> d, d -> a (a cycle back).
  const g = buildTraceGraph([
    box('a'),
    box('b'),
    box('c'),
    box('d'),
    arrow('ab', 'a', 'b'),
    arrow('bd', 'b', 'd'),
    arrow('ac', 'a', 'c'),
    arrow('cd', 'c', 'd'),
    arrow('ad', 'a', 'd'),
    arrow('da', 'd', 'a'),
  ]);

  it('lists every route, shortest first, never through a box twice', () => {
    const { routes, capped } = findRoutes(g, 'a', 'd');
    expect(routes.map((r) => r.boxIds)).toEqual([
      ['a', 'd'],
      ['a', 'b', 'd'],
      ['a', 'c', 'd'],
    ]);
    expect(routes.map((r) => r.steps)).toEqual([1, 2, 2]);
    expect(routes[1]!.arrowIds).toEqual(['ab', 'bd']);
    expect(capped).toBe(false);
  });

  it('finds none to itself or to a box it cannot reach', () => {
    expect(findRoutes(g, 'a', 'a')).toEqual({ routes: [], capped: false });
    expect(findRoutes(g, 'a', 'zzz')).toEqual({ routes: [], capped: false });
  });

  it('carries every arrow of a doubled hop', () => {
    const twice = buildTraceGraph([box('a'), box('b'), arrow('x', 'a', 'b'), arrow('y', 'a', 'b')]);
    expect(findRoutes(twice, 'a', 'b').routes).toEqual([
      { boxIds: ['a', 'b'], arrowIds: ['x', 'y'], steps: 1 },
    ]);
  });

  it('stops at the most routes, saying so', () => {
    const { routes, capped } = findRoutes(g, 'a', 'd', { max: 2 });
    expect(routes).toHaveLength(2);
    expect(capped).toBe(true);
  });

  it('stops when the step budget runs out, saying so', () => {
    const { capped } = findRoutes(g, 'a', 'd', { budget: 2 });
    expect(capped).toBe(true);
  });

  it('ends at once on a long chain with one route', () => {
    const chain: TraceElement[] = [];
    for (let i = 0; i < 600; i++) {
      chain.push(box(`n${i}`));
      if (i) chain.push(arrow(`e${i}`, `n${i - 1}`, `n${i}`));
    }
    const { routes, capped } = findRoutes(buildTraceGraph(chain), 'n0', 'n599');
    expect(routes).toHaveLength(1);
    expect(routes[0]!.steps).toBe(599);
    expect(capped).toBe(false);
  });
});

describe('traceRoutes', () => {
  const g = buildTraceGraph(SERVICES);

  it('lists the routes forward', () => {
    const r = traceRoutes(g, 'web', 'ledger');
    expect(r.way).toBe('forward');
    expect(r.routes[0]!.boxIds).toEqual(['web', 'api', 'pay', 'ledger']);
  });

  it('lists the routes back when none runs forward', () => {
    const r = traceRoutes(g, 'ledger', 'web');
    expect(r.way).toBe('back');
    expect(r.routes[0]!.boxIds).toEqual(['web', 'api', 'pay', 'ledger']);
  });

  it('says none either way', () => {
    expect(traceRoutes(g, 'orders', 'ledger')).toEqual({ routes: [], capped: false, way: 'none' });
  });
});

// A dense, cyclic graph of `n` boxes: each joined to the next three, some arrows headless, a few back.
function denseTab(n: number): TraceElement[] {
  const els: TraceElement[] = [];
  for (let i = 0; i < n; i++) els.push(box(`n${i}`));
  for (let i = 0; i < n; i++)
    for (let k = 1; k <= 3; k++) {
      const j = (i + k) % n;
      els.push(arrow(`e${i}-${j}`, `n${i}`, `n${j}`, k === 2 ? 'none' : undefined));
    }
  return els;
}

describe('performance', () => {
  it('builds and traces All on a 600-box, 1,800-arrow tab well inside a frame', () => {
    const els = denseTab(600);
    const spent = cpuMsOf(() => {
      const g = buildTraceGraph(els);
      traceFrom(g, 'n0', 'both', 'all');
    });
    expect(spent).toBeLessThan(cpuBudgetMs(30));
  });

  it('bounds the route search on a dense cyclic tab', () => {
    const g = buildTraceGraph(denseTab(600));
    let found = 0;
    const spent = cpuMsOf(() => {
      const r = findRoutes(g, 'n0', 'n300');
      found = r.routes.length;
      expect(r.capped).toBe(true);
    });
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThanOrEqual(TRACE_MAX_ROUTES);
    expect(spent).toBeLessThan(cpuBudgetMs(60));
  });
});
