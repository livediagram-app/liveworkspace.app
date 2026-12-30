// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/viewport-glide', () => ({
  glideViewport: vi.fn(() => vi.fn()),
}));

import { track } from '@/lib/telemetry';
import { glideViewport } from '@liveworkspace/workbench/lib/viewport-glide';
import {
  createViewportStore,
  type ViewportStore,
} from '@liveworkspace/workbench/lib/viewport-store';
import { useDoubleTapZoom } from './useDoubleTapZoom';

// The hook glides the view to lib/double-tap-zoom's answers (docs/specs/008-canvas/canvas-and-palette.md
// "Double-tap to zoom"): in on the canvas, out to its opening view on the next double-tap, and counts each.

const main = () => {
  const node = document.createElement('main');
  Object.defineProperty(node, 'offsetWidth', { value: 400 });
  Object.defineProperty(node, 'offsetHeight', { value: 800 });
  return { current: node };
};

// Each glide lands at once, as the store would under a finished glide.
function landGlides(store: ViewportStore) {
  vi.mocked(glideViewport).mockImplementation((_from, to, set) => {
    set.zoom(to.zoom);
    set.offset(to.offset);
    return vi.fn();
  });
  return store;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.restoreAllMocks());

describe('useDoubleTapZoom: the canvas', () => {
  it('glides from the view now to the tapped point centred at the next zoom, and counts it', () => {
    const store = createViewportStore(0.6);
    const { result } = renderHook(() => useDoubleTapZoom(main(), store, 't1'));
    result.current({ x: 500, y: 100 });
    expect(glideViewport).toHaveBeenCalledWith(
      { zoom: 0.6, offset: { x: 0, y: 0 } },
      { zoom: 1.2, offset: { x: -300, y: 300 } },
      { zoom: store.setZoom, offset: store.setOffset },
    );
    expect(track).toHaveBeenCalledWith('Canvas', 'Zoomed', 'DoubleTap');
  });

  it('goes back to the opening view on the next double-tap, then zooms in again on the one after', () => {
    const store = landGlides(createViewportStore(0.6));
    const { result } = renderHook(() => useDoubleTapZoom(main(), store, 't1'));
    result.current({ x: 0, y: 0 });
    expect(store.get().zoom).toBe(1.2);
    result.current({ x: 0, y: 0 });
    expect(store.get()).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
    expect(track).toHaveBeenLastCalledWith('Canvas', 'Zoomed', 'DoubleTapFit');
    result.current({ x: 0, y: 0 });
    expect(store.get().zoom).toBe(2);
    expect(track).toHaveBeenLastCalledWith('Canvas', 'Zoomed', 'DoubleTap');
  });

  it('zooms in again when the view has been pinched back out to the fit', () => {
    const store = landGlides(createViewportStore(0.6));
    const { result } = renderHook(() => useDoubleTapZoom(main(), store, 't1'));
    result.current({ x: 0, y: 0 });
    store.setZoom(0.3);
    result.current({ x: 0, y: 0 });
    expect(store.get().zoom).toBe(1);
  });

  it('starts afresh on a new tab', () => {
    const store = landGlides(createViewportStore(0.6));
    const { result, rerender } = renderHook(({ t }) => useDoubleTapZoom(main(), store, t), {
      initialProps: { t: 't1' },
    });
    result.current({ x: 0, y: 0 });
    rerender({ t: 't2' });
    result.current({ x: 0, y: 0 });
    expect(store.get().zoom).toBe(2.4);
  });

  it('stops a running glide before starting the next, and when the canvas goes', () => {
    const stops = [vi.fn(), vi.fn()];
    vi.mocked(glideViewport).mockReturnValueOnce(stops[0]!).mockReturnValueOnce(stops[1]!);
    const { result, unmount } = renderHook(() =>
      useDoubleTapZoom(main(), createViewportStore(1), 't1'),
    );
    result.current({ x: 0, y: 0 });
    result.current({ x: 0, y: 0 });
    expect(stops[0]).toHaveBeenCalledTimes(1);
    unmount();
    expect(stops[1]).toHaveBeenCalledTimes(1);
  });

  it('does nothing before the canvas is mounted', () => {
    const { result } = renderHook(() =>
      useDoubleTapZoom({ current: null }, createViewportStore(1), 't1'),
    );
    result.current({ x: 0, y: 0 });
    expect(glideViewport).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
});
