// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { canvasGestureNow, resetCanvasGesturesForTests } from '../../lib/canvas-gesture';
import { smoothZoomFor } from '../../lib/smooth-zoom';
import { createViewportStore } from '../../lib/viewport-store';
import { ViewportStoreProvider } from './useViewportStore';
import {
  createCanvasPanAndMarquee,
  segmentBounds,
  type PanAndMarqueeDeps,
} from './useCanvasPanAndMarquee';

type Box = { id: string; x: number; y: number; width: number; height: number };
const deps: PanAndMarqueeDeps<Box> = {
  sweptBounds: () => (el) => (el.id === 'none' ? null : el),
  pointerToCanvas: (x, y, rect, zoom) => ({ x: (x - rect.left) / zoom, y: (y - rect.top) / zoom }),
  landsZoomEase: true,
};
const useCanvasPanAndMarquee = createCanvasPanAndMarquee(deps);

// Held Space turns a canvas drag into a pan (docs/specs/008-canvas/canvas-and-palette.md). The pointerdown reads the
// ref; the cursor is rendered from the state, so both must follow the key.
function setup() {
  return renderHook(() =>
    useCanvasPanAndMarquee({
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      elements: [],
      wrapperRef: { current: null },
      onDeselect: vi.fn(),
      onSelectMarquee: vi.fn(),
    }),
  );
}

const key = (type: 'keydown' | 'keyup', target: EventTarget = document.body) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent(type, { code: 'Space', bubbles: true }));
  });

describe('useCanvasPanAndMarquee space-held modifier', () => {
  it('renders held while Space is down, and released on keyup', () => {
    const { result } = setup();
    expect(result.current.spaceHeld).toBe(false);

    key('keydown');
    expect(result.current.spaceHeld).toBe(true);
    expect(result.current.spaceHeldRef.current).toBe(true);

    key('keyup');
    expect(result.current.spaceHeld).toBe(false);
    expect(result.current.spaceHeldRef.current).toBe(false);
  });

  it('ignores Space typed into a text field', () => {
    const { result } = setup();
    const input = document.createElement('input');
    document.body.append(input);
    key('keydown', input);
    expect(result.current.spaceHeld).toBe(false);
    expect(result.current.spaceHeldRef.current).toBe(false);
    input.remove();
  });

  // docs/specs/030-knowledgebase/page-surface.md "No zoom and no panning": outside a drawing zone being edited Space
  // is the page's own (it scrolls), so it is neither held nor taken from the browser.
  it('leaves Space alone where it is not a pan', () => {
    const { result } = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        elements: [],
        wrapperRef: { current: null },
        onDeselect: vi.fn(),
        onSelectMarquee: vi.fn(),
        spacePan: false,
      }),
    );
    const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(result.current.spaceHeld).toBe(false);
    expect(result.current.spaceHeldRef.current).toBe(false);
  });
});

// docs/specs/023-draw-mode/draw-mode.md "Selecting": Shift with Select on a whiteboard always
// drags a selection box that adds to the selection; a Shift-click on an element toggles it.
describe('useCanvasPanAndMarquee additive marquee', () => {
  const square = { id: 'a', type: 'shape', shape: 'square', x: 10, y: 10, width: 20, height: 20 };
  function additive(current: string[] = ['z']) {
    const deps = {
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      elements: [square] as never,
      wrapperRef: {
        current: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }) },
      } as never,
      onDeselect: vi.fn(),
      onSelectMarquee: vi.fn(),
      onShiftSelect: vi.fn(),
      currentSelection: () => new Set(current),
    };
    const hook = renderHook(() => useCanvasPanAndMarquee(deps));
    return { deps, hook };
  }
  const up = (x: number, y: number) =>
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y }));
    });

  it('adds what the box encloses to the selection', () => {
    const { deps, hook } = additive();
    act(() =>
      hook.result.current.setMarquee({
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        additive: true,
      }),
    );
    up(100, 100);
    expect(deps.onSelectMarquee).toHaveBeenCalledWith(new Set(['z', 'a']));
  });

  it('toggles the pressed element on a click, and never deselects', () => {
    const { deps, hook } = additive();
    act(() =>
      hook.result.current.setMarquee({
        startX: 15,
        startY: 15,
        currentX: 15,
        currentY: 15,
        additive: true,
        clickTarget: 'a',
      }),
    );
    up(16, 15);
    expect(deps.onShiftSelect).toHaveBeenCalledWith('a');
    expect(deps.onDeselect).not.toHaveBeenCalled();
  });

  it('keeps the selection on a Shift-click on empty board', () => {
    const { deps, hook } = additive();
    act(() =>
      hook.result.current.setMarquee({
        startX: 300,
        startY: 300,
        currentX: 300,
        currentY: 300,
        additive: true,
      }),
    );
    up(300, 300);
    expect(deps.onDeselect).not.toHaveBeenCalled();
    expect(deps.onShiftSelect).not.toHaveBeenCalled();
  });
});

