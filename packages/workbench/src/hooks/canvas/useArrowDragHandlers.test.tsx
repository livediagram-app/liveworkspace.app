// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { ArrowElement, Element } from '@liveworkspace/element-model/element';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workbench } from '../../bindings';
import { createArrowDragHandlers, type ArrowDragDeps } from './useArrowDragHandlers';

// What each press on an arrow starts, and when it starts nothing (docs/specs/008-canvas/arrow-bending.md). The move
// ticks that follow are arrow-drag-apply's.

type Deps = ArrowDragDeps<Element> & { armed?: boolean };
const pointerToCanvas = (x: number, y: number, rect: DOMRect, zoom: number) => ({
  x: (x - rect.left) / zoom,
  y: (y - rect.top) / zoom,
});
const useHandlers = createArrowDragHandlers<Element, Deps>({
  pointerToCanvas,
  toolTakesPress: (d) => d.armed === true,
  bends: (arrow) => arrow.label !== 'fixed',
});
const useBare = createArrowDragHandlers<Element, Deps>({ pointerToCanvas });

const free = (over: Partial<ArrowElement> = {}): ArrowElement => ({
  id: 'a',
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 0 },
  to: { kind: 'free', x: 100, y: 60 },
  ...over,
});
const press = (over: object = {}) =>
  ({ clientX: 5, clientY: 6, shiftKey: false, ...over }) as ReactPointerEvent;
const linePress = (svg = true) =>
  ({
    clientX: 50,
    clientY: 30,
    currentTarget: { ownerSVGElement: svg ? { getBoundingClientRect: () => new DOMRect() } : null },
  }) as unknown as ReactPointerEvent<SVGElement>;

let track = vi.spyOn(workbench, 'track');
beforeEach(() => {
  track = vi.spyOn(workbench, 'track');
  track.mockClear();
});

function setup(arrow: Element = free(), over: Partial<Deps> = {}, useIt = useHandlers) {
  let elements: Element[] = [arrow, { ...free(), id: 'other' }];
  const deps: Deps = {
    get activeTab() {
      return { elements };
    },
    zoomRef: { current: 1 },
    isReadOnly: false,
    layerInertIds: new Set(),
    setSelectedId: vi.fn(),
    commit: vi.fn((map: (els: Element[]) => Element[]) => {
      elements = map(elements);
    }),
    ...over,
  };
  const setDrag = vi.fn();
  const checkpoint = { current: false };
  const tracked = { current: true };
  const { result } = renderHook(() =>
    useIt({
      depsRef: { current: deps },
      setDrag,
      checkpointPendingRef: checkpoint,
      arrowConnectTrackedRef: tracked,
    }),
  );
  return { on: result.current, deps, setDrag, checkpoint, tracked, elements: () => elements };
}
type Handlers = ReturnType<typeof setup>['on'];

const bent: Partial<ArrowElement> = { arrowStyle: 'curved', curvePoints: [{ dx: 5, dy: 5 }] };
const STARTS: [string, Partial<ArrowElement>, (on: Handlers) => void, string][] = [
  ['its frame', {}, (on) => on.beginArrowTranslate('a', press()), 'arrow-translate'],
  ['an end', {}, (on) => on.beginEndpointDrag('a', 'from', press()), 'arrow-endpoint'],
  [
    'its bow',
    { arrowStyle: 'curved' },
    (on) => on.beginArrowCurveDrag('a', press()),
    'arrow-curve',
  ],
  ['a bend', bent, (on) => on.beginArrowCurvePointDrag('a', 0, press()), 'arrow-curve'],
  ['its line', {}, (on) => on.beginArrowBend('a', linePress()), 'arrow-bend'],
  ['a frame handle', {}, (on) => on.beginArrowScale('a', 'se', press()), 'arrow-scale'],
  [
    'its elbow',
    { arrowStyle: 'angled' },
    (on) => on.beginArrowElbowDrag('a', press()),
    'arrow-elbow',
  ],
  ['its label', { label: 'yes' }, (on) => on.beginArrowLabelDrag('a', press()), 'arrow-label'],
];

