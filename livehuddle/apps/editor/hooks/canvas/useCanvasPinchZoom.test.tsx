// @vitest-environment jsdom
import { describePinchZoom } from '@liveworkspace/editor-suites/pinch-zoom-suite';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import {
  canvasGestureNow,
  resetCanvasGesturesForTests,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasPinchZoom } from './useCanvasPinchZoom';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

describePinchZoom({ useCanvasPinchZoom });

// docs/specs/008-canvas/canvas-performance.md: a wheel pan or zoom is a canvas gesture that ends
// WHEEL_SETTLE_MS after the last wheel event; a touch pinch is a zoom from start to end.

let canvas: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  canvas = document.createElement('main');
  document.body.append(canvas);
});

afterEach(() => {
  vi.useRealTimers();
  canvas.remove();
  resetCanvasGesturesForTests();
});

let viewport = createViewportStore(1);

function setup() {
  viewport = createViewportStore(1);
  return renderHook(() => useCanvasPinchZoom({ canvasMainRef: { current: canvas }, viewport }));
}

const wheel = (init: WheelEventInit) =>
  act(() => {
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
  });

// docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)": a two-finger pinch zooms about the
// fingers and follows them as they move, changing the view at most once a frame.
const touch = (type: string, points: [number, number][]) =>
  act(() => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const touches = points.map(([clientX, clientY]) => ({ clientX, clientY }));
    Object.defineProperty(e, 'touches', { value: touches });
    canvas.dispatchEvent(e);
  });

// docs/specs/008-canvas/avatar-mode.md "The camera": in Avatar mode the wheel and the pinch zoom about the character.
describe('useCanvasPinchZoom zoom anchor', () => {
  // The wrapper's centre sits at (200, 100); the character stands on screen at (300, 150).
  beforeEach(() => {
    canvas.getBoundingClientRect = vi.fn(
      () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect,
    );
  });
  const anchored = () => {
    viewport = createViewportStore(1);
    return renderHook(() =>
      useCanvasPinchZoom({
        canvasMainRef: { current: canvas },
        viewport,
        zoomAnchor: () => ({ x: 300, y: 150 }),
      }),
    );
  };
  // The canvas point under the anchor, before and after, must match.
  const under = () => {
    const { zoom, offset } = viewport.get();
    return { x: (300 - 200) / zoom - offset.x, y: (150 - 100) / zoom - offset.y };
  };

  it('holds the anchor still on a Ctrl-wheel, wherever the pointer is', () => {
    anchored();
    const before = under();
    wheel({ deltaY: -40, ctrlKey: true, clientX: 10, clientY: 10 });
    expect(viewport.get().zoom).toBeGreaterThan(1);
    expect(under().x).toBeCloseTo(before.x);
    expect(under().y).toBeCloseTo(before.y);
  });

  it('eases a plain mouse notch about the character while walking, holding it still every frame', () => {
    anchored();
    const before = under();
    act(() => {
      const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 });
      Object.defineProperty(e, 'wheelDeltaY', { value: 120 });
      canvas.dispatchEvent(e);
    });
    expect(viewport.get().zoom).toBe(1);
    for (let i = 0; i < 20; i++) {
      act(() => {
        vi.advanceTimersToNextFrame();
      });
      expect(under().x).toBeCloseTo(before.x, 9);
      expect(under().y).toBeCloseTo(before.y, 9);
    }
    expect(viewport.get().zoom).toBeCloseTo(Math.exp(0.2), 12);
  });

  it('holds the anchor still through a pinch, and the fingers moving together never pan', () => {
    anchored();
    const before = under();
    touch('touchstart', [
      [50, 50],
      [150, 50],
    ]);
    touch('touchmove', [
      [0, 90],
      [200, 90],
    ]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(viewport.get().zoom).toBe(2);
    expect(under().x).toBeCloseTo(before.x);
    expect(under().y).toBeCloseTo(before.y);
  });
});

// docs/specs/008-canvas/avatar-mode.md "Walking": a thumb on the walk stick is the stick's, so two fingers beside it
// still pinch, and one beside it never does.
describe('useCanvasPinchZoom beside the walk stick', () => {
  let stick: HTMLElement;
  beforeEach(() => {
    canvas.getBoundingClientRect = vi.fn(
      () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect,
    );
    stick = document.createElement('div');
    stick.setAttribute('data-walk-stick', '');
    canvas.append(stick);
  });
  type Finger = { x: number; y: number; on?: Element };
  const fingers = (
    type: string,
    points: Finger[],
    from: EventTarget = canvas,
    changed: Finger[] = [],
  ) =>
    act(() => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const list = (ps: Finger[]) =>
        ps.map(({ x, y, on }) => ({ clientX: x, clientY: y, target: on ?? canvas }));
      Object.defineProperty(e, 'touches', { value: list(points) });
      Object.defineProperty(e, 'changedTouches', { value: list(changed) });
      from.dispatchEvent(e);
    });

  it('pinches with two fingers while a thumb holds the stick, and keeps on once it lifts', () => {
    setup();
    const thumb = { x: 40, y: 180, on: stick };
    fingers('touchstart', [thumb, { x: 250, y: 100 }, { x: 350, y: 100 }]);
    fingers('touchmove', [thumb, { x: 200, y: 100 }, { x: 400, y: 100 }]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(viewport.get().zoom).toBe(2);
    expect(canvasGestureNow()).toBe('zoom');
    fingers(
      'touchend',
      [
        { x: 200, y: 100 },
        { x: 400, y: 100 },
      ],
      stick,
      [thumb],
    );
    expect(canvasGestureNow()).toBe('zoom');
    fingers('touchend', [{ x: 200, y: 100 }], canvas, [{ x: 400, y: 100 }]);
    expect(canvasGestureNow()).toBe('idle');
  });

  it('never pinches with one finger beside the stick, nor with a finger landing on it', () => {
    setup();
    fingers('touchstart', [
      { x: 40, y: 180, on: stick },
      { x: 250, y: 100 },
    ]);
    expect(canvasGestureNow()).toBe('idle');
    fingers(
      'touchstart',
      [
        { x: 250, y: 100 },
        { x: 350, y: 100 },
        { x: 40, y: 180, on: stick },
      ],
      stick,
    );
    expect(canvasGestureNow()).toBe('idle');
  });
});