describe('useCanvasPanAndMarquee sweep', () => {
  const box = (id: string, x: number, y: number, size = 10) => ({
    id,
    x,
    y,
    width: size,
    height: size,
  });
  function sweep(elements: Box[], to: number, zoom = 1) {
    const onSelectMarquee = vi.fn();
    const { result } = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: zoom,
        setViewportOffset: vi.fn(),
        elements,
        wrapperRef: {
          current: { getBoundingClientRect: () => ({ left: 100, top: 100 }) },
        } as never,
        onDeselect: vi.fn(),
        onSelectMarquee,
      }),
    );
    act(() =>
      result.current.setMarquee({ startX: 100, startY: 100, currentX: 100, currentY: 100 }),
    );
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 100 + to, clientY: 100 + to }),
      );
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 100 + to, clientY: 100 + to }));
    });
    return onSelectMarquee.mock.calls[0]![0] as Set<string>;
  }

  it('takes what it holds whole, and nothing it only clips or has no bounds for', () => {
    const swept = sweep(
      [box('in', 5, 5), box('edge', 30, 30), box('clipped', 35, 5), box('none', 1, 1)],
      40,
    );
    expect(swept).toEqual(new Set(['in', 'edge']));
  });

  it('is measured in canvas coords at the zoom in force', () => {
    expect(sweep([box('in', 5, 5), box('out', 15, 15)], 40, 2)).toEqual(new Set(['in']));
  });
});

describe('segmentBounds', () => {
  it('boxes a line drawn either way', () => {
    const bounds = { x: 1, y: 2, width: 4, height: 6 };
    expect(segmentBounds({ x: 1, y: 8 }, { x: 5, y: 2 })).toEqual(bounds);
    expect(segmentBounds({ x: 5, y: 2 }, { x: 1, y: 8 })).toEqual(bounds);
  });
});

describe('useCanvasPanAndMarquee seen at an angle', () => {
  it('pans by what the editor makes of a screen move', () => {
    const setViewportOffset = vi.fn();
    const useTilted = createCanvasPanAndMarquee<Box>({
      ...deps,
      panMove: ({ x, y }) => ({ x: x * 2, y: -y }),
    });
    const { result } = renderHook(() =>
      useTilted({ viewportZoom: 1, setViewportOffset, onDeselect: vi.fn() }),
    );
    act(() =>
      result.current.setPan({
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 1,
        startOffsetY: 1,
        movedRef: { current: false },
      }),
    );
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 10 }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10 }));
    });
    expect(setViewportOffset).toHaveBeenLastCalledWith({ x: 21, y: -9 });
  });
});

