// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import {
  followedPan,
  useFollowMe,
  type RemoteViewport,
} from '@liveworkspace/workbench/hooks/collab/useFollowMe';
import { createPlanViewStore, planScrollerIn, scrollForPan, viewOfScroll } from './plan-view';

// docs/specs/012-collaboration/follow-me-viewport.md "Wire": on a covered tab the view is the page's scroll.

// A scrolling page: its scroll clamped to its content, as a browser's is.
function page(size: { width: number; height: number }, content: { width: number; height: number }) {
  let left = 0;
  let top = 0;
  const el = {
    clientWidth: size.width,
    clientHeight: size.height,
    scrollWidth: content.width,
    scrollHeight: content.height,
    get scrollLeft() {
      return left;
    },
    set scrollLeft(v: number) {
      left = Math.max(0, Math.min(content.width - size.width, v));
    },
    get scrollTop() {
      return top;
    },
    set scrollTop(v: number) {
      top = Math.max(0, Math.min(content.height - size.height, v));
    },
  };
  return el as unknown as HTMLElement;
}

function setup(
  kind = 'board',
  el: HTMLElement | null = page({ width: 800, height: 600 }, { width: 3000, height: 2000 }),
) {
  const canvas = createViewportStore(1);
  const scrolls = new Set<(target: EventTarget | null) => void>();
  const frames: (() => void)[] = [];
  let active = 't1';
  let scroller: HTMLElement | null = el;
  let sheetZoom = 1;
  const zoomListeners = new Set<() => void>();
  const kinds: Record<string, string> = { t1: kind, t2: 'board', g: 'general' };
  const store = createPlanViewStore({
    canvas,
    activeTabId: () => active,
    kindOf: (id) => kinds[id],
    scroller: () => scroller,
    canvasSize: () => ({ width: 1000, height: 700 }),
    sheetZoom: {
      get: () => sheetZoom,
      set: (z) => {
        sheetZoom = z;
        zoomListeners.forEach((l) => l());
      },
      subscribe: (l) => {
        zoomListeners.add(l);
        return () => zoomListeners.delete(l);
      },
    },
    nextFrame: (run) => frames.push(run),
    listenScroll: (l) => {
      scrolls.add(l);
      return () => scrolls.delete(l);
    },
  });
  return {
    store,
    canvas,
    scroll: (target: HTMLElement | null) => scrolls.forEach((l) => l(target)),
    // The frames waiting now, once each (one a frame waits on runs on the next call).
    runFrames: () => {
      for (const run of frames.splice(0)) run();
    },
    setActive: (id: string) => {
      active = id;
    },
    setScroller: (next: HTMLElement | null) => {
      scroller = next;
    },
    get sheetZoom() {
      return sheetZoom;
    },
  };
}

