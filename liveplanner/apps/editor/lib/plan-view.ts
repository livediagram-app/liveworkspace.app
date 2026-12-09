// The view a Follow reads and writes on a plan (docs/specs/012-collaboration/follow-me-viewport.md "Wire"). A plan's
// tabs are mostly pages laid over the canvas (a Board, Sheet, Dashboard or Form tab covers it, CanvasCover), so "where
// someone is looking" there is how far that page is scrolled, not the canvas's pan, which nobody can move. This store
// answers as the canvas's own viewport store does (`ViewportStore`), so the shared useFollowMe reads and writes a
// board's scroll exactly as it does a canvas's pan: `offset` is minus the page's scroll (a pan of -400 shows content
// from 400 px in), and `zoom` is a Sheet's zoom (1 on every other page). The centre-keeping maths a follower on another
// screen size needs (followedPan) then holds unchanged, in the page's own layout px.
import type { View, ViewportStore } from '@liveworkspace/workbench/lib/viewport-store';

/** The page on a covered tab that scrolls: the board filling its tab, the Sheet, the Dashboard or the form. */
export const PLAN_SCROLLER_SELECTOR = [
  '[data-fill-tab-board] [data-plan-body]',
  '[data-fill-tab-board] [data-sheet-grid]',
  '[data-dashboard] [data-plan-scroller]',
  '[data-form-page] [data-plan-scroller]',
].join(', ');

/** A tab kind whose page covers the canvas: its view is the page's scroll. */
export function coversCanvas(kind: string | undefined): boolean {
  return kind === 'board' || kind === 'sheet' || kind === 'dashboard' || kind === 'form';
}

/** The covered tab's scrolling page under `root` (the editor's canvas), or null before it is drawn. */
export function planScrollerIn(root: ParentNode | null | undefined): HTMLElement | null {
  return root?.querySelector<HTMLElement>(PLAN_SCROLLER_SELECTOR) ?? null;
}

type Scroller = Pick<
  HTMLElement,
  'scrollLeft' | 'scrollTop' | 'scrollWidth' | 'scrollHeight' | 'clientWidth' | 'clientHeight'
>;

/** The scroll a pan asks of a page, as the page will take it: never before its start, never past its end. */
export function scrollForPan(el: Scroller, pan: { x: number; y: number }) {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(Math.max(0, max), v));
  return {
    left: clamp(-pan.x, el.scrollWidth - el.clientWidth),
    top: clamp(-pan.y, el.scrollHeight - el.clientHeight),
  };
}

/** A page's view: minus its scroll, at `zoom`. */
export function viewOfScroll(el: Scroller, zoom: number): View {
  return { zoom, offset: { x: -el.scrollLeft, y: -el.scrollTop } };
}

export type PlanViewDeps = {
  /** The canvas's own view, for a tab nothing covers. */
  canvas: ViewportStore;
  /** The tab on screen. */
  activeTabId: () => string;
  /** A tab's kind, by id (undefined: no such tab). */
  kindOf: (tabId: string) => string | undefined;
  /** The covered tab's page, if drawn. */
  scroller: () => HTMLElement | null;
  /** The canvas's size, for a tab nothing covers. */
  canvasSize: () => { width: number; height: number } | null;
  /** A Sheet's zoom (hooks/sheets/sheet-zoom.ts), the one page with a zoom of its own. */
  sheetZoom: {
    get: () => number;
    set: (zoom: number) => void;
    subscribe: (l: () => void) => () => void;
  };
  /** Wait a frame (requestAnimationFrame), for a page still being drawn. */
  nextFrame?: (run: () => void) => void;
  /** Listen to scrolls anywhere below the document (a scroll does not bubble: a capture listener hears it). */
  listenScroll?: (listener: (target: EventTarget | null) => void) => () => void;
};

/** How many frames a view waits for its page to be drawn (a lazily loaded Sheet), about two seconds. */
export const PLAN_VIEW_WAIT_FRAMES = 120;

export type PlanViewStore = ViewportStore & {
  /** The next view is for this tab, which is being switched to: it waits until the tab is on screen. */
  aim: (tabId: string) => void;
  /** The view's size, its page's or the canvas's, in the same px as `offset`. */
  size: () => { width: number; height: number } | null;
};

const defaultFrame = (run: () => void) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 16);
};

const defaultListenScroll = (listener: (target: EventTarget | null) => void) => {
  if (typeof document === 'undefined') return () => {};
  const onScroll = (e: Event) => listener(e.target);
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => document.removeEventListener('scroll', onScroll, { capture: true });
};

