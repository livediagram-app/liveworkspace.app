// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canvasGestureNow, resetCanvasGesturesForTests } from './canvas-gesture';
import {
  SMOOTH_ZOOM_MS,
  createSmoothZoom,
  easeOutCubic,
  isMouseWheel,
  smoothZoomFor,
  viewAt,
  wheelZoom,
  zoomBetween,
  zoomSmoothly,
  type SmoothZoomOptions,
} from './smooth-zoom';
import { createViewportStore, type View, type ViewportStore } from './viewport-store';

// liveworkspace/docs/specs/011-workbench/smooth-zoom.md

afterEach(() => {
  resetCanvasGesturesForTests();
});

describe('isMouseWheel', () => {
  it('takes line and page scrolls for a wheel (Firefox)', () => {
    expect(isMouseWheel({ deltaMode: 1, deltaX: 0, deltaY: 3 })).toBe(true);
    expect(isMouseWheel({ deltaMode: 2, deltaX: 0, deltaY: 1 })).toBe(true);
  });
  it('takes a notch of 120 on the legacy field for a wheel (Chromium, Safari)', () => {
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 100, wheelDeltaY: -120 })).toBe(true);
    expect(
      isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: -4.000244140625, wheelDeltaY: 120 }),
    ).toBe(true);
  });
  it("takes Chromium's notch on a scaled screen for a wheel (200%, 150%)", () => {
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: -50, wheelDeltaY: 60 })).toBe(true);
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 66.66667, wheelDeltaY: -80 })).toBe(
      true,
    );
    // The same ratio on a small step may be a trackpad's: unsure, so not a wheel.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: -10, wheelDeltaY: 12 })).toBe(false);
    // Another ratio is not a notch.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: -50, wheelDeltaY: 90 })).toBe(false);
  });
  it('never takes a trackpad for a wheel', () => {
    // A trackpad's legacy delta is -3x its pixel one, even when that lands on a notch.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 40, wheelDeltaY: -120 })).toBe(false);
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 7, wheelDeltaY: -21 })).toBe(false);
    // It moves sideways too.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 2, deltaY: 100, wheelDeltaY: -120 })).toBe(false);
    // Unsure: no legacy field.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 100 })).toBe(false);
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 0, wheelDeltaY: 0 })).toBe(false);
  });
});

describe('wheelZoom', () => {
  it('asks for the same step as before: e to the minus deltaY over 200', () => {
    expect(wheelZoom({ deltaMode: 0, deltaX: 0, deltaY: -100 }).factor).toBeCloseTo(
      Math.exp(0.5),
      12,
    );
    expect(wheelZoom({ deltaMode: 0, deltaX: 0, deltaY: 40 }).factor).toBeCloseTo(
      Math.exp(-0.2),
      12,
    );
  });

  it('counts a line scroll in pixels', () => {
    expect(wheelZoom({ deltaMode: 1, deltaX: 0, deltaY: 3 }).factor).toBeCloseTo(
      Math.exp(-0.5),
      12,
    );
    expect(wheelZoom({ deltaMode: 2, deltaX: 0, deltaY: 1 }).factor).toBeCloseTo(Math.exp(-4), 12);
  });

  it('calls a mouse notch a notch and a trackpad pinch not', () => {
    expect(wheelZoom({ deltaMode: 0, deltaX: 0, deltaY: -100, wheelDeltaY: 120 }).notch).toBe(true);
    expect(wheelZoom({ deltaMode: 0, deltaX: 0, deltaY: -3.5, wheelDeltaY: 10.5 }).notch).toBe(
      false,
    );
    expect(wheelZoom({ deltaMode: 0, deltaX: 0, deltaY: -40 }).notch).toBe(false);
  });

  it('reads deltaY before deltaMode, so Firefox keeps reporting pixels', () => {
    const order: string[] = [];
    const e = {
      get deltaY() {
        order.push('deltaY');
        return -100;
      },
      get deltaMode() {
        order.push('deltaMode');
        return 0;
      },
      deltaX: 0,
    };
    wheelZoom(e);
    expect(order.indexOf('deltaY')).toBeLessThan(order.indexOf('deltaMode'));
  });
});

describe('the ease', () => {
  it('eases out from the old zoom to the new one, landing exactly on it', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    // Ease-out: past half way at the half-way time.
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(zoomBetween(1, 1.65, 0)).toBe(1);
    expect(zoomBetween(1, 1.65, 1)).toBe(1.65);
    expect(zoomBetween(1, 1.65, 2)).toBe(1.65);
    const mid = zoomBetween(1, 2, 0.5);
    expect(mid).toBeGreaterThan(1);
    expect(mid).toBeLessThan(2);
  });

  it('feels the same zooming in and out: log scale', () => {
    const t = 0.3;
    expect(zoomBetween(1, 2, t) * zoomBetween(1, 0.5, t)).toBeCloseTo(1, 12);
  });

  it('keeps the canvas point at the anchor still at any zoom', () => {
    const from: View = { zoom: 1.2, offset: { x: 30, y: -10 } };
    const anchor = { x: 150, y: -80 };
    const pointUnder = (v: View) => ({
      x: anchor.x / v.zoom - v.offset.x,
      y: anchor.y / v.zoom - v.offset.y,
    });
    for (const z of [0.1, 0.7, 1.2, 2.5, 5]) {
      const p = pointUnder(viewAt(from, anchor, z));
      expect(p.x).toBeCloseTo(pointUnder(from).x, 10);
      expect(p.y).toBeCloseTo(pointUnder(from).y, 10);
    }
    // The centre keeps the offset as it is.
    expect(viewAt(from, { x: 0, y: 0 }, 3).offset).toEqual(from.offset);
  });
});