describe('the plan view (lib/plan-view.ts)', () => {
  it('reads a page as minus its scroll, at zoom 1 on a board', () => {
    const el = page({ width: 800, height: 600 }, { width: 3000, height: 2000 });
    el.scrollLeft = 400;
    el.scrollTop = 120;
    expect(viewOfScroll(el, 1)).toEqual({ zoom: 1, offset: { x: -400, y: -120 } });
    const { store } = setup('board', el);
    expect(store.get()).toEqual({ zoom: 1, offset: { x: -400, y: -120 } });
    expect(store.size()).toEqual({ width: 800, height: 600 });
  });

  it('asks a page for no scroll before its start or past its end', () => {
    const el = page({ width: 800, height: 600 }, { width: 1000, height: 900 });
    expect(scrollForPan(el, { x: 50, y: 10 })).toEqual({ left: 0, top: 0 });
    expect(scrollForPan(el, { x: -5000, y: -5000 })).toEqual({ left: 200, top: 300 });
    expect(scrollForPan(el, { x: -150, y: -40 })).toEqual({ left: 150, top: 40 });
  });

  it("writes a followed view to the page and reports the view asked for while the page can't go that far", () => {
    const el = page({ width: 800, height: 600 }, { width: 1000, height: 900 });
    const { store } = setup('board', el);
    store.setView({ zoom: 1, offset: { x: -900, y: -100 } });
    expect(el.scrollLeft).toBe(200);
    expect(el.scrollTop).toBe(100);
    // Clamped at its end, the page still stands where the view put it: no scroll of ours.
    expect(store.get()).toEqual({ zoom: 1, offset: { x: -900, y: -100 } });
    el.scrollLeft = 50;
    expect(store.get()).toEqual({ zoom: 1, offset: { x: -50, y: -100 } });
  });

  it("mirrors a Sheet's zoom", () => {
    const s = setup('sheet');
    s.store.setView({ zoom: 1.5, offset: { x: -10, y: -20 } });
    expect(s.sheetZoom).toBe(1.5);
    expect(s.store.get()).toEqual({ zoom: 1.5, offset: { x: -10, y: -20 } });
  });

  it('leaves a tab nothing covers to the canvas', () => {
    const s = setup('general');
    s.store.setView({ zoom: 2, offset: { x: 30, y: 40 } });
    expect(s.canvas.get()).toEqual({ zoom: 2, offset: { x: 30, y: 40 } });
    expect(s.store.get()).toEqual({ zoom: 2, offset: { x: 30, y: 40 } });
    expect(s.store.size()).toEqual({ width: 1000, height: 700 });
  });

  it('hears a scroll of its own page only', () => {
    const el = page({ width: 800, height: 600 }, { width: 3000, height: 2000 });
    const s = setup('board', el);
    const listener = vi.fn();
    s.store.subscribe(listener);
    s.scroll(page({ width: 1, height: 1 }, { width: 1, height: 1 }));
    expect(listener).not.toHaveBeenCalled();
    s.scroll(el);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('holds a view for a tab being switched to until it is on screen and drawn', () => {
    const s = setup('board', null);
    s.store.aim('t2');
    s.store.setView({ zoom: 1, offset: { x: -300, y: 0 } });
    // Waiting, it is the view, so a follow never reads the wait as a move.
    expect(s.store.get().offset).toEqual({ x: -300, y: 0 });
    s.runFrames();
    const el = page({ width: 800, height: 600 }, { width: 3000, height: 2000 });
    s.setActive('t2');
    s.setScroller(el);
    s.runFrames();
    expect(el.scrollLeft).toBe(300);
  });

  it('finds the page of the tab on screen, not a board in a Dashboard slot', () => {
    document.body.innerHTML = `
      <main>
        <div data-dashboard><div data-plan-scroller id="dash"><div data-plan-body id="slot"></div></div></div>
      </main>`;
    expect(planScrollerIn(document.querySelector('main'))?.id).toBe('dash');
    document.body.innerHTML = `<main><div data-fill-tab-board><div data-plan-body id="board"></div></div></main>`;
    expect(planScrollerIn(document.querySelector('main'))?.id).toBe('board');
    expect(planScrollerIn(null)).toBeNull();
  });
});

// The spec's own test: a board's scroll followed, and broken by the follower's own scroll.
describe("following a board's scroll", () => {
  it("scrolls to the presenter's board, keeps their centre, and lets go when the follower scrolls", () => {
    const el = page({ width: 600, height: 600 }, { width: 4000, height: 2000 });
    const s = setup('board', el);
    const remote = createStateStore<Map<string, RemoteViewport>>(new Map());
    const { result } = renderHook(() =>
      useFollowMe({
        remoteViewports: remote,
        livePresenceIds: ['alex'],
        activeId: 't1',
        viewport: s.store,
        onFollowTab: () => {},
        onNotice: () => {},
        readCanvasSize: () => s.store.size(),
      }),
    );
    act(() => result.current.startFollowing('alex'));
    const seen = {
      tabId: 't1',
      pan: { x: -1000, y: -200 },
      zoom: 1,
      size: { width: 800, height: 600 },
    };
    act(() => remote.set(new Map([['alex', seen]])));
    // Alex sees 1000..1800 across, centred on 1400; a 600 px page shows 1100..1700, the same middle.
    expect(followedPan(seen, { width: 600, height: 600 })).toEqual({ x: -1100, y: -200 });
    expect(el.scrollLeft).toBe(1100);
    expect(el.scrollTop).toBe(200);
    // The page's own scroll event for that write changes nothing.
    act(() => s.scroll(el));
    expect(result.current.followingId).toBe('alex');
    // A scroll of the follower's own ends it.
    act(() => {
      el.scrollTop = 500;
      s.scroll(el);
    });
    expect(result.current.followingId).toBeNull();
  });
});