// docs/specs/008-canvas/canvas-performance.md: a pan and a marquee are canvas gestures.
describe('useCanvasPanAndMarquee gestures', () => {
  afterEach(() => resetCanvasGesturesForTests());

  it('opens a pan for as long as one is held', () => {
    const { result } = setup();
    act(() =>
      result.current.setPan({
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 0,
        startOffsetY: 0,
        movedRef: { current: false },
      }),
    );
    expect(canvasGestureNow()).toBe('pan');
    act(() => result.current.setPan(null));
    expect(canvasGestureNow()).toBe('idle');
  });

  it('opens one marquee however often the box moves', () => {
    const { result } = setup();
    act(() => result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    expect(canvasGestureNow()).toBe('marquee');
    act(() => result.current.setMarquee((m) => (m ? { ...m, currentX: 40 } : m)));
    act(() => result.current.setMarquee(null));
    expect(canvasGestureNow()).toBe('idle');
  });

  it('closes an open gesture on unmount', () => {
    const { result, unmount } = setup();
    act(() => result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    unmount();
    expect(canvasGestureNow()).toBe('idle');
  });
});

// A press that never moved is a tap: it runs the pan's own tap when it has one (livediagram's docs/specs/002-project-scope/not-in-livediagram.md
// "Walking"), and otherwise deselects. A pinch is never a tap.
describe('useCanvasPanAndMarquee tap', () => {
  function tapSetup(pinching = false) {
    const onDeselect = vi.fn();
    const onTap = vi.fn();
    const view = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        elements: [],
        wrapperRef: { current: null },
        onDeselect,
        onSelectMarquee: vi.fn(),
        isPinchingRef: { current: pinching },
      }),
    );
    const begin = (withTap: boolean) =>
      act(() =>
        view.result.current.setPan({
          startClientX: 10,
          startClientY: 10,
          startOffsetX: 0,
          startOffsetY: 0,
          movedRef: { current: false },
          ...(withTap ? { onTap } : {}),
        }),
      );
    const pointer = (type: string, x = 10) =>
      act(() => {
        window.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: 10 }));
      });
    return { begin, pointer, onDeselect, onTap };
  }

  it('runs the tap instead of deselecting', () => {
    const t = tapSetup();
    t.begin(true);
    t.pointer('pointerup');
    expect(t.onTap).toHaveBeenCalledTimes(1);
    expect(t.onDeselect).not.toHaveBeenCalled();
  });

  it('deselects on a tap with no tap of its own', () => {
    const t = tapSetup();
    t.begin(false);
    t.pointer('pointerup');
    expect(t.onDeselect).toHaveBeenCalledTimes(1);
  });

  it('is no tap once the press moved', () => {
    const t = tapSetup();
    t.begin(true);
    t.pointer('pointermove', 60);
    t.pointer('pointerup', 60);
    expect(t.onTap).not.toHaveBeenCalled();
  });

  it('is no tap once a second finger made it a pinch', () => {
    const t = tapSetup(true);
    t.begin(true);
    t.pointer('pointermove', 11);
    t.pointer('pointerup', 11);
    expect(t.onTap).not.toHaveBeenCalled();
    expect(t.onDeselect).not.toHaveBeenCalled();
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Marquee box-select" and "Hold Space": a gesture the system takes back
// (pointercancel, no pointerup) ends there, rather than following a pointer with no button held and landing on the
// next release.
describe('useCanvasPanAndMarquee pointercancel', () => {
  const square = { id: 'a', type: 'shape', shape: 'square', x: 10, y: 10, width: 20, height: 20 };
  const deps = () => ({
    viewportZoom: 1,
    setViewportOffset: vi.fn(),
    elements: [square] as never,
    wrapperRef: {
      current: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }) },
    } as never,
    onDeselect: vi.fn(),
    onSelectMarquee: vi.fn(),
  });
  const pointer = (type: string, x: number, y = x) =>
    act(() => {
      window.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y }));
    });

  it('ends a marquee with the selection as it was', () => {
    const d = deps();
    const hook = renderHook(() => useCanvasPanAndMarquee(d));
    act(() => hook.result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    pointer('pointermove', 100);
    pointer('pointercancel', 100);
    expect(hook.result.current.marquee).toBe(false);
    pointer('pointerup', 200);
    expect(d.onSelectMarquee).not.toHaveBeenCalled();
    expect(d.onDeselect).not.toHaveBeenCalled();
  });

  it('stops a pan where it got to, with no tap, and stops following the pointer', () => {
    const d = deps();
    const onTap = vi.fn();
    const hook = renderHook(() => useCanvasPanAndMarquee(d));
    act(() =>
      hook.result.current.setPan({
        startClientX: 10,
        startClientY: 10,
        startOffsetX: 0,
        startOffsetY: 0,
        movedRef: { current: false },
        onTap,
      }),
    );
    pointer('pointermove', 12);
    pointer('pointercancel', 12);
    expect(hook.result.current.pan).toBeNull();
    expect(d.setViewportOffset).toHaveBeenLastCalledWith({ x: 2, y: 2 });
    const calls = d.setViewportOffset.mock.calls.length;
    pointer('pointermove', 80);
    pointer('pointerup', 80);
    expect(d.setViewportOffset).toHaveBeenCalledTimes(calls);
    expect(onTap).not.toHaveBeenCalled();
    expect(d.onDeselect).not.toHaveBeenCalled();
  });
});

