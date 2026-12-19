import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { Element } from '@liveworkspace/element-model/element';
import type { Rect } from '@liveworkspace/model-core/geometry-primitives';
import type { QuickConnectDirection } from './quick-connect';
import {
  QUICK_PLUS_REACH,
  placeQuickPluses,
  quickPlusObstacles,
  type QuickPlusSpot,
} from './quick-plus-placement';

// docs/specs/008-canvas/canvas-and-palette.md "Quick add + connect": a "+" keeps clear of the neighbours around
// the selection, never moving further out than its usual spot.

const box = (id: string, x: number, y: number, width: number, height: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width,
  height,
});

const sidesOf = (b: Rect) =>
  [
    { placement: 'right', x: b.x + b.width, y: b.y + b.height / 2 },
    { placement: 'below', x: b.x + b.width / 2, y: b.y + b.height },
    { placement: 'left', x: b.x, y: b.y + b.height / 2 },
    { placement: 'above', x: b.x + b.width / 2, y: b.y },
  ] as const;

// The plus's drawn circle (24 screen px), in canvas coords.
function plusRect(spot: QuickPlusSpot, zoom: number): Rect {
  const out: Record<QuickConnectDirection, [number, number]> = {
    right: [1, 0],
    below: [0, 1],
    left: [-1, 0],
    above: [0, -1],
  };
  const [ox, oy] = out[spot.placement];
  const cx = spot.x + (ox * spot.reach) / zoom;
  const cy = spot.y + (oy * spot.reach) / zoom;
  const r = 12 / zoom;
  return { x: cx - r, y: cy - r, width: r * 2, height: r * 2 };
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const rectOf = (el: Element): Rect => {
  if (el.type === 'arrow') throw new Error('boxed only');
  return { x: el.x, y: el.y, width: el.width, height: el.height };
};

function place(selected: Element, elements: Element[], zoom: number) {
  const bounds = rectOf(selected);
  return placeQuickPluses(
    sidesOf(bounds),
    bounds,
    quickPlusObstacles(elements, selected.id, bounds, zoom),
    zoom,
  );
}

describe('placeQuickPluses', () => {
  it('keeps every plus at its usual spot with nothing near', () => {
    const manager = box('m', 0, 0, 160, 60);
    const spots = place(manager, [manager, box('far', 1000, 1000, 50, 50)], 1);
    expect(spots.map((s) => [s.placement, s.x, s.y, s.reach])).toEqual([
      ['right', 160, 30, QUICK_PLUS_REACH],
      ['below', 80, 60, QUICK_PLUS_REACH],
      ['left', 0, 30, QUICK_PLUS_REACH],
      ['above', 80, 0, QUICK_PLUS_REACH],
    ]);
  });

  it('keeps the plus below a manager off a report close beneath it, on a phone zoom', () => {
    // An org chart on a 390px phone: the reports 40 canvas px under the manager, drawn at 0.6.
    const zoom = 0.6;
    const manager = box('m', 0, 0, 160, 60);
    const reports = [
      box('r1', -180, 100, 140, 60),
      box('r2', 10, 100, 140, 60),
      box('r3', 200, 100, 140, 60),
    ];
    const spots = place(manager, [manager, ...reports], zoom);
    const below = spots.find((s) => s.placement === 'below')!;
    // Its usual spot would cover Report 2.
    expect(
      overlaps(plusRect({ ...below, x: 80, reach: QUICK_PLUS_REACH }, zoom), rectOf(reports[1]!)),
    ).toBe(true);
    for (const spot of spots)
      for (const report of reports)
        expect(overlaps(plusRect(spot, zoom), rectOf(report))).toBe(false);
    // Still centred, tucked toward the manager rather than pushed away.
    expect(below.x).toBe(80);
    expect(below.reach).toBeLessThan(QUICK_PLUS_REACH);
  });

  it('sits on the edge, then just inside it, slid off its grip, when the neighbour is closer still', () => {
    const manager = box('m', 0, 0, 160, 60);
    const onEdge = place(manager, [manager, box('r', -20, 80, 200, 60)], 1).find(
      (s) => s.placement === 'below',
    )!;
    expect(onEdge.reach).toBe(0);
    // Slid off the middle, where the edge's resize grip sits.
    expect(onEdge.x).not.toBe(80);
    const inside = place(manager, [manager, box('r', -20, 64, 200, 60)], 1).find(
      (s) => s.placement === 'below',
    )!;
    expect(inside.reach).toBeLessThan(0);
  });

  it('slides along the edge past a narrow neighbour when tucking in is no help', () => {
    // A thin post right under the middle, 6px off the edge: only a slide clears it.
    const manager = box('m', 0, 0, 160, 60);
    const post = box('p', 75, 62, 10, 200);
    const below = place(manager, [manager, post], 1).find((s) => s.placement === 'below')!;
    expect(below.reach).toBe(QUICK_PLUS_REACH);
    expect(below.x).not.toBe(80);
    expect(overlaps(plusRect(below, 1), rectOf(post))).toBe(false);
  });

  it('tucks onto the middle of an edge too short to slide along', () => {
    const zoom = 0.6;
    const manager = box('m', 0, 0, 160, 60);
    const below = place(manager, [manager, box('r', 10, 100, 140, 60)], zoom).find(
      (s) => s.placement === 'below',
    )!;
    expect(below).toMatchObject({ x: 80, y: 60, reach: 0 });
  });

  it('keeps a side whose every spot is covered at its usual one', () => {
    const small = box('s', 0, 0, 30, 30);
    const cover = box('c', -100, 0, 300, 300);
    // Passed straight in as a neighbour: it covers the element and every spot around it.
    const spots = placeQuickPluses(sidesOf(rectOf(small)), rectOf(small), [rectOf(cover)], 1);
    expect(spots.find((s) => s.placement === 'below')).toMatchObject({
      x: 15,
      y: 30,
      reach: QUICK_PLUS_REACH,
    });
  });

  it("doesn't stack two pluses tucked into a small element", () => {
    const node = box('n', 0, 0, 60, 30);
    const tight = [box('a', -20, -40, 100, 38), box('b', -20, 32, 100, 38)];
    const spots = place(node, [node, ...tight], 1);
    const above = plusRect(
      spots.find((s) => s.placement === 'above')!,
      1,
    );
    const below = plusRect(
      spots.find((s) => s.placement === 'below')!,
      1,
    );
    expect(overlaps(above, below)).toBe(false);
  });
});

describe('quickPlusObstacles', () => {
  const sel = box('sel', 0, 0, 100, 50);
  const bounds = rectOf(sel);

  it('leaves out the selection, arrows, sketches, containers around it and the far away', () => {
    const els: Element[] = [
      sel,
      box('near', 0, 70, 100, 40),
      box('far', 0, 500, 100, 40),
      box('frame', -50, -50, 400, 400),
      { id: 'sketch', type: 'freehand', x: 0, y: 60, width: 50, height: 20, points: [] } as Element,
      { id: 'a', type: 'arrow', from: { x: 0, y: 0 }, to: { x: 0, y: 100 } } as Element,
    ];
    expect(quickPlusObstacles(els, 'sel', bounds, 1)).toEqual([
      { x: 0, y: 70, width: 100, height: 40 },
    ]);
  });

  it('reaches further in canvas px when zoomed out', () => {
    const els = [sel, box('n', 0, 110, 100, 40)];
    expect(quickPlusObstacles(els, 'sel', bounds, 1)).toEqual([]);
    expect(quickPlusObstacles(els, 'sel', bounds, 0.5)).toHaveLength(1);
  });

  it('measures a turned neighbour by the box it covers', () => {
    const turned = { ...box('t', 40, 80, 100, 10), rotation: 90 } as Element;
    // Turned upright it spans y 35..135 around its centre (90, 85), reaching up beside the selection.
    expect(quickPlusObstacles([sel, turned], 'sel', bounds, 1)).toEqual([
      {
        x: expect.closeTo(85, 6),
        y: expect.closeTo(35, 6),
        width: expect.closeTo(10, 6),
        height: expect.closeTo(100, 6),
      },
    ]);
  });
});

describe('quick plus placement at scale', () => {
  it('places the pluses over a 10,000 element board within budget', () => {
    const els: Element[] = [];
    for (let i = 0; i < 10_000; i++)
      els.push(box(`b${i}`, (i % 100) * 120, Math.floor(i / 100) * 80, 100, 60));
    const sel = els[5050]!;
    let best = Infinity;
    for (let pass = 0; pass < 3; pass++)
      best = Math.min(
        best,
        cpuMsOf(() => {
          for (let f = 0; f < 20; f++) place(sel, els, 0.5 + f / 20);
        }),
      );
    expect(best).toBeLessThan(cpuBudgetMs(40));
  });
});
