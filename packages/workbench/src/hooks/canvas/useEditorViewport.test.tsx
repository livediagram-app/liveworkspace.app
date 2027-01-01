// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSelectionStore } from '../../lib/selection-store';
import type { ViewPose } from '../../lib/viewport-glide';
import { createViewportStore } from '../../lib/viewport-store';
import {
  useCanvasView,
  useCentredView,
  useFitToBounds,
  useScrollIntoView,
  type RevealBand,
} from './useCanvasView';
import { createEditorViewport } from './useEditorViewport';
import { useFittedTab, useRefittedTab } from './useRefittedTab';

vi.mock('../../lib/fit-clear-of-panel', async (original) => ({
  ...(await original<typeof import('../../lib/fit-clear-of-panel')>()),
  onMapShown: (shown: () => void) => {
    mapShown.add(shown);
    return () => mapShown.delete(shown);
  },
}));
const mapShown = new Set<() => void>();

// The view of a canvas and the moves that aim it (docs/specs/008-canvas/canvas-and-palette.md "Canvas"). Each editor
// tests its own binding over its own elements; these cover the parts.

type Box = { id: string; x: number; y: number; width: number; height: number };
const box = (id: string, x: number, y: number, size = 100): Box => ({
  id,
  x,
  y,
  width: size,
  height: size,
});
const tabFitView = vi.fn((_canvas: HTMLElement | null, elements: Box[]): ViewPose | null =>
  elements.length ? { zoom: 0.5, offset: { x: elements.length, y: 0 } } : null,
);
const boundsOf = (els: Box[]) => (els.length ? { x: 0, y: 0, width: 4000, height: 4000 } : null);
const config = { tabFitView, boxToReveal: (el: Box) => (el.id === 'skip' ? null : el), boundsOf };
const useRefitting = createEditorViewport<Box>({ ...config, useTabFit: useRefittedTab });
const usePlain = createEditorViewport<Box>({ ...config, useTabFit: useFittedTab });

const width = window.innerWidth;
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'Date'],
  });
  window.innerWidth = 1200;
});
afterEach(() => {
  vi.useRealTimers();
  window.innerWidth = width;
  document.documentElement.classList.remove('reduce-motion');
});
const settle = (ms = 1000) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

function canvas(w = 400, h = 800) {
  const main = document.createElement('main');
  main.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h }) as DOMRect;
  Object.defineProperty(main, 'offsetWidth', { value: w });
  Object.defineProperty(main, 'offsetHeight', { value: h });
  return main;
}

function setup(useViewport = useRefitting, elements: Box[] = [box('a', 10, 10)], mounted = true) {
  const selection = createSelectionStore();
  const view = renderHook(
    ({ tab }) => useViewport({ activeTab: tab, readSelection: selection.get }),
    { initialProps: { tab: { id: 't', elements } } },
  );
  if (mounted) view.result.current.canvasMainRef.current = canvas();
  const show = (next: Box[], id = 't') => act(() => view.rerender({ tab: { id, elements: next } }));
  return { selection, view, show, api: view.result.current };
}

describe('the view', () => {
  it('opens further out on a phone', () => {
    expect(setup().api.viewport.get().zoom).toBe(1);
    window.innerWidth = 400;
    expect(setup().api.viewport.get().zoom).toBe(0.6);
  });

  it('takes the editor’s own store, handed the selection as it is when read', () => {
    let read = () => createSelectionStore().get();
    const useOwn = createEditorViewport<Box>({
      ...config,
      useTabFit: useFittedTab,
      createStore: (readSelection) => {
        read = readSelection;
        return createViewportStore(3);
      },
    });
    const { api, selection } = setup(useOwn);
    expect(api.viewport.get().zoom).toBe(3);
    act(() => selection.setSelectedId('a'));
    expect(read().selectedId).toBe('a');
  });

  it('reads where the canvas is looking, and nowhere before it mounts', () => {
    const off = setup(useRefitting, [], false).api;
    expect(off.getViewportCenter()).toEqual({ x: 0, y: 0 });
    expect(off.getViewportCanvasRect()).toBeNull();
    const { api } = setup();
    expect(api.getViewportCenter()).toEqual({ x: 200, y: 400 });
    expect(api.getViewportCanvasRect()).toEqual({ x: 0, y: 0, width: 400, height: 800 });
    api.canvasMainRef.current = canvas(0, 0);
    expect(api.getViewportCanvasRect()).toBeNull();
  });
});