// liveworkspace/docs/specs/011-workbench/smooth-zoom.md: a drag straight after a mouse notch starts from the landed step.
describe('useCanvasPanAndMarquee after an eased zoom', () => {
  it('lands the ease and starts the pan from the landed view', () => {
    vi.useFakeTimers();
    try {
      const store = createViewportStore(1);
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(ViewportStoreProvider, { store, children });
      const { result } = renderHook(
        () =>
          useCanvasPanAndMarquee({
            viewportZoom: store.get().zoom,
            setViewportOffset: vi.fn(),
            elements: [],
            wrapperRef: { current: null },
            onDeselect: vi.fn(),
            onSelectMarquee: vi.fn(),
          }),
        { wrapper },
      );
      // A notch about a point 100 px right of the centre, one frame in.
      smoothZoomFor(store).zoomTo(2, { x: 100, y: 0 });
      vi.advanceTimersToNextFrame();
      const before = store.get().offset;
      act(() =>
        result.current.setPan({
          startClientX: 0,
          startClientY: 0,
          startOffsetX: before.x,
          startOffsetY: before.y,
          movedRef: { current: false },
        }),
      );
      expect(store.get().zoom).toBe(2);
      expect(smoothZoomFor(store).running()).toBe(false);
      // The landed view: 100 * (1 / 2 - 1) = -50.
      expect(result.current.pan?.startOffsetX).toBeCloseTo(-50, 9);
      expect(result.current.pan?.startOffsetY).toBeCloseTo(0, 9);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a pan alone with nothing easing, and clears it', () => {
    const store = createViewportStore(1);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(ViewportStoreProvider, { store, children });
    const { result } = renderHook(
      () =>
        useCanvasPanAndMarquee({
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          elements: [],
          wrapperRef: { current: null },
          onDeselect: vi.fn(),
          onSelectMarquee: vi.fn(),
        }),
      { wrapper },
    );
    act(() =>
      result.current.setPan({
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 7,
        startOffsetY: 8,
        movedRef: { current: false },
      }),
    );
    expect(result.current.pan?.startOffsetX).toBe(7);
    act(() => result.current.setPan(null));
    expect(result.current.pan).toBeNull();
  });

  it('starts the pan where it was asked to in an editor that lands no ease', () => {
    const store = createViewportStore(1);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(ViewportStoreProvider, { store, children });
    const usePlain = createCanvasPanAndMarquee<Box>({ ...deps, landsZoomEase: false });
    const { result } = renderHook(
      () => usePlain({ viewportZoom: 1, setViewportOffset: vi.fn(), onDeselect: vi.fn() }),
      { wrapper },
    );
    smoothZoomFor(store).zoomTo(2, { x: 100, y: 0 });
    act(() =>
      result.current.setPan({
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 7,
        startOffsetY: 8,
        movedRef: { current: false },
      }),
    );
    expect(result.current.pan?.startOffsetX).toBe(7);
    expect(smoothZoomFor(store).running()).toBe(true);
  });
});

// A pinch takes over from the press its first finger began: docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)".
describe('useCanvasPanAndMarquee under a pinch', () => {
  function pinchSetup() {
    const isPinchingRef = { current: false };
    const deps = {
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      elements: [],
      wrapperRef: {
        current: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }) },
      } as never,
      onDeselect: vi.fn(),
      onSelectMarquee: vi.fn(),
      isPinchingRef,
    };
    const { result } = renderHook(() => useCanvasPanAndMarquee(deps));
    const pointer = (type: string, x: number) =>
      act(() => {
        window.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: x }));
      });
    return { deps, result, pointer, isPinchingRef };
  }

  it('ends a pan, which never writes its old view over the pinch', () => {
    const { deps, result, pointer, isPinchingRef } = pinchSetup();
    act(() =>
      result.current.setPan({
        startClientX: 10,
        startClientY: 10,
        startOffsetX: 0,
        startOffsetY: 0,
        movedRef: { current: false },
      }),
    );
    pointer('pointermove', 30);
    isPinchingRef.current = true;
    pointer('pointermove', 60);
    deps.setViewportOffset.mockClear();
    // One finger lifts and the other moves on before it does.
    isPinchingRef.current = false;
    pointer('pointermove', 80);
    pointer('pointerup', 80);
    expect(deps.setViewportOffset).not.toHaveBeenCalled();
    expect(deps.onDeselect).not.toHaveBeenCalled();
    expect(result.current.pan).toBeNull();
  });

  it('ends a marquee with the selection as it was', () => {
    const { deps, result, pointer, isPinchingRef } = pinchSetup();
    act(() => result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    isPinchingRef.current = true;
    pointer('pointermove', 60);
    pointer('pointerup', 60);
    expect(deps.onSelectMarquee).not.toHaveBeenCalled();
    expect(deps.onDeselect).not.toHaveBeenCalled();
    expect(result.current.marquee).toBe(false);
  });
});

