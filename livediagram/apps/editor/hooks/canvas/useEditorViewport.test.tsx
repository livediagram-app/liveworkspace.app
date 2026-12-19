// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element, type Tab } from '@livediagram/document';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { PHONE_TEMPLATE_MIN_ZOOM } from '@/lib/tab-opening-view';
import {
  landedStarterRoot,
  markStarterLanded,
  starterSelection,
  takeLandedStarter,
} from '@/lib/starter-landing';
import { useEditorViewport } from './useEditorViewport';

// On a phone, an element just added (and selected by the add) scrolls into view. The selection is read
// from the store when the board changes (docs/specs/008-canvas/blueprints/selection-store.md).

const tabOf = (elements: Element[]) => ({ id: 't', name: 'T', elements }) as unknown as Tab;
const width = window.innerWidth;
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'Date'],
  });
});
afterEach(() => {
  vi.useRealTimers();
  window.innerWidth = width;
});

function setup() {
  window.innerWidth = 400;
  const selection = createSelectionStore();
  const near = createShape('square', 10, 10);
  const view = renderHook(
    ({ tab }) => useEditorViewport({ activeTab: tab, readSelection: selection.get }),
    { initialProps: { tab: tabOf([near]) } },
  );
  const main = document.createElement('main');
  main.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 }) as DOMRect;
  (view.result.current.canvasMainRef as { current: HTMLElement | null }).current = main;
  return { selection, near, view };
}

describe('useEditorViewport scrolling a new element into view', () => {
  it('scrolls to an added element that the add selected', () => {
    const { selection, near, view } = setup();
    const before = view.result.current.viewport.get().offset;
    const far = createShape('square', 3000, 3000);

    act(() => {
      selection.setSelectedId(far.id);
      view.rerender({ tab: tabOf([near, far]) });
    });

    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(view.result.current.viewport.get().offset).not.toEqual(before);
  });

  it('leaves the view alone for an added element that is not selected', () => {
    const { near, view } = setup();
    const before = view.result.current.viewport.get().offset;

    act(() => view.rerender({ tab: tabOf([near, createShape('square', 3000, 3000)]) }));

    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(view.result.current.viewport.get().offset).toEqual(before);
  });
});

