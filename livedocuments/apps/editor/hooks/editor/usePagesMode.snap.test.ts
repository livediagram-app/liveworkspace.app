// @vitest-environment jsdom

// The view rests on a page (docs/specs/007-editor/pages-mode.md "Getting around the pages"), through this editor's
// pages: the shared rest snap (@liveworkspace/workbench/hooks/editor/usePageSnap, whose own tests hold its every
// branch) bound by usePagesMode's kit to this editor's measure, frame and caret.

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pagesOf, layOutPages, type Tab } from '@livedocuments/document';
import {
  beginCanvasGesture,
  resetCanvasGesturesForTests,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { computeFitBelow } from '@liveworkspace/workbench/lib/viewport';
import {
  createViewportStore,
  type ViewportStore,
} from '@liveworkspace/workbench/lib/viewport-store';
import { usePagesMode } from './usePagesMode';
import { FLICK_WINDOW_MS, VIEW_REST_MS } from '@liveworkspace/workbench/hooks/editor/usePageSnap';
import { setActiveArticle, type ActiveArticle } from '@/lib/article/article-editor-store';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// Glides land at once, so a test reads where the view ends.
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => true,
}));

const SIZE = { width: 1200, height: 800 };
const tab = {
  id: 't',
  name: 't',
  elements: [],
  pages: [
    { id: 'p1', size: 'slide', orientation: 'landscape' },
    { id: 'p2', size: 'slide', orientation: 'landscape' },
    { id: 'p3', size: 'slide', orientation: 'landscape' },
  ],
} as unknown as Tab;
const row = layOutPages(pagesOf(tab));
const fitOf = (pageId: string) => computeFitBelow(SIZE, row.find((p) => p.id === pageId)!.rect, 0);

function mount(
  viewport: ViewportStore,
  opts: { suspended?: () => boolean; canvas?: HTMLElement; tabLoaded?: boolean } = {},
) {
  const canvas = opts.canvas ?? document.createElement('main');
  Object.defineProperty(canvas, 'offsetWidth', { value: SIZE.width });
  Object.defineProperty(canvas, 'offsetHeight', { value: SIZE.height });
  return renderHook(() =>
    usePagesMode({
      activeTab: tab,
      canEdit: true,
      tabLoaded: opts.tabLoaded ?? false,
      commitTabs: vi.fn(),
      canvasMainRef: { current: canvas },
      setViewportZoom: viewport.setZoom,
      setViewportOffset: viewport.setOffset,
      getViewport: viewport.get,
      clearSelection: vi.fn(),
      toastInfo: vi.fn(),
      viewport,
      ...(opts.suspended ? { snapSuspended: opts.suspended } : {}),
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
});
afterEach(() => vi.useRealTimers());

describe('a pan letting go', () => {
  it('turns to the next page after a short pan from a page seen whole', () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    viewport.setView(fitOf('p2'));
    mount(viewport);
    let end = () => {};
    act(() => {
      end = beginCanvasGesture('pan');
    });
    act(() => viewport.setView(pannedFromP2(300)));
    act(() => end());
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p3'));
  });
});

// docs/specs/007-editor/pages-mode.md "Getting around the pages": the canvas says when the view is at rest.
describe('the view at rest', () => {
  it('is marked once the tab has landed and no snap waits, and unmarked while one does', () => {
    const canvas = document.createElement('main');
    const viewport = createViewportStore(1);
    mount(viewport, { canvas, tabLoaded: true });
    const atRest = () => canvas.hasAttribute('data-view-at-rest');
    expect(atRest()).toBe(false);
    // The landing frame (a frame after the tab loads) moves the view, so a rest's snap waits.
    nextFrame();
    expect(viewport.get().zoom).not.toBe(1);
    expect(atRest()).toBe(false);
    rest();
    expect(atRest()).toBe(true);
    // A move by anything but a hand waits for its snap; a pointer going down calls the snap off.
    act(() => viewport.setView(pannedFromP2(300)));
    expect(atRest()).toBe(false);
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1 }));
    });
    expect(atRest()).toBe(true);
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
    });
    expect(atRest()).toBe(false);
    rest();
    rest();
    expect(viewport.get()).toEqual(fitOf('p2'));
    expect(atRest()).toBe(true);
  });

  it("is marked at once for a view moved for the writing's caret, which never snaps", () => {
    const canvas = document.createElement('main');
    const viewport = createViewportStore(1);
    mount(viewport, { canvas, tabLoaded: true });
    nextFrame();
    rest();
    act(() => viewport.setView(pannedFromP2(300)));
    expect(canvas.hasAttribute('data-view-at-rest')).toBe(false);
    act(() =>
      setActiveArticle({
        handle: { flow: 'f' },
        pageId: 'p2',
        focused: true,
      } as unknown as ActiveArticle),
    );
    act(() => viewport.setView(pannedFromP2(200)));
    expect(canvas.hasAttribute('data-view-at-rest')).toBe(true);
    act(() => setActiveArticle(null));
  });
});

describe('a view moved by anything else', () => {
  it("leaves a view moved for the writing's caret where it is", () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    mount(viewport);
    act(() =>
      setActiveArticle({
        handle: { flow: 'f' },
        pageId: 'p2',
        focused: true,
      } as unknown as ActiveArticle),
    );
    // The caret kept in sight: a short pan toward the next page, as a reveal makes it.
    const revealed = pannedFromP2(300);
    act(() => viewport.setView(revealed));
    rest();
    rest();
    expect(viewport.get()).toEqual(revealed);
    // A hand on the canvas still lets go onto a page.
    act(() => viewport.setView(fitOf('p2')));
    let end = () => {};
    act(() => {
      end = beginCanvasGesture('pan');
    });
    act(() => viewport.setView(pannedFromP2(60)));
    act(() => {
      vi.advanceTimersByTime(FLICK_WINDOW_MS + 20);
    });
    act(() => end());
    nextFrame();
    expect(viewport.get()).toEqual(fitOf('p2'));
    act(() => setActiveArticle(null));
  });
});

describe('text on the canvas with the caret', () => {
  it("leaves a view moved for a label's caret where it is, above a phone's keyboard", () => {
    const viewport = createViewportStore(fitOf('p2').zoom);
    const canvas = document.createElement('main');
    // A label being written on (jsdom has no isContentEditable, so a textarea stands in for it).
    const label = document.createElement('textarea');
    canvas.append(label);
    document.body.append(canvas);
    mount(viewport, { canvas });
    label.focus();
    // The keyboard rose and panned the label into sight: a pan up, off the page's rest.
    const raised = {
      ...fitOf('p2'),
      offset: { ...fitOf('p2').offset, y: fitOf('p2').offset.y - 160 },
    };
    act(() => viewport.setView(raised));
    rest();
    rest();
    expect(viewport.get()).toEqual(raised);
    // Once the writing ends, the view rests on the page again.
    label.blur();
    act(() =>
      viewport.setView({ ...raised, offset: { ...raised.offset, y: raised.offset.y - 1 } }),
    );
    rest();
    expect(viewport.get()).toEqual(fitOf('p2'));
    canvas.remove();
  });
});
