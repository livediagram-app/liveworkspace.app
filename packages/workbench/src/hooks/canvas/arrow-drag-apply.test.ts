import { planArrowBend } from '@liveworkspace/element-model/arrow-bend';
import type { ArrowElement, Element } from '@liveworkspace/element-model/element';
import { describe, expect, it, vi } from 'vitest';
import { describeArrowDragMove } from '../../lib/testing/arrow-drag-suite';
import {
  applyArrowDragMove,
  type ArrowDragMoveArgs,
  type EndpointDragFrame,
  type EndpointDragResult,
} from './arrow-drag-apply';
import type { ArrowDragState } from './arrow-drag-state';

const free = (frame: EndpointDragFrame<Element>): EndpointDragResult => ({
  endpoint: { kind: 'free', ...frame.cursor },
  guides: [],
  snapTargets: [],
  arrowConnected: false,
});

// The suite each editor runs over its own binding, here over an end that snaps to nothing.
describeArrowDragMove((args: Omit<ArrowDragMoveArgs<Element>, 'resolveEndpoint'>) =>
  applyArrowDragMove({ ...args, resolveEndpoint: free }),
);

const arrow = (over: object = {}): Element => ({
  id: 'a1',
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 0 },
  to: { kind: 'free', x: 100, y: 0 },
  ...over,
});
const box = { id: 'b', type: 'sticky', x: 300, y: 300, width: 40, height: 40 } as Element;

function run(
  drag: ArrowDragState,
  elements: Element[],
  over: Partial<ArrowDragMoveArgs<Element>> = {},
) {
  let out = elements;
  const calls = { guides: vi.fn(), targets: vi.fn(), connected: vi.fn(), tick: vi.fn() };
  applyArrowDragMove({
    drag,
    dx: 10,
    dy: 20,
    noSnap: false,
    shiftHeld: false,
    elements,
    guidesOn: true,
    resolveEndpoint: free,
    tick: (mapper) => {
      calls.tick();
      out = mapper(out);
    },
    scheduleGuides: calls.guides,
    scheduleSnapTargets: calls.targets,
    onArrowConnected: calls.connected,
    ...over,
  });
  return { out, ...calls };
}
const press = { arrowId: 'a1', startClientX: 0, startClientY: 0 };

describe('an end', () => {
  const drag = {
    ...press,
    kind: 'arrow-endpoint',
    end: 'to',
    startCanvasX: 100,
    startCanvasY: 0,
  } as const;

  it('goes where the editor’s own ladder puts it, with its guides and markers', () => {
    const resolveEndpoint = vi.fn((): EndpointDragResult => ({
      endpoint: { kind: 'on-arrow', arrowId: 'other', t: 0.5 },
      guides: [{ axis: 'x', position: 1, start: 0, end: 2 }] as never,
      snapTargets: [{ x: 1, y: 2, active: true }],
      arrowConnected: true,
    }));
    const elements = [arrow(), box];
    const r = run(drag, elements, { resolveEndpoint, noSnap: true, guidesOn: false });
    expect(resolveEndpoint).toHaveBeenCalledWith({
      cursor: { x: 110, y: 20 },
      elements,
      arrowId: 'a1',
      end: 'to',
      noSnap: true,
      guidesOn: false,
    });
    expect(r.out[0]).toMatchObject({ to: { kind: 'on-arrow', arrowId: 'other', t: 0.5 } });
    expect(r.guides).toHaveBeenCalledWith([{ axis: 'x', position: 1, start: 0, end: 2 }]);
    expect(r.targets).toHaveBeenCalledWith([{ x: 1, y: 2, active: true }]);
    expect(r.connected).toHaveBeenCalledTimes(1);
  });

  it('counts no connection when it joins none, and changes no other element', () => {
    const r = run(drag, [arrow(), box]);
    expect(r.connected).not.toHaveBeenCalled();
    expect(r.out[1]).toBe(box);
  });
});

