import { describe, expect, it } from 'vitest';
import type { Anchor, Element } from '@livediagram/document';
import { EMPTY_MEASURE, measureAdded, measureLayout, measureTotal } from './measure';
import { rerouteLines, rerouteOperations } from './reroute';

const box = (id: string, x: number, y: number, w = 100, h = 60, shape = 'square'): Element =>
  ({ id, type: 'shape', shape, x, y, width: w, height: h }) as Element;
const frame = (id: string, x: number, y: number, w: number, h: number): Element =>
  box(id, x, y, w, h, 'frame');
const line = (
  id: string,
  from: string,
  fromAnchor: Anchor,
  to: string,
  toAnchor: Anchor,
  style: 'straight' | 'angled' = 'straight',
): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'pinned', elementId: from, anchor: fromAnchor },
  to: { kind: 'pinned', elementId: to, anchor: toAnchor },
  arrowStyle: style,
  exactStart: true,
  exactEnd: true,
});

describe('measureLayout', () => {
  it('counts two lines that cross, and not two that meet at an end', () => {
    const elements = [
      box('a', 0, 0),
      box('b', 400, 300),
      box('c', 0, 300),
      box('d', 400, 0),
      line('ab', 'a', 'e', 'b', 'w'),
      line('cd', 'c', 'e', 'd', 'w'),
      line('ad', 'a', 'e', 'd', 'w'),
    ];
    const m = measureLayout({ elements });
    expect([...m.crossings]).toEqual([['ab|cd', 1]]);
  });

  it('finds a line through a shape it does not join, and none through its own ends', () => {
    const elements = [
      box('a', 0, 0),
      box('mid', 200, 0),
      box('b', 400, 0),
      line('ab', 'a', 'e', 'b', 'w'),
    ];
    expect([...measureLayout({ elements }).throughShapes]).toEqual(['ab|mid']);
  });

  it('finds a line grazing a shape within the clearance', () => {
    const elements = [
      box('a', 0, 0),
      box('near', 200, 40),
      box('b', 400, 0),
      line('ab', 'a', 'e', 'b', 'w'),
    ];
    // The line runs at y=30; the box's top is 10 px below it.
    expect([...measureLayout({ elements }).throughShapes]).toEqual(['ab|near']);
  });

  it('finds a line along a frame border, and one through a frame neither end is in', () => {
    const elements = [
      frame('f', 150, 30, 200, 200),
      box('a', 0, 0),
      box('b', 400, 0),
      line('along', 'a', 'e', 'b', 'w'),
      box('c', 0, 300),
      box('d', 400, 100),
      line('through', 'c', 'e', 'd', 'w'),
    ];
    const m = measureLayout({ elements });
    expect([...m.borderRuns]).toEqual(['along|f']);
    expect([...m.throughFrames]).toEqual(['through|f']);
  });

  it('lets a line into or out of its own frame cross the border', () => {
    const elements = [
      frame('f', 0, 0, 200, 200),
      box('a', 50, 70),
      box('b', 400, 70),
      line('ab', 'a', 'e', 'b', 'w'),
    ];
    const m = measureLayout({ elements });
    expect(m.throughFrames.size + m.borderRuns.size).toBe(0);
  });

  it('finds two lines into one box sharing a stretch, and lets lines out of one box share a trunk', () => {
    // c's line climbs to a's level and runs on a's line into t.
    const into = [
      box('a', 0, 100),
      box('c', 100, 300),
      box('t', 400, 100),
      line('at', 'a', 'e', 't', 'w'),
      {
        ...line('ct', 'c', 'e', 't', 'w', 'angled'),
        curvePoints: [
          { dx: -50, dy: 100 },
          { dx: -50, dy: -100 },
        ],
      },
    ] as Element[];
    expect([...measureLayout({ elements: into }).merges]).toEqual(['at|ct']);
    const out = [
      box('s', 0, 100),
      box('x', 400, 0),
      box('y', 400, 200),
      line('sx', 's', 'e', 'x', 'w', 'angled'),
      line('sy', 's', 'e', 'y', 'w', 'angled'),
    ];
    expect(measureLayout({ elements: out }).merges.size).toBe(0);
  });

  it('says what a result brings in that the tab did not have', () => {
    const before = [box('a', 0, 0), box('b', 400, 0), line('ab', 'a', 'e', 'b', 'w')];
    const after = [...before, box('mid', 200, 0)];
    const added = measureAdded(
      measureLayout({ elements: before }),
      measureLayout({ elements: after }),
    );
    expect([...added.throughShapes]).toEqual(['ab|mid']);
    const same = measureAdded(
      measureLayout({ elements: after }),
      measureLayout({ elements: after }),
    );
    expect(measureTotal(same)).toBe(0);
    expect(measureTotal(EMPTY_MEASURE)).toBe(0);
  });
});

describe('rerouteLines', () => {
  const blocked = [
    box('a', 0, 0),
    box('mid', 200, 0),
    box('b', 400, 0),
    line('ab', 'a', 'e', 'b', 'w', 'angled'),
  ];

  it('sends an elbow through a shape round it', () => {
    const next = rerouteLines(blocked, () => true);
    expect(measureTotal(measureLayout({ elements: next }))).toBe(0);
  });

  it('leaves a line it may not move', () => {
    expect(rerouteLines(blocked, () => false)).toBe(blocked);
  });

  it("writes a reroute as `set` operations on the line's route fields", () => {
    const ops = rerouteOperations(null, { elements: blocked }, new Set(['ab']));
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ op: 'set', target: 'ab' });
    expect(Object.keys((ops[0] as { fields: object }).fields)).toEqual(
      expect.arrayContaining(['curvePoints']),
    );
  });

  it('reroutes a line the person drew only where the edit set something down on it', () => {
    const before = [box('a', 0, 0), box('b', 400, 0), line('ab', 'a', 'e', 'b', 'w', 'angled')];
    const after = { elements: blocked };
    expect(rerouteOperations({ elements: before }, after, new Set(['mid']))).toHaveLength(1);
    expect(rerouteOperations(after, after, new Set(['mid']))).toHaveLength(0);
  });
});
