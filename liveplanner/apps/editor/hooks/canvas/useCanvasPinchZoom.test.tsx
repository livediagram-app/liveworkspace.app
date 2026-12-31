// @vitest-environment jsdom
import { describePinchZoom } from '@liveworkspace/editor-suites/pinch-zoom-suite';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { resetCanvasGesturesForTests } from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasPinchZoom } from './useCanvasPinchZoom';
import { maximisePlanElement, releasePlanElement } from '@/hooks/plan/maximised-plan';
import { getSheetZoom, setSheetZoom } from '@/hooks/sheets/sheet-zoom';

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

// docs/specs/026-plan/plan-board.md "Nothing under it moves", docs/specs/029-sheets/sheet.md "Zoom": while a board,
// view or Sheet covers the canvas, no wheel moves the canvas behind it; a Ctrl wheel zooms a covering Sheet's cells.
describe('useCanvasPinchZoom under a covering element', () => {
  afterEach(() => {
    act(() => {
      releasePlanElement('s1');
      setSheetZoom(1);
    });
  });

  it('zooms a maximised Sheet’s cells, never the canvas, and never pans it', () => {
    setup();
    act(() => maximisePlanElement('s1', 'Sheet'));
    wheel({ deltaY: -100, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBe(1);
    expect(getSheetZoom()).toBeGreaterThan(1);
    wheel({ deltaX: 20, deltaY: 40 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: 0 });
  });

  it('leaves the canvas still under a maximised board', () => {
    setup();
    act(() => maximisePlanElement('s1', 'Board'));
    wheel({ deltaY: -100, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBe(1);
    expect(getSheetZoom()).toBe(1);
  });
});