describe('scrollIntoView', () => {
  const move = (args: Parameters<ReturnType<typeof useScrollIntoView>>, mounted = true) => {
    const { api } = setup(useRefitting, [], mounted);
    act(() => api.scrollIntoView(...args));
    settle();
    return api.viewport.get();
  };
  const still = { zoom: 1, offset: { x: 0, y: 0 } };

  it('leaves what already shows, and does nothing before the canvas mounts', () => {
    expect(move([100, 300, 50, 50])).toEqual(still);
    expect(move([5000, 300, 50, 50], false)).toEqual(still);
  });

  it('pans the least that shows an element, from every side', () => {
    expect(move([-100, 300, 50, 50]).offset).toEqual({ x: 120, y: 0 });
    expect(move([500, 300, 50, 50]).offset).toEqual({ x: -170, y: 0 });
    expect(move([100, 0, 50, 50]).offset).toEqual({ x: 0, y: 96 });
    expect(move([100, 900, 50, 50]).offset).toEqual({ x: 0, y: -238 });
  });

  it('widens its side band for a margin, up to a quarter of the canvas', () => {
    expect(move([20, 300, 50, 50], true).offset.x).toBe(0);
    expect(move([20, 300, 50, 50, { sideMargin: 60 }]).offset.x).toBe(40);
    expect(move([20, 300, 50, 50, { sideMargin: 900 }]).offset.x).toBe(80);
  });

  it('zooms out for an element too big for the band, and centres it', () => {
    const view = move([0, 0, 1000, 100]);
    expect(view.zoom).toBeCloseTo(0.342);
    // Its middle (500, 50) sits in the middle of the band (200, 404).
    expect(200 + view.zoom * (500 + view.offset.x - 200)).toBeCloseTo(200);
    expect(400 + view.zoom * (50 + view.offset.y - 400)).toBeCloseTo(404);
  });

  it('centres on request, and holds still when it is centred', () => {
    expect(move([0, 300, 50, 50, { center: true }]).offset).toEqual({ x: 175, y: 79 });
    expect(move([175, 379, 50, 50, { center: true }])).toEqual(still);
  });

  it('reveals into the part of the band the editor leaves free', () => {
    const narrow = vi.fn((band: RevealBand) => ({ ...band, left: 200 }));
    expect(move([100, 300, 50, 50, { narrow }]).offset.x).toBe(100);
    expect(narrow).toHaveBeenCalledWith({ left: 20, top: 96, right: 380, bottom: 712 });
  });

  it('ends its band above the on-screen keyboard', () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { offsetTop: 0, height: 450 },
    });
    expect(move([100, 600, 50, 20]).offset.y).toBe(-(620 - (450 - 24)));
    Reflect.deleteProperty(window, 'visualViewport');
  });
});

describe('an element just added', () => {
  const add = (el: Box, over: { wide?: boolean; select?: boolean; ids?: string } = {}) => {
    window.innerWidth = over.wide ? 1200 : 400;
    const { api, selection, show } = setup();
    const before = api.viewport.get().offset;
    if (over.select !== false) act(() => selection.setSelectedId(over.ids ?? el.id));
    show([box('a', 10, 10), el]);
    settle();
    return api.viewport.get().offset !== before;
  };

  it('scrolls into view on a phone once selected', () => {
    expect(add(box('far', 3000, 3000))).toBe(true);
  });

  it('leaves the view on a wide screen, unselected, already there, gone or not one to reveal', () => {
    expect(add(box('far', 3000, 3000), { wide: true })).toBe(false);
    expect(add(box('far', 3000, 3000), { select: false })).toBe(false);
    expect(add(box('far', 3000, 3000), { ids: 'a' })).toBe(false);
    expect(add(box('far', 3000, 3000), { ids: 'elsewhere' })).toBe(false);
    expect(add(box('skip', 3000, 3000))).toBe(false);
  });
});

describe('a fit', () => {
  it('lands on the tab’s view, and does nothing with nothing to fit', () => {
    for (const useViewport of [useRefitting, usePlain]) {
      const { api, show } = setup(useViewport);
      act(() => api.fitToScreen());
      expect(api.viewport.get()).toEqual({ zoom: 0.5, offset: { x: 1, y: 0 } });
      show([]);
      act(() => api.setViewportZoom(2));
      act(() => api.fitToScreen());
      expect(api.viewport.get().zoom).toBe(2);
    }
  });

  const showMap = () => {
    act(() => mapShown.forEach((shown) => shown()));
    settle(50);
  };

  it('fits again when the Map shows up over the view it left', () => {
    const { api } = setup();
    showMap();
    expect(api.viewport.get().zoom).toBe(1);
    act(() => api.fitToScreen());
    tabFitView.mockReturnValueOnce({ zoom: 0.4, offset: { x: 9, y: 9 } });
    showMap();
    expect(api.viewport.get()).toEqual({ zoom: 0.4, offset: { x: 9, y: 9 } });
  });

  it('keeps the view once it moved, the tab changed or gained an element, or no Map moves its fits', () => {
    const later = (change: (s: ReturnType<typeof setup>) => void, useViewport = useRefitting) => {
      const s = setup(useViewport);
      act(() => s.api.fitToScreen());
      change(s);
      const before = tabFitView.mock.calls.length;
      showMap();
      s.view.unmount();
      return tabFitView.mock.calls.length - before;
    };
    expect(later(() => {})).toBe(1);
    expect(later((s) => act(() => s.api.setViewportOffset({ x: 50, y: 0 })))).toBe(0);
    expect(later((s) => s.show([box('a', 10, 10)], 'other'))).toBe(0);
    expect(later((s) => s.show([box('a', 10, 10), box('b', 0, 0)]))).toBe(0);
    expect(later(() => {}, usePlain)).toBe(0);
  });
});

