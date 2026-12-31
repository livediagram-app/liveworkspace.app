// @vitest-environment jsdom
import { describePinchZoom } from '@liveworkspace/editor-suites/pinch-zoom-suite';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { resetCanvasGesturesForTests } from '@liveworkspace/workbench/lib/canvas-gesture';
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

const wheel = (init: WheelEventInit) =>
  act(() => {
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
  });

// docs/specs/007-editor/flashcards.md "Getting around a stack": a stack has no row to pan along.
describe('useCanvasPinchZoom on a stack', () => {
  it('pans up and down only, a sideways or Shift wheel moving nothing sideways; Ctrl still zooms', () => {
    viewport = createViewportStore(1);
    renderHook(() =>
      useCanvasPinchZoom({ canvasMainRef: { current: canvas }, viewport, stacked: () => true }),
    );
    wheel({ deltaX: 30, deltaY: 10 });
    wheel({ deltaX: 50, deltaY: 0, shiftKey: true });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: -10 });
    wheel({ deltaY: -40, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBeGreaterThan(1);
  });
});