const sameView = (a: View, b: View) =>
  a.zoom === b.zoom && a.offset.x === b.offset.x && a.offset.y === b.offset.y;

export function createPlanViewStore(deps: PlanViewDeps): PlanViewStore {
  const nextFrame = deps.nextFrame ?? defaultFrame;
  const listenScroll = deps.listenScroll ?? defaultListenScroll;
  // The tab a view is aimed at while it is switched to.
  let aimed: string | null = null;
  // A view asked for whose page is not drawn yet; reported as the view until it is applied, so a follow never reads
  // the wait as the person moving.
  let pending: View | null = null;
  let waiting = 0;
  // The view last written to a page, and the scroll the page took for it (clamped at its ends): while the page still
  // stands there, the view asked for is the view, so a short board on a tall screen is not read as a scroll of ours.
  let written: { view: View; left: number; top: number; zoom: number; el: HTMLElement } | null =
    null;
  let last: View | null = null;

  const tabNow = () => aimed ?? deps.activeTabId();
  const covered = () => coversCanvas(deps.kindOf(tabNow()));
  const zoomNow = () => (deps.kindOf(tabNow()) === 'sheet' ? deps.sheetZoom.get() : 1);

  const read = (): View => {
    if (!covered()) return deps.canvas.get();
    if (pending) return pending;
    const el = deps.scroller();
    if (!el) return { zoom: zoomNow(), offset: { x: 0, y: 0 } };
    const zoom = zoomNow();
    if (
      written &&
      written.el === el &&
      written.left === el.scrollLeft &&
      written.top === el.scrollTop &&
      written.zoom === zoom
    ) {
      return written.view;
    }
    return viewOfScroll(el, zoom);
  };

  const get = (): View => {
    const view = read();
    // One object while the view stands, as a store's snapshot should be.
    if (last && sameView(last, view)) return last;
    last = view;
    return view;
  };

  const writePage = (el: HTMLElement, view: View) => {
    if (deps.kindOf(tabNow()) === 'sheet') deps.sheetZoom.set(view.zoom);
    const { left, top } = scrollForPan(el, view.offset);
    el.scrollLeft = left;
    el.scrollTop = top;
    written = { view, left: el.scrollLeft, top: el.scrollTop, zoom: zoomNow(), el };
  };

  // Apply what waits once its tab is on screen and its page drawn; give up after PLAN_VIEW_WAIT_FRAMES.
  const settle = () => {
    if (!pending) return;
    const ready = aimed === null || deps.activeTabId() === aimed;
    const el = ready && covered() ? deps.scroller() : null;
    if (ready && (!covered() || el)) {
      const view = pending;
      pending = null;
      aimed = null;
      if (el) writePage(el, view);
      else deps.canvas.setView(view);
      return;
    }
    if (++waiting > PLAN_VIEW_WAIT_FRAMES) {
      pending = null;
      aimed = null;
      return;
    }
    nextFrame(settle);
  };

  const setView = (view: View) => {
    const switching = aimed !== null && deps.activeTabId() !== aimed;
    const el = covered() ? deps.scroller() : null;
    if (!switching && !covered()) {
      aimed = null;
      deps.canvas.setView(view);
      return;
    }
    if (!switching && el) {
      aimed = null;
      pending = null;
      writePage(el, view);
      return;
    }
    const restart = pending === null;
    pending = view;
    if (restart) {
      waiting = 0;
      nextFrame(settle);
    }
  };

  return {
    get,
    subscribe(listener) {
      const stopCanvas = deps.canvas.subscribe(listener);
      const stopZoom = deps.sheetZoom.subscribe(() => {
        if (covered()) listener();
      });
      const stopScroll = listenScroll((target) => {
        if (covered() && target !== null && target === deps.scroller()) listener();
      });
      return () => {
        stopCanvas();
        stopZoom();
        stopScroll();
      };
    },
    setView,
    setZoom(next) {
      const now = get();
      setView({ ...now, zoom: typeof next === 'function' ? next(now.zoom) : next });
    },
    setOffset(next) {
      const now = get();
      setView({ ...now, offset: typeof next === 'function' ? next(now.offset) : next });
    },
    aim(tabId) {
      aimed = tabId === deps.activeTabId() ? null : tabId;
    },
    size() {
      if (!covered()) return deps.canvasSize();
      const el = deps.scroller();
      return el && el.clientWidth > 0 && el.clientHeight > 0
        ? { width: el.clientWidth, height: el.clientHeight }
        : null;
    },
  };
}