describe('fitToBounds', () => {
  it('frames a rectangle within its limits, and ignores an empty one', () => {
    const { api } = setup();
    act(() => api.fitToBounds({ x: 100, y: 100, w: 100, h: 100 }, { maxZoom: 2, padding: 0 }));
    expect(api.viewport.get()).toEqual({ zoom: 2, offset: { x: 50, y: 250 } });
    act(() => api.fitToBounds({ x: 0, y: 0, w: 0, h: 10 }));
    act(() => api.fitToBounds({ x: 0, y: 0, w: 10, h: 0 }));
    api.canvasMainRef.current = null;
    act(() => api.fitToBounds({ x: 0, y: 0, w: 10, h: 10 }));
    expect(api.viewport.get().zoom).toBe(2);
  });

  it('needs no glide to stop', () => {
    const { result } = renderHook(() => {
      const view = useCanvasView();
      return { view, fit: useFitToBounds(view) };
    });
    result.current.view.canvasMainRef.current = canvas();
    act(() => result.current.fit({ x: 0, y: 0, w: 400, h: 800 }, { padding: 0 }));
    expect(result.current.view.viewport.get().zoom).toBe(1);
  });
});

describe('focusOn', () => {
  const at = { x: 3000, y: 3000, w: 100, h: 100 };

  it('glides to fit an element, then out to everything', () => {
    const { api, show } = setup();
    act(() => api.focusOn(at, 1.5));
    settle(100);
    const mid = api.viewport.get();
    settle();
    const fitted = api.viewport.get();
    expect(mid.zoom).toBeGreaterThan(1);
    expect(mid.zoom).toBeLessThan(1.5);
    expect(fitted.zoom).toBeCloseTo(1.5);
    act(() => api.focusOn(at, 1.5));
    settle();
    expect(api.viewport.get().zoom).toBeCloseTo(0.1);
    // With nothing on the tab there is nothing to go out to.
    act(() => api.focusOn(at, 1.5));
    settle();
    show([]);
    act(() => api.focusOn(at, 1.5));
    settle();
    expect(api.viewport.get().zoom).toBeCloseTo(1.5);
  });

  it('stops for anything else that moves the view: a zoom, a pan, a frame', () => {
    const { api } = setup();
    for (const by of [
      () => api.setViewportZoom(3),
      () => api.setViewportOffset({ x: 7, y: api.viewport.get().offset.y }),
      () => api.setViewportOffset({ x: api.viewport.get().offset.x, y: 7 }),
      () => api.fitToBounds({ x: 0, y: 0, w: 50, h: 50 }),
    ]) {
      act(() => api.focusOn(at, 1.5));
      settle(100);
      act(by);
      const held = api.viewport.get();
      settle();
      expect(api.viewport.get()).toEqual(held);
    }
  });

  it('jumps under reduced motion, and ignores an empty box or no canvas', () => {
    const { api } = setup();
    document.documentElement.classList.add('reduce-motion');
    act(() => api.focusOn(at, 1.5));
    expect(api.viewport.get().zoom).toBeCloseTo(1.5);
    const before = api.viewport.get();
    act(() => api.focusOn({ x: 0, y: 0, w: 0, h: 5 }));
    act(() => api.focusOn({ x: 0, y: 0, w: 5, h: 0 }));
    api.canvasMainRef.current = null;
    act(() => api.focusOn({ x: 0, y: 0, w: 5, h: 5 }));
    expect(api.viewport.get()).toEqual(before);
  });
});

describe('useCentredView', () => {
  it('centres a point at our own zoom, and asks the editor’s rule whether it is', () => {
    const rule = vi.fn(() => true);
    const { result } = renderHook(() => {
      const view = useCanvasView();
      return { view, ...useCentredView(view, rule) };
    });
    const { view, centreOn, isCentredOn } = result.current;
    act(() => centreOn({ x: 5, y: 5 }));
    expect(isCentredOn({ x: 5, y: 5 })).toBe(false);
    view.canvasMainRef.current = canvas();
    act(() => view.setViewportZoom(2));
    act(() => centreOn({ x: 50, y: 60 }));
    expect(view.viewport.get()).toEqual({ zoom: 2, offset: { x: 150, y: 340 } });
    expect(isCentredOn({ x: 50, y: 60 })).toBe(true);
    expect(rule).toHaveBeenCalledWith(
      { size: { width: 400, height: 800 }, pan: { x: 150, y: 340 }, zoom: 2 },
      { x: 50, y: 60 },
    );
  });
});