// A structure's starter (Work Tracker 1978): once it lands, the whole of it is brought into view, on any screen,
// panning, and zooming out only when it cannot fit.
describe('useEditorViewport bringing a landed starter into view', () => {
  // Where a canvas box is on screen in the 400 x 800 test canvas, at the view's zoom and offset.
  const onScreen = (
    view: ReturnType<typeof setup>['view'],
    b: { x: number; y: number; width: number; height: number },
  ) => {
    const { zoom: z, offset } = view.result.current.viewport.get();
    const sx = (x: number) => z * (x + offset.x) + 200 * (1 - z);
    const sy = (y: number) => z * (y + offset.y) + 400 * (1 - z);
    return { left: sx(b.x), right: sx(b.x + b.width), top: sy(b.y), bottom: sy(b.y + b.height) };
  };
  const land = (
    view: ReturnType<typeof setup>['view'],
    selection: ReturnType<typeof setup>['selection'],
    els: Element[],
    kept: Element[],
  ) => {
    markStarterLanded(els);
    // Selected whole, as it lands (Work Tracker 1984).
    act(() => {
      selection.setSelection(starterSelection(els));
      view.rerender({ tab: tabOf([...kept, ...els]) });
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
  };

  it('pans a phone so every node of a starter wider than the screen shows, zooming out to fit it', () => {
    const { selection, near, view } = setup();
    // An org chart's row of reports: 3 x 220 wide, wider than the 400px phone at any zoom near 1.
    const root = { ...createShape('mind-node', 120, 100), width: 220, height: 64 };
    const reports = [0, 1, 2].map((i) => ({
      ...createShape('mind-node', -120 + i * 260, 260),
      width: 220,
      height: 64,
    }));
    land(view, selection, [root, ...reports], [near]);
    for (const node of [root, ...reports]) {
      const at = onScreen(view, node);
      expect(at.left, node.id).toBeGreaterThanOrEqual(0);
      expect(at.right, node.id).toBeLessThanOrEqual(400);
      expect(at.top, node.id).toBeGreaterThanOrEqual(0);
      expect(at.bottom, node.id).toBeLessThanOrEqual(800);
    }
  });

  it('brings a starter into view on a wide screen too, where a lone new element is left alone', () => {
    const { selection, near, view } = setup();
    window.innerWidth = 1440;
    const before = view.result.current.viewport.get().offset;
    const root = createShape('mind-node', 100, 100);
    const child = createShape('mind-node', 900, 100);
    land(view, selection, [root, child], [near]);
    expect(view.result.current.viewport.get().offset).not.toEqual(before);
    expect(onScreen(view, child).right).toBeLessThanOrEqual(400);
  });

  it('leaves the view alone for a new multi-selection that is no starter (a paste)', () => {
    const { selection, near, view } = setup();
    window.innerWidth = 1440;
    const before = view.result.current.viewport.get().offset;
    const a = createShape('square', 3000, 3000);
    const b = createShape('square', 3200, 3000);
    act(() => {
      selection.setSelection({ selectedId: null, multiSelectedIds: new Set([a.id, b.id]) });
      view.rerender({ tab: tabOf([near, a, b]) });
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(view.result.current.viewport.get().offset).toEqual(before);
  });

  it('selects a starter whole, and one element as itself', () => {
    expect(starterSelection([{ id: 'root' }, { id: 'child' }])).toEqual({
      selectedId: null,
      multiSelectedIds: new Set(['root', 'child']),
    });
    expect(starterSelection([{ id: 'only' }])).toEqual({
      selectedId: 'only',
      multiSelectedIds: new Set(),
    });
  });

  it('names the waiting starter by its first node until it is taken', () => {
    markStarterLanded([{ id: 'root' }, { id: 'child' }]);
    expect(landedStarterRoot()).toBe('root');
    takeLandedStarter('root');
    expect(landedStarterRoot()).toBeNull();
  });

  it('reads the mark once, and only for the starter it names', () => {
    markStarterLanded([{ id: 'root' }, { id: 'child' }]);
    expect(takeLandedStarter('other')).toBeNull();
    expect([...takeLandedStarter('root')!]).toEqual(['root', 'child']);
    expect(takeLandedStarter('root')).toBeNull();
    expect(markStarterLanded(null)).toBeNull();
    expect(takeLandedStarter('root')).toBeNull();
  });
});

// docs/specs/008-canvas/canvas-performance.md "A pan or zoom renders the canvas, not the editor".
describe('useEditorViewport view', () => {
  it('never renders its host for a zoom or a pan, and reads the newest view', () => {
    const selection = createSelectionStore();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useEditorViewport({ activeTab: tabOf([]), readSelection: selection.get });
    });
    const before = renders;

    act(() => result.current.setViewportZoom(2));
    act(() => result.current.setViewportOffset({ x: 30, y: -10 }));

    expect(renders).toBe(before);
    expect(result.current.viewport.get()).toEqual({ zoom: 2, offset: { x: 30, y: -10 } });
    expect(result.current.zoomRef.current).toBe(2);
    expect(result.current.viewportOffsetRef.current).toEqual({ x: 30, y: -10 });
  });
});

// docs/specs/007-editor/editor-app.md "The keyboard never hides the caret": what is revealed stays above a phone's on-screen keyboard
// too, which shrinks the visual viewport and leaves the canvas as it was.
describe('useEditorViewport revealing above the on-screen keyboard', () => {
  const reveal = (keyboard: number) => {
    const { view } = setup();
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { offsetTop: 0, height: 800 - keyboard },
    });
    const { zoom: z, offset: off } = view.result.current.viewport.get();
    // A caret at screen y 600: inside the canvas's band (it ends at 800 - 88), under a 350 px keyboard.
    const cy = (600 - 400 * (1 - z)) / z - off.y;
    const cx = (200 - 200 * (1 - z)) / z - off.x;
    act(() => view.result.current.scrollIntoView(cx, cy, 2 / z, 20 / z));
    act(() => {
      vi.advanceTimersByTime(800);
    });
    const after = view.result.current.viewport.get();
    Reflect.deleteProperty(window, 'visualViewport');
    return { before: off.y, after: after.offset.y, z: after.zoom };
  };

  it('leaves a caret the keyboard does not cover where it is', () => {
    const r = reveal(0);
    expect(r.after).toBe(r.before);
  });

  it('pans a caret under the keyboard up above it', () => {
    const r = reveal(350);
    // The caret's foot (620) lands 24 px above the keyboard's top (450).
    expect(r.after).toBeCloseTo(r.before - (620 - (450 - 24)) / r.z, 0);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "On a phone the opening view focuses on the main element": the landing
// view focuses on a phone, while an explicit Fit stays fit-all.
describe('useEditorViewport landing on a tab', () => {
  const matchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = matchMedia;
  });
  const wideTab = () => {
    const els: Element[] = [];
    for (let i = 0; i < 6; i += 1) els.push(createShape('square', i * 600, 0));
    return els;
  };
  const mount = (phone: boolean) => {
    window.matchMedia = ((q: string) => ({ matches: phone, media: q })) as typeof window.matchMedia;
    const selection = createSelectionStore();
    const view = renderHook(() =>
      useEditorViewport({ activeTab: tabOf(wideTab()), readSelection: selection.get }),
    );
    const main = document.createElement('main');
    main.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 }) as DOMRect;
    (view.result.current.canvasMainRef as { current: HTMLElement | null }).current = main;
    return view.result;
  };

  it('focuses at a readable zoom on a phone, and Fit still fits everything', () => {
    const result = mount(true);
    act(() => result.current.landOnTab());
    expect(result.current.viewport.get().zoom).toBeGreaterThanOrEqual(0.6);
    act(() => result.current.fitToScreen());
    expect(result.current.viewport.get().zoom).toBeLessThan(0.6);
  });

  it('lands on Fit to Screen off a phone', () => {
    const result = mount(false);
    act(() => result.current.landOnTab());
    const landed = result.current.viewport.get();
    act(() => result.current.fitToScreen());
    expect(result.current.viewport.get()).toEqual(landed);
    act(() => result.current.landOnTemplate());
    expect(result.current.viewport.get()).toEqual(landed);
  });

  // "On a phone a template opens fitted" (Work Tracker 1787): too wide to read fitted, so it opens title first.
  it("lands a template on a phone at the template's floor, its top-left corner in view", () => {
    const result = mount(true);
    act(() => result.current.landOnTemplate());
    expect(result.current.viewport.get().zoom).toBe(PHONE_TEMPLATE_MIN_ZOOM);
    act(() => result.current.landOnTab());
    expect(result.current.viewport.get().zoom).toBe(0.6);
  });
});
