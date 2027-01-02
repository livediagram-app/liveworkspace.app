// @vitest-environment jsdom
// useSiteScrollBounds when the pages change size under a still view (an Undo that takes a section away): the view
// eases their foot back in reach, the spring alone with no stretch first, and at once under reduced motion.
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ offset: { x: 0, y: 0 }, zoom: 1, reduced: false }));
const setOffset = vi.hoisted(() =>
  vi.fn((o: { x: number; y: number }) => {
    state.offset = o;
  }),
);
const viewport = vi.hoisted(() => ({
  get: () => ({ zoom: state.zoom, offset: state.offset }),
  setOffset,
  subscribe: () => () => undefined,
}));
const held = vi.hoisted(() => ({
  now: null as null | { stage: { start: number; lowestFoot: number } },
}));
const main = vi.hoisted(() => ({ current: null as HTMLElement | null }));

vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ viewport, canvasMainRef: main }),
}));
vi.mock('@liveworkspace/workbench/lib/smooth-zoom', () => ({
  smoothZoomFor: () => ({ running: () => false }),
}));
vi.mock('./site-view', () => ({ topClearance: () => 80, heldStage: () => held.now }));

const { boundsShift, heldReach, useSiteScrollBounds, FOOT_SLACK } =
  await import('./site-scroll-bounds');

let resized: (() => void) | null = null;
let frames: FrameRequestCallback[] = [];
let now = 0;
const flush = (ms = 16) => {
  now += ms;
  const run = frames;
  frames = [];
  for (const f of run) f(now);
};

const rect = (top: number, bottom: number) =>
  ({
    top,
    bottom,
    height: bottom - top,
    left: 0,
    right: 1000,
    width: 1000,
    x: 0,
    y: top,
  }) as DOMRect;

beforeEach(() => {
  state.offset = { x: 0, y: 0 };
  state.reduced = false;
  setOffset.mockClear();
  frames = [];
  now = 0;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resized = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  window.matchMedia = ((q: string) => ({
    matches: state.reduced,
    media: q,
  })) as typeof window.matchMedia;
  const canvas = document.createElement('main');
  canvas.innerHTML = '<div data-site-canvas><div data-site-page="p1"></div></div>';
  canvas.getBoundingClientRect = () => rect(0, 900);
  document.body.append(canvas);
  main.current = canvas;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

// The pages now end `by` px above the lowest their foot may stand (the canvas's bottom less FOOT_SLACK); a larger
// offset draws them lower.
function shorten(by: number) {
  const row = document.querySelector<HTMLElement>('[data-site-page]')!;
  row.getBoundingClientRect = () =>
    rect(-3000 + state.offset.y, 900 - FOOT_SLACK - by + state.offset.y);
}

describe('the pages shrinking under a still view', () => {
  it('eases their foot back in reach', () => {
    renderHook(() => useSiteScrollBounds(true));
    shorten(300);
    resized!();
    flush();
    // The spring's first frame moves only part of the way.
    flush();
    expect(state.offset.y).toBeGreaterThan(0);
    expect(state.offset.y).toBeLessThan(300);
    for (let i = 0; i < 40; i++) flush();
    expect(state.offset.y).toBeCloseTo(300, 6);
  });

  it('moves at once under reduced motion', () => {
    state.reduced = true;
    renderHook(() => useSiteScrollBounds(true));
    shorten(300);
    resized!();
    flush();
    expect(setOffset).toHaveBeenCalledTimes(1);
    expect(state.offset.y).toBeCloseTo(300, 6);
  });
});

describe('the reach of a page that slides through a device', () => {
  afterEach(() => void (held.now = null));

  it('is where it rests under the strip for its start and the screen’s foot for its end, with no slack', () => {
    held.now = { stage: { start: 170, lowestFoot: 820 } };
    const canvas = rect(0, 900);
    const reach = heldReach(canvas, { zoom: 0.5, offset: { x: 0, y: 0 } })!;
    // The row measured starts a band above the page and ends a foot below it.
    expect(reach).toEqual({ highestTop: 170 - 20, lowestFoot: 820 + 80 });
    const pages = (top: number, bottom: number) => ({ top: top - 20, bottom: bottom + 80 });
    expect(boundsShift(pages(170, 3000), canvas, 0, reach)).toBe(0);
    expect(boundsShift(pages(200, 3000), canvas, 0, reach)).toBe(-30);
    expect(boundsShift(pages(-2000, 800), canvas, 0, reach)).toBe(20);
    expect(boundsShift(pages(-2000, 820), canvas, 0, reach)).toBe(0);
    held.now = null;
    expect(heldReach(canvas, { zoom: 1, offset: { x: 0, y: 0 } })).toBeNull();
  });
});