describe('a bend', () => {
  it('moves its own point, or none when that point has gone', () => {
    const curve = {
      ...press,
      kind: 'arrow-curve',
      startMidX: 50,
      startMidY: 0,
      grabDx: 0,
      grabDy: 0,
    } as const;
    const el = arrow({
      arrowStyle: 'curved',
      curvePoints: [
        { dx: 1, dy: 1 },
        { dx: 9, dy: 9 },
      ],
    });
    const r = run({ ...curve, pointIndex: 0 }, [el], { noSnap: true });
    expect(r.out[0]).toMatchObject({
      curvePoints: [
        { dx: 10, dy: 20 },
        { dx: 9, dy: 9 },
      ],
    });
    expect(run({ ...curve, pointIndex: 5 }, [el], { noSnap: true }).out[0]).toBe(el);
    // An arrow that lost its points mid-drag takes the single bow.
    expect(run({ ...curve, pointIndex: 0 }, [arrow()], { noSnap: true }).out[0]).toMatchObject({
      curveOffset: { dx: 10, dy: 20 },
    });
  });

  it('draws an elbow’s guides only where the person wants them', () => {
    const elbow = {
      ...press,
      kind: 'arrow-elbow',
      startBaseX: 100,
      startBaseY: 0,
      grabDx: 0,
      grabDy: 0,
    } as const;
    const at = { dx: 0, dy: 1 };
    expect(run(elbow, [arrow()], at).guides).not.toHaveBeenCalledWith([]);
    expect(run(elbow, [arrow()], { ...at, guidesOn: false }).guides).toHaveBeenCalledWith([]);
  });
});

describe('a label', () => {
  it('stays put once its arrow is gone', () => {
    const label = { ...press, kind: 'arrow-label', startAnchorX: 50, startAnchorY: 0 } as const;
    expect(run(label, [box]).tick).not.toHaveBeenCalled();
    expect(run(label, [arrow()]).tick).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/008-canvas/arrow-bending.md "Bends line up": a segment slid sideways snaps on that axis alone.
describe('a slid segment', () => {
  // Right along the top, then down: its first segment lies flat, its second stands upright.
  const angled = (over: object = {}) =>
    arrow({
      arrowStyle: 'angled',
      to: { kind: 'free', x: 200, y: 100 },
      elbowOffset: { dx: 0, dy: 0 },
      ...over,
    });
  const slide = (x: number, y: number) => {
    const plan = planArrowBend(angled() as ArrowElement, [angled()], { x, y });
    expect(plan.kind).toBe('slide');
    return { ...press, kind: 'arrow-bend', plan } satisfies ArrowDragState;
  };
  const sent = (r: ReturnType<typeof run>) => r.guides.mock.calls[0]![0] as { axis: string }[];

  it('lines a flat one up on a y and an upright one on an x', () => {
    // Two off the box's top, and two off its left edge.
    const y = run(slide(100, 0), [angled(), box], { dx: 0, dy: 298 });
    expect(sent(y).map((g) => g.axis)).toEqual(['y']);
    const x = run(slide(200, 50), [angled(), box], { dx: 98, dy: 0 });
    expect(sent(x).map((g) => g.axis)).toEqual(['x']);
  });

  it('shows no guide where they are off, and never lines up with what it is joined to', () => {
    expect(sent(run(slide(100, 0), [angled(), box], { dx: 0, dy: 298, guidesOn: false }))).toEqual(
      [],
    );
    const pin = { kind: 'pinned', elementId: 'b', anchor: 'n' };
    for (const joined of [angled({ from: pin }), angled({ to: pin })])
      expect(sent(run(slide(100, 0), [joined, box], { dx: 0, dy: 298 }))).toEqual([]);
    expect(run(slide(100, 0), [box], { dx: 0, dy: 5 }).out).toEqual([box]);
  });
});