describe('a press on an arrow', () => {
  it.each(STARTS)(
    'starts a drag from %s, checkpointed on its first move',
    (_, over, begin, kind) => {
      const s = setup(free(over));
      begin(s.on);
      expect(s.setDrag).toHaveBeenCalledTimes(1);
      expect(s.setDrag.mock.calls[0]![0]).toMatchObject({ kind, arrowId: 'a' });
      expect(s.checkpoint.current).toBe(true);
    },
  );

  it.each(STARTS)(
    'starts nothing from %s when it cannot be edited or a tool takes it',
    (_, over, begin) => {
      const blocked: [Element, Partial<Deps>][] = [
        [free({ ...over, locked: true }), {}],
        [free(over), { isReadOnly: true }],
        [free(over), { layerInertIds: new Set(['a']) }],
        [free(over), { armed: true }],
        [{ ...free(over), id: 'gone' }, {}],
        [{ id: 'a', type: 'sticky', x: 0, y: 0, width: 1, height: 1 }, {}],
      ];
      for (const [arrow, deps] of blocked) {
        const s = setup(arrow, deps);
        begin(s.on);
        expect(s.setDrag).not.toHaveBeenCalled();
        expect(s.checkpoint.current).toBe(false);
      }
    },
  );

  it('takes every press where no tool claims one and every line bends', () => {
    const s = setup(free({ label: 'fixed' }), { armed: true }, useBare);
    s.on.beginArrowBend('a', linePress());
    expect(s.setDrag).toHaveBeenCalledTimes(1);
  });

  it('starts only what the arrow has', () => {
    const pinned = { kind: 'pinned', elementId: 'x', anchor: 'n' } as const;
    const nothing: [Partial<ArrowElement>, (on: Handlers) => void][] = [
      [{ from: pinned }, (on) => on.beginArrowTranslate('a', press())],
      [{ to: pinned }, (on) => on.beginArrowTranslate('a', press())],
      [{ from: pinned }, (on) => on.beginArrowScale('a', 'se', press())],
      [{ to: pinned }, (on) => on.beginArrowScale('a', 'se', press())],
      [{ arrowStyle: 'straight' }, (on) => on.beginArrowCurveDrag('a', press())],
      [{ arrowStyle: 'straight' }, (on) => on.beginArrowElbowDrag('a', press())],
      [{}, (on) => on.beginArrowCurvePointDrag('a', 0, press())],
      [bent, (on) => on.beginArrowCurvePointDrag('a', 3, press())],
      [{ label: 'fixed' }, (on) => on.beginArrowBend('a', linePress())],
      [{}, (on) => on.beginArrowBend('a', linePress(false))],
    ];
    for (const [over, begin] of nothing) {
      const s = setup(free(over));
      begin(s.on);
      expect(s.setDrag).not.toHaveBeenCalled();
    }
  });

  it('grabs a corner where an angled arrow draws it', () => {
    const s = setup(free({ arrowStyle: 'angled', curvePoints: [{ dx: 5, dy: 5 }] }));
    s.on.beginArrowCurvePointDrag('a', 0, press());
    expect(s.setDrag.mock.calls[0]![0]).toMatchObject({
      pointIndex: 0,
      startMidX: 50,
      startMidY: 30,
    });
  });

  it('scales from the box of the drawn line', () => {
    const s = setup();
    s.on.beginArrowScale('a', 'se', press());
    expect(s.setDrag.mock.calls[0]![0]).toMatchObject({
      handle: 'se',
      box: { x: 0, y: 0, width: 100, height: 60 },
    });
  });
});

// docs/specs/008-canvas/arrow-to-arrow.md: Shift on the head forks a branch off the trunk.
describe('a Shift-dragged head', () => {
  it('adds a branch in the trunk’s look and drags its end', () => {
    const look = {
      strokeColor: '#123456',
      strokeWidth: 3,
      strokeStyle: 'dashed',
      penColour: 'red',
    };
    const s = setup({ ...free(), ...look } as Element);
    s.on.beginEndpointDrag('a', 'to', press({ shiftKey: true }));
    const branch = s.elements()[2]!;
    expect(branch).toMatchObject({
      type: 'arrow',
      from: { kind: 'on-arrow', arrowId: 'a', t: 0.7 },
      to: { kind: 'free', x: 100, y: 60 },
      ...look,
    });
    expect(s.deps.setSelectedId).toHaveBeenLastCalledWith(branch.id);
    expect(s.setDrag.mock.calls[0]![0]).toMatchObject({ arrowId: branch.id, end: 'to' });
    expect(s.setDrag).not.toHaveBeenCalledWith(expect.objectContaining({ reposition: true }));
    expect(s.checkpoint.current).toBe(false);
    expect(s.tracked.current).toBe(false);
    expect(track).toHaveBeenCalledWith('Element', 'Added', 'Arrow');
  });

  it('gives a plain trunk’s branch no look of its own, and moves the tail as ever', () => {
    const s = setup();
    s.on.beginEndpointDrag('a', 'to', press({ shiftKey: true }));
    expect(Object.keys(s.elements()[2]!).sort()).toEqual(['from', 'id', 'to', 'type']);
    s.on.beginEndpointDrag('a', 'from', press({ shiftKey: true }));
    expect(s.elements()).toHaveLength(3);
    expect(s.setDrag.mock.calls[1]![0]).toMatchObject({
      arrowId: 'a',
      end: 'from',
      reposition: true,
    });
  });
});

describe('deleteCurvePoint', () => {
  it('drops the point, and straightens the arrow with its last', () => {
    const s = setup(
      free({
        ...bent,
        curvePoints: [
          { dx: 1, dy: 1 },
          { dx: 2, dy: 2 },
        ],
      }),
    );
    s.on.deleteCurvePoint('a', 0);
    expect(s.elements()[0]).toMatchObject({
      curvePoints: [{ dx: 2, dy: 2 }],
      arrowStyle: 'curved',
    });
    s.on.deleteCurvePoint('a', 0);
    expect(s.elements()[0]).toMatchObject({ curvePoints: undefined, arrowStyle: 'straight' });
    expect(s.elements()[1]).toEqual({ ...free(), id: 'other' });
  });

  it('leaves a point that is not there or cannot be edited', () => {
    for (const [arrow, deps] of [
      [free(), {}],
      [free({ ...bent, locked: true }), {}],
      [free(bent), { isReadOnly: true }],
      [free(bent), { layerInertIds: new Set(['a']) }],
      [free(bent), { armed: true }],
    ] as [Element, Partial<Deps>][]) {
      const s = setup(arrow, deps);
      s.on.deleteCurvePoint('a', 0);
      expect(s.deps.commit).not.toHaveBeenCalled();
    }
  });
});
