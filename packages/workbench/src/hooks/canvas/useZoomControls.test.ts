// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SMOOTH_ZOOM_MS, smoothZoomFor } from '../../lib/smooth-zoom';
import { createViewportStore } from '../../lib/viewport-store';
import { useZoomControls } from './useZoomControls';

// The zoom buttons step from the zoom as it is when pressed, and keep their identity across zooms,
// so the chrome holding them does not render for a zoom
// (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas").

describe('useZoomControls', () => {
  it('steps from the current zoom, read when pressed', () => {
    const store = createViewportStore(1);
    const { result } = renderHook(() => useZoomControls(store.setZoom));
    result.current.zoomIn();
    result.current.zoomIn();
    const afterTwo = store.get().zoom;
    result.current.zoomOut();
    expect(afterTwo).toBeGreaterThan(1);
    expect(store.get().zoom).toBeLessThan(afterTwo);
  });

  it('jumps to a preset level, clamped', () => {
    const store = createViewportStore(1);
    const { result } = renderHook(() => useZoomControls(store.setZoom));
    result.current.setZoomTo(0.5);
    expect(store.get().zoom).toBe(0.5);
  });
});

describe('useZoomControls identity', () => {
  it('keeps the same handlers across renders, so what holds them does not render for a zoom', () => {
    const store = createViewportStore(1);
    const { result, rerender } = renderHook(() => useZoomControls(store.setZoom));
    const first = result.current;
    store.setZoom(2);
    rerender();
    expect(result.current).toBe(first);
  });
});

// liveworkspace/docs/specs/011-workbench/smooth-zoom.md: given the store, a press eases to its step.
describe('useZoomControls with the store', () => {
  it('eases to each step, quick presses landing where instant ones did', () => {
    vi.useFakeTimers();
    try {
      const store = createViewportStore(1);
      const setZoom = vi.fn();
      const { result } = renderHook(() => useZoomControls(setZoom, store));
      result.current.zoomIn();
      expect(store.get().zoom).toBe(1);
      result.current.zoomIn();
      expect(smoothZoomFor(store).target()).toBeCloseTo(1.2, 12);
      vi.advanceTimersToNextFrame();
      expect(store.get().zoom).toBeGreaterThan(1);
      expect(store.get().zoom).toBeLessThan(1.2);
      vi.advanceTimersByTime(SMOOTH_ZOOM_MS + 50);
      expect(store.get().zoom).toBeCloseTo(1.2, 12);
      result.current.zoomOut();
      result.current.setZoomTo(0.5);
      vi.advanceTimersByTime(SMOOTH_ZOOM_MS + 50);
      expect(store.get().zoom).toBe(0.5);
      expect(setZoom).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
