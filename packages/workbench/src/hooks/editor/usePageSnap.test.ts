// @vitest-environment jsdom

// The view rests on a page (each paged editor's docs/specs/007-editor/pages-mode.md "Getting around the pages"): a pan
// or a zoom letting go glides the view onto a page, and so does any other move once it rests, never while a hand is on
// the canvas, and not while following or presenting. Moved here from livedesign's, livedocuments' and liveknowledge's
// copies (Work Tracker 1590); each editor's usePagesMode.snap.test.ts drives it through its own pages.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench, resetWorkbenchForTests } from '../../bindings';
import { beginCanvasGesture, resetCanvasGesturesForTests } from '../../lib/canvas-gesture';
import { testBindings } from '../../lib/testing/bindings';
import { computeFitBelow } from '../../lib/viewport';
import { createViewportStore, type ViewportStore } from '../../lib/viewport-store';
import {
  FLICK_WINDOW_MS,
  VIEW_REST_MS,
  flickVelocity,
  textHasCaretIn,
  usePageSnap,
} from './usePageSnap';

const SIZE = { width: 1200, height: 800 };
const BAND = { left: 0, right: 1200, top: 0, bottom: 800 };
// Three A4 landscape pages in a row, 80 px apart.
const row = [0, 1, 2].map((i) => ({
  id: `p${i + 1}`,
  rect: { x: i * (1123 + 80), y: 0, width: 1123, height: 794 },
}));
type RowPage = (typeof row)[number];
const fitOf = (pageId: string) => computeFitBelow(SIZE, row.find((p) => p.id === pageId)!.rect, 0);

const track = vi.fn();
const cancelGlide = vi.fn();
const onRestPending = vi.fn();
let glidedTo: string[] = [];

function mount(
  viewport: ViewportStore | undefined,
  opts: {
    on?: boolean;
    suspended?: () => boolean;
    writing?: () => boolean;
    measured?: () => boolean;
  } = {},
) {
  return renderHook(() =>
    usePageSnap<RowPage>({
      on: opts.on ?? true,
      pages: row,
      viewport,
      measure: () => (opts.measured?.() === false ? null : { screen: SIZE, band: BAND }),
      fitOf: (page) => computeFitBelow(SIZE, page.rect, 0),
      glideTo: (frame, pageId) => {
        glidedTo.push(pageId!);
        viewport!.setView(frame);
      },
      cancelGlide,
      suspended: opts.suspended ?? (() => false),
      writing: opts.writing ?? (() => false),
      onRestPending,
    }),
  );
}

// The view at p2's fit, panned `dx` screen px toward the next page.
const pannedFromP2 = (dx: number) => {
  const fit = fitOf('p2');
  return { zoom: fit.zoom, offset: { x: fit.offset.x - dx / fit.zoom, y: fit.offset.y } };
};
const nextFrame = () =>
  act(() => {
    vi.advanceTimersByTime(20);
  });
const rest = () =>
  act(() => {
    vi.advanceTimersByTime(VIEW_REST_MS);
  });
const pointer = (type: string, pointerId = 1) =>
  act(() => {
    window.dispatchEvent(new PointerEvent(type, { pointerId }));
  });
const gesture = (kind: 'pan' | 'zoom') => {
  let end = () => {};
  act(() => {
    end = beginCanvasGesture(kind);
  });
  return () => act(() => end());
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
  resetCanvasGesturesForTests();
  configureWorkbench(testBindings({ track }));
  glidedTo = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  resetWorkbenchForTests();
});

describe('a pan letting go', () => {
  it('turns to the next page after a short pan from a page seen whole', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    const end = gesture('pan');
    expect(cancelGlide).toHaveBeenCalledOnce();
    act(() => viewport.setView(pannedFromP2(300)));
    end();
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p3'));
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'PageSwipe');
    // The glide's own move rests on the page it reached: no further snap.
    rest();
    expect(glidedTo).toEqual(['p3']);
  });

  it('springs back onto the page after a small one', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    const end = gesture('pan');
    act(() => viewport.setView(pannedFromP2(60)));
    // Held still long enough that it is no flick.
    act(() => {
      vi.advanceTimersByTime(FLICK_WINDOW_MS + 20);
    });
    end();
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p2'));
    expect(track).not.toHaveBeenCalled();
  });

  it('keeps only its recent travel however long the pan', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    const end = gesture('pan');
    for (let dx = 1; dx <= 40; dx++) act(() => viewport.setView(pannedFromP2(dx * 8)));
    end();
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p3'));
  });

  it('never snaps while a pointer is still held, then does once the last lifts', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    pointer('pointerdown', 1);
    pointer('pointerdown', 2);
    const end = gesture('pan');
    act(() => viewport.setView(pannedFromP2(300)));
    end();
    nextFrame();
    expect(viewport.get()).toEqual(pannedFromP2(300));
    // One of two lifting, or a pointer it never saw going down, settles nothing.
    pointer('pointerup', 2);
    pointer('pointerup', 9);
    nextFrame();
    expect(viewport.get()).toEqual(pannedFromP2(300));
    pointer('pointercancel', 1);
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p3'));
  });

  it('forgets the pointers held when the window loses them, so the snap is not held off for good', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    pointer('pointerdown', 1);
    const end = gesture('pan');
    act(() => viewport.setView(pannedFromP2(300)));
    end();
    act(() => {
      window.dispatchEvent(new Event('blur'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    // The next move by anything but a hand rests and snaps as usual.
    act(() => viewport.setView(pannedFromP2(310)));
    rest();
    expect(viewport.get()).toEqual(fitOf('p2'));
  });
});

describe('a zoom letting go', () => {
  it('fits the page when zoomed out past it, and never turns the page', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    const end = gesture('zoom');
    act(() => viewport.setView({ ...pannedFromP2(300), zoom: fitOf('p2').zoom / 2 }));
    end();
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p2'));
    expect(track).not.toHaveBeenCalled();
  });
});

