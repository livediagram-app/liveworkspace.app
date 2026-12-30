// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canvasGestureNow,
  resetCanvasGesturesForTests,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// Held Space turns a canvas drag into a pan (docs/specs/008-canvas/canvas-and-palette.md). The pointerdown reads
// the ref.
function setup() {
  return renderHook(() =>
    useCanvasPanAndMarquee({
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onDeselect: vi.fn(),
    }),
  );
}

const key = (type: 'keydown' | 'keyup', target: EventTarget = document.body) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent(type, { code: 'Space', bubbles: true }));
  });

describe('useCanvasPanAndMarquee space-held modifier', () => {
  it('is held while Space is down, and released on keyup', () => {
    const { result } = setup();

    key('keydown');
    expect(result.current.spaceHeldRef.current).toBe(true);

    key('keyup');
    expect(result.current.spaceHeldRef.current).toBe(false);
  });

  it('ignores Space typed into a text field', () => {
    const { result } = setup();
    const input = document.createElement('input');
    document.body.append(input);
    key('keydown', input);
    expect(result.current.spaceHeldRef.current).toBe(false);
    input.remove();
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

// A press that never moved is a tap: it runs the pan's own tap when it has one, and otherwise
// deselects. A pinch is never a tap.
describe('useCanvasPanAndMarquee tap', () => {
  function tapSetup(pinching = false) {
    const onDeselect = vi.fn();
    const onTap = vi.fn();
    const view = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        onDeselect,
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
  const deps = () => ({
    viewportZoom: 1,
    setViewportOffset: vi.fn(),
    onDeselect: vi.fn(),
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

// A pinch takes over from the press its first finger began: docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)".
describe('useCanvasPanAndMarquee under a pinch', () => {
  function pinchSetup() {
    const isPinchingRef = { current: false };
    const deps = {
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onDeselect: vi.fn(),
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
    expect(deps.onDeselect).not.toHaveBeenCalled();
    expect(result.current.marquee).toBe(false);
  });
});

// A gesture is its own pointer's: another finger resting on a panel, or taken back by the system, leaves it be.
describe('useCanvasPanAndMarquee and another pointer', () => {
  function twoPointers() {
    const setViewportOffset = vi.fn();
    const deps = {
      viewportZoom: 1,
      setViewportOffset,
      onDeselect: vi.fn(),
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
    return { result, pointer, setViewportOffset };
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