// A gesture is its own pointer's: another finger resting on a panel, or taken back by the system, leaves it be.
describe('useCanvasPanAndMarquee and another pointer', () => {
  function twoPointers() {
    const setViewportOffset = vi.fn();
    const onSelectMarquee = vi.fn();
    const deps = {
      viewportZoom: 1,
      setViewportOffset,
      elements: [],
      wrapperRef: {
        current: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }) },
      } as never,
      onDeselect: vi.fn(),
      onSelectMarquee,
    };
    const { result } = renderHook(() => useCanvasPanAndMarquee(deps as never));
    // A move lands on the next animation frame, so each event waits for one.
    const pointer = (type: string, pointerId: number, at: number) =>
      act(async () => {
        window.dispatchEvent(
          Object.assign(new Event(type), { pointerId, clientX: at, clientY: at }),
        );
        await new Promise((done) => requestAnimationFrame(done));
      });
    return { result, pointer, setViewportOffset, onSelectMarquee };
  }
  const OTHERS = ['pointermove', 'pointerup', 'pointercancel'];

  it('keeps a pan', async () => {
    const { result, pointer, setViewportOffset } = twoPointers();
    act(() =>
      result.current.setPan({
        pointerId: 1,
        startClientX: 10,
        startClientY: 10,
        startOffsetX: 0,
        startOffsetY: 0,
        movedRef: { current: false },
      }),
    );
    for (const type of OTHERS) {
      await pointer(type, 2, 200);
      expect(result.current.pan, type).not.toBeNull();
    }
    expect(setViewportOffset).not.toHaveBeenCalled();
    await pointer('pointermove', 1, 30);
    expect(setViewportOffset).toHaveBeenCalled();
    await pointer('pointercancel', 1, 30);
    expect(result.current.pan).toBeNull();
  });

  it('keeps a marquee', async () => {
    const { result, pointer } = twoPointers();
    act(() =>
      result.current.setMarquee({ pointerId: 1, startX: 0, startY: 0, currentX: 0, currentY: 0 }),
    );
    for (const type of OTHERS) {
      await pointer(type, 2, 200);
      expect(result.current.marqueeStore.get(), type).toMatchObject({ currentX: 0, currentY: 0 });
    }
    await pointer('pointermove', 1, 30);
    expect(result.current.marqueeStore.get()).toMatchObject({ currentX: 30, currentY: 30 });
    await pointer('pointercancel', 1, 30);
    expect(result.current.marqueeStore.get()).toBeNull();
  });
});

// docs/specs/008-canvas/avatar-mode.md "Walking": a pan follows only the pointer that started it, so a thumb on the
// walk stick neither drags the view nor ends the pan.
describe('useCanvasPanAndMarquee own pointer', () => {
  it('pans by its own pointer only, and only its release ends it', () => {
    const setViewportOffset = vi.fn();
    const onTap = vi.fn();
    const view = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: 1,
        setViewportOffset,
        elements: [],
        wrapperRef: { current: null },
        onDeselect: vi.fn(),
        onSelectMarquee: vi.fn(),
      }),
    );
    act(() =>
      view.result.current.setPan({
        startClientX: 10,
        startClientY: 10,
        startOffsetX: 0,
        startOffsetY: 0,
        movedRef: { current: false },
        onTap,
        pointerId: 1,
      }),
    );
    const pointer = (type: string, pointerId: number, x: number) =>
      act(() => {
        window.dispatchEvent(
          Object.assign(new Event(type), { pointerId, clientX: x, clientY: 10 }),
        );
      });
    pointer('pointermove', 2, 200);
    pointer('pointerup', 2, 200);
    expect(view.result.current.pan).not.toBeNull();
    expect(setViewportOffset).not.toHaveBeenCalled();
    pointer('pointerup', 1, 10);
    expect(view.result.current.pan).toBeNull();
    expect(onTap).toHaveBeenCalledTimes(1);
  });
});

// A site has nothing to sweep up, so a sweep lets go of the selection as a plain press does.
describe('useCanvasPanAndMarquee marquee release', () => {
  it('deselects however far it swept', () => {
    const onDeselect = vi.fn();
    const { result } = renderHook(() =>
      useCanvasPanAndMarquee({ viewportZoom: 1, setViewportOffset: vi.fn(), onDeselect }),
    );
    act(() => result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 200, clientY: 200 }));
    });
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(result.current.marquee).toBe(false);
  });
});