describe('a view moved by anything else', () => {
  it('snaps once it has rested, not before, saying while a snap waits', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    mount(viewport);
    act(() => viewport.setView({ zoom: fitOf('p2').zoom / 3, offset: fitOf('p2').offset }));
    expect(onRestPending).toHaveBeenLastCalledWith(true);
    // A second move while it waits restarts the wait without saying so again.
    act(() => viewport.setView({ zoom: fitOf('p2').zoom / 2.9, offset: fitOf('p2').offset }));
    expect(onRestPending).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(VIEW_REST_MS - 10);
    });
    expect(viewport.get().zoom).toBe(fitOf('p2').zoom / 2.9);
    rest();
    expect(viewport.get()).toEqual(fitOf('p2'));
    expect(onRestPending).toHaveBeenCalledWith(false);
  });

  it('calls the waiting snap off when a pointer goes down', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    mount(viewport);
    act(() => viewport.setView(pannedFromP2(300)));
    pointer('pointerdown');
    expect(onRestPending).toHaveBeenLastCalledWith(false);
    rest();
    expect(viewport.get()).toEqual(pannedFromP2(300));
    // Lifting with no gesture owed waits for a rest again.
    pointer('pointerup');
    expect(onRestPending).toHaveBeenLastCalledWith(true);
    rest();
    expect(viewport.get()).toEqual(fitOf('p2'));
  });

  it('leaves the view be while following or presenting', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    mount(viewport, { suspended: () => true });
    const loose = { zoom: fitOf('p2').zoom / 3, offset: fitOf('p2').offset };
    act(() => viewport.setView(loose));
    rest();
    expect(viewport.get()).toEqual(loose);
  });

  it("leaves a view moved for the writing's caret where it is, and a hand still lets go onto a page", () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    let writing = false;
    mount(viewport, { writing: () => writing });
    act(() => viewport.setView(pannedFromP2(250)));
    writing = true;
    // The caret kept in sight: the snap already waiting is called off, and none starts.
    const revealed = pannedFromP2(300);
    act(() => viewport.setView(revealed));
    expect(onRestPending).toHaveBeenLastCalledWith(false);
    rest();
    rest();
    expect(viewport.get()).toEqual(revealed);
    act(() => viewport.setView(fitOf('p2')));
    const end = gesture('pan');
    act(() => viewport.setView(pannedFromP2(60)));
    act(() => {
      vi.advanceTimersByTime(FLICK_WINDOW_MS + 20);
    });
    end();
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p2'));
  });

  it('does nothing while the canvas is not measured', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport, { measured: () => false });
    const end = gesture('pan');
    act(() => viewport.setView(pannedFromP2(300)));
    end();
    nextFrame();
    act(() => viewport.setView(pannedFromP2(320)));
    rest();
    expect(viewport.get()).toEqual(pannedFromP2(320));
  });
});

describe('off', () => {
  it('follows nothing while off or with no viewport', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    mount(viewport, { on: false });
    mount(undefined);
    act(() => viewport.setView(pannedFromP2(300)));
    rest();
    expect(viewport.get()).toEqual(pannedFromP2(300));
    expect(onRestPending).not.toHaveBeenCalled();
  });

  it('stops following once unmounted, calling a waiting snap off', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    const hook = mount(viewport);
    act(() => viewport.setView(pannedFromP2(300)));
    hook.unmount();
    expect(onRestPending).toHaveBeenLastCalledWith(false);
    pointer('pointerdown');
    act(() => viewport.setView(pannedFromP2(310)));
    rest();
    expect(viewport.get()).toEqual(pannedFromP2(310));
  });
});

describe('flickVelocity', () => {
  it('is the speed over the last window, 0 once it had stopped', () => {
    const samples = [
      { t: 0, x: 0 },
      { t: 100, x: -10 },
      { t: 150, x: -60 },
    ];
    expect(flickVelocity(samples, 150)).toBe(-1);
    expect(flickVelocity(samples, 150 + FLICK_WINDOW_MS + 1)).toBe(0);
    expect(flickVelocity([], 0)).toBe(0);
    // Two samples at one moment have no speed.
    expect(
      flickVelocity(
        [
          { t: 10, x: 0 },
          { t: 10, x: 50 },
        ],
        10,
      ),
    ).toBe(0);
  });
});

describe('textHasCaretIn', () => {
  it('reads the caret as in text only for a text field inside the canvas', () => {
    const canvas = document.createElement('main');
    const field = document.createElement('input');
    const button = document.createElement('button');
    canvas.append(field, button);
    const outside = document.createElement('textarea');
    expect(textHasCaretIn(canvas, field)).toBe(true);
    expect(textHasCaretIn(canvas, button)).toBe(false);
    expect(textHasCaretIn(canvas, outside)).toBe(false);
    expect(textHasCaretIn(null, field)).toBe(false);
    expect(textHasCaretIn(canvas, null)).toBe(false);
  });
});