// A clock and frames driven by hand.
function harness(store: ViewportStore, extra: SmoothZoomOptions = {}) {
  let time = 0;
  const frames = new Map<number, () => void>();
  let nextId = 1;
  const easer = createSmoothZoom(store, {
    now: () => time,
    reducedMotion: () => false,
    requestFrame: (cb) => {
      const id = nextId++;
      frames.set(id, cb);
      return id;
    },
    cancelFrame: (id) => frames.delete(id),
    ...extra,
  });
  const frame = (ms = 16) => {
    time += ms;
    const due = [...frames.values()];
    frames.clear();
    for (const cb of due) cb();
  };
  return {
    easer,
    frame,
    pending: () => frames.size,
    settle: () => {
      for (let i = 0; i < 100 && frames.size > 0; i++) frame();
    },
  };
}

describe('createSmoothZoom', () => {
  it('eases to the step over about 180 ms, one change of the view a frame', () => {
    const store = createViewportStore(1);
    const changes = vi.fn();
    store.subscribe(changes);
    const { easer, frame, settle } = harness(store);
    easer.zoomTo(1.5);
    expect(store.get().zoom).toBe(1);
    expect(easer.running()).toBe(true);
    expect(easer.target()).toBe(1.5);
    frame();
    const first = store.get().zoom;
    expect(first).toBeGreaterThan(1);
    expect(first).toBeLessThan(1.5);
    expect(changes).toHaveBeenCalledTimes(1);
    settle();
    expect(store.get().zoom).toBe(1.5);
    expect(easer.running()).toBe(false);
    // 180 ms at 16 ms a frame: a dozen changes, one per frame, and none after it lands.
    expect(changes.mock.calls.length).toBe(Math.ceil(SMOOTH_ZOOM_MS / 16));
  });

  it('keeps the point under the cursor still on every frame and lands without a jump', () => {
    const store = createViewportStore(1);
    store.setOffset({ x: 40, y: 25 });
    const { easer, frame } = harness(store);
    const anchor = { x: 220, y: -130 };
    const under = () => {
      const v = store.get();
      return { x: anchor.x / v.zoom - v.offset.x, y: anchor.y / v.zoom - v.offset.y };
    };
    const start = under();
    const instant = viewAt(store.get(), anchor, 1.65);
    easer.zoomTo(1.65, anchor);
    for (let i = 0; i < 20; i++) {
      frame();
      expect(under().x).toBeCloseTo(start.x, 9);
      expect(under().y).toBeCloseTo(start.y, 9);
    }
    // Where an instant zoom would have put it, exactly.
    expect(store.get().zoom).toBe(1.65);
    expect(store.get().offset.x).toBeCloseTo(instant.offset.x, 9);
    expect(store.get().offset.y).toBeCloseTo(instant.offset.y, 9);
  });

  it('retargets a running ease from the zoom on screen, never restarting from the old step', () => {
    const store = createViewportStore(1);
    const { easer, frame, settle } = harness(store);
    const seen: number[] = [];
    store.subscribe(() => seen.push(store.get().zoom));
    easer.zoomTo(easer.target() * 1.5);
    frame();
    frame();
    const midway = store.get().zoom;
    // The next notch steps from where the ease is heading, as an instant one stepped from the last zoom.
    easer.zoomTo(easer.target() * 1.5);
    expect(easer.target()).toBeCloseTo(2.25, 12);
    frame();
    // On from the zoom on screen: never back to 1 or to 1.5.
    expect(store.get().zoom).toBeGreaterThan(midway);
    settle();
    expect(store.get().zoom).toBeCloseTo(2.25, 12);
    // Rising all the way: no queue, no restart.
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]!);
  });

  it('keeps a retargeted ease anchored on the new cursor', () => {
    const store = createViewportStore(1);
    const { easer, frame } = harness(store);
    easer.zoomTo(1.5, { x: 100, y: 0 });
    frame();
    const anchor = { x: -60, y: 90 };
    const under = () => {
      const v = store.get();
      return { x: anchor.x / v.zoom - v.offset.x, y: anchor.y / v.zoom - v.offset.y };
    };
    const start = under();
    easer.zoomTo(easer.target() * 1.5, anchor);
    for (let i = 0; i < 20; i++) {
      frame();
      expect(under().x).toBeCloseTo(start.x, 9);
      expect(under().y).toBeCloseTo(start.y, 9);
    }
  });

  it('zooms at once when asked, landing a running ease first so no step is lost', () => {
    const store = createViewportStore(1);
    const { easer, frame, pending } = harness(store);
    easer.zoomTo(2);
    frame();
    easer.zoomTo(easer.target() * 1.1, { x: 0, y: 0 }, true);
    expect(store.get().zoom).toBeCloseTo(2.2, 12);
    expect(easer.running()).toBe(false);
    expect(pending()).toBe(0);
  });

  it('zooms at once when the screen asks for less motion', () => {
    const store = createViewportStore(1);
    const { easer, pending } = harness(store, { reducedMotion: () => true });
    easer.zoomTo(1.5, { x: 100, y: 0 });
    expect(store.get()).toEqual(viewAt({ zoom: 1, offset: { x: 0, y: 0 } }, { x: 100, y: 0 }, 1.5));
    expect(pending()).toBe(0);
  });

  it('stops where it is when something else moves the view', () => {
    const store = createViewportStore(1);
    const { easer, frame, pending } = harness(store);
    easer.zoomTo(2);
    frame();
    store.setView({ zoom: 0.8, offset: { x: 5, y: 5 } });
    expect(easer.running()).toBe(false);
    expect(easer.target()).toBe(0.8);
    frame();
    expect(store.get()).toEqual({ zoom: 0.8, offset: { x: 5, y: 5 } });
    expect(pending()).toBe(0);
  });

  it('stops on a frame that finds the view moved by someone else', () => {
    const store = createViewportStore(1);
    const { easer, frame } = harness(store);
    easer.zoomTo(2);
    frame();
    store.setOffset({ x: 9, y: 9 });
    frame();
    expect(store.get().offset).toEqual({ x: 9, y: 9 });
    expect(easer.running()).toBe(false);
  });

  it('finishes on its target at once, and stops where it is', () => {
    const store = createViewportStore(1);
    const { easer, frame } = harness(store);
    easer.zoomTo(2);
    frame();
    easer.finish();
    expect(store.get().zoom).toBe(2);
    easer.zoomTo(1);
    frame();
    const there = store.get().zoom;
    easer.stop();
    frame();
    expect(store.get().zoom).toBe(there);
    // Neither does anything with no ease running.
    easer.finish();
    easer.stop();
    expect(store.get().zoom).toBe(there);
  });

  it('does nothing for the zoom already on screen, stopping an ease heading elsewhere', () => {
    const store = createViewportStore(1);
    const changes = vi.fn();
    store.subscribe(changes);
    const { easer, frame, pending } = harness(store);
    easer.zoomTo(1);
    expect(pending()).toBe(0);
    easer.zoomTo(2);
    frame();
    easer.zoomTo(store.get().zoom);
    expect(easer.running()).toBe(false);
    expect(changes).toHaveBeenCalledTimes(1);
  });

  it('holds a canvas zoom gesture open while it runs', () => {
    const store = createViewportStore(1);
    const { easer, settle } = harness(store);
    easer.zoomTo(1.5);
    expect(canvasGestureNow()).toBe('zoom');
    settle();
    expect(canvasGestureNow()).toBe('idle');
  });

  it('jumps when given no time to ease in', () => {
    const store = createViewportStore(1);
    const { easer } = harness(store, { durationMs: 0 });
    easer.zoomTo(3);
    expect(store.get().zoom).toBe(3);
  });

  it('runs on the real clock and frames by default', () => {
    vi.useFakeTimers();
    try {
      const store = createViewportStore(1);
      const easer = createSmoothZoom(store, { reducedMotion: () => false });
      easer.zoomTo(2);
      vi.advanceTimersByTime(SMOOTH_ZOOM_MS + 50);
      expect(store.get().zoom).toBe(2);
      easer.zoomTo(1);
      vi.advanceTimersToNextFrame();
      easer.stop();
      expect(easer.running()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('smoothZoomFor and zoomSmoothly', () => {
  it('keeps one easer per store, so the wheel, the buttons and the keys retarget the same ease', () => {
    const a = createViewportStore(1);
    const b = createViewportStore(1);
    expect(smoothZoomFor(a)).toBe(smoothZoomFor(a));
    expect(smoothZoomFor(a)).not.toBe(smoothZoomFor(b));
  });

  it('steps from where the ease is heading, so quick presses land on the same steps', () => {
    vi.useFakeTimers();
    try {
      const store = createViewportStore(1);
      const step = (z: number) => Math.round((z + 0.1) * 10) / 10;
      zoomSmoothly(store, step);
      zoomSmoothly(store, step);
      zoomSmoothly(store, step);
      expect(smoothZoomFor(store).target()).toBeCloseTo(1.3, 12);
      vi.advanceTimersByTime(SMOOTH_ZOOM_MS + 50);
      expect(store.get().zoom).toBeCloseTo(1.3, 12);
      zoomSmoothly(store, 1);
      vi.advanceTimersByTime(SMOOTH_ZOOM_MS + 50);
      expect(store.get().zoom).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
