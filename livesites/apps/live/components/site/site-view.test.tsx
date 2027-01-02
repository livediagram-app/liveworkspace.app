// @vitest-environment jsdom
// Moving the canvas to the site (docs/specs/004-interface-design/site-editor.md "The canvas"): Fit across the room
// between the sidebars, a page's row brought to the top, a section brought into view below the top chrome.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ctx: { value: Record<string, unknown> | null } = { value: null };
vi.mock('@/app/site/[id]/EditorContext', () => ({ useOptionalEditorContext: () => ctx.value }));

const view = await import('./site-view');
const { setSiteEditor } = await import('./site-editor-store');
const { CUSTOM_DEVICE, DEFAULT_FRAME, DEVICES, frameSize } = await import('./devices');
const { FOOTROOM, HEADROOM, heldTop } = await import('./device/device-hold');
const { setHold } = await import('./device/hold-store');
/** The plain sheet, with no device held over it. */
const onCustom = () => setSiteEditor({ frame: { ...DEFAULT_FRAME, device: CUSTOM_DEVICE } });

function box(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}
function place(el: Element, r: DOMRect) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(r);
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('how far the top chrome reaches', () => {
  const canvas = { top: 0, height: 900 };

  it('is the default when nothing floats over the canvas', () => {
    expect(view.topClearance(canvas)).toBe(88);
  });

  it('sits below the lowest visible floating card near the top, with a gap, skipping hidden and low ones', () => {
    document.body.innerHTML = `<div id="a" data-top-center-stack></div><div id="b" data-corner-row></div>
      <div id="c" data-palette-tray></div><div id="d" data-name-tray><span id="e"></span></div>`;
    place(document.getElementById('a')!, box(0, 10, 100, 50));
    place(document.getElementById('b')!, box(0, 20, 100, 80));
    place(document.getElementById('c')!, box(0, 20, 0, 0));
    place(document.getElementById('e')!, box(0, 800, 10, 10));
    expect(view.topClearance(canvas)).toBe(100 + 12);
  });
});

describe('the section toolbar’s room', () => {
  it('is the default until the toolbar is drawn, then its height and the gap', () => {
    expect(view.sectionToolbarRoom()).toBe(view.SECTION_TOOLBAR_ROOM);
    document.body.innerHTML = '<div data-section-toolbar></div>';
    place(document.querySelector('[data-section-toolbar]')!, box(0, 0, 100, 39.2));
    expect(view.sectionToolbarRoom()).toBe(40 + 6);
  });
});

describe('what covers the canvas’s sides', () => {
  it('leaves a phone-wide canvas its small margins', () => {
    expect(view.siteSideInsets({ left: 0, right: 500, width: 500 })).toEqual({
      left: 12,
      right: 12,
    });
  });

  it('keeps the frame clear of the Pages sidebar, the right panel and the lane', () => {
    const canvas = { left: 0, right: 1600, width: 1600 };
    expect(view.siteSideInsets(canvas)).toEqual({ left: 48, right: 48 });
    document.body.innerHTML = `<div data-site-pages-sidebar></div><div data-site-right-panel></div><div data-site-right-lane data-open></div>`;
    place(document.querySelector('[data-site-pages-sidebar]')!, box(0, 0, 260, 800));
    place(document.querySelector('[data-site-right-panel]')!, box(1300, 0, 300, 800));
    place(document.querySelector('[data-site-right-lane]')!, box(1200, 0, 400, 800));
    expect(view.siteSideInsets(canvas)).toEqual({ left: 284, right: 424 });
  });

  it('centres the frame in the room beside the Pages sidebar while the lane is shut, a panel sliding away not counted', () => {
    const canvas = { left: 0, right: 1600, width: 1600 };
    document.body.innerHTML = `<div data-site-pages-sidebar></div><div data-site-right-panel></div><div data-site-right-lane></div>`;
    place(document.querySelector('[data-site-pages-sidebar]')!, box(0, 0, 260, 800));
    place(document.querySelector('[data-site-right-panel]')!, box(1300, 0, 300, 800));
    place(document.querySelector('[data-site-right-lane]')!, box(1600, 0, 0, 800));
    expect(view.siteSideInsets(canvas)).toEqual({ left: 284, right: 24 });
  });

  it('passes a floating panel by, and never takes more than seven tenths of the canvas', () => {
    const canvas = { left: 0, right: 1000, width: 1000 };
    document.body.innerHTML = `<div data-site-pages-rail></div><div data-site-right-panel data-floating></div>`;
    place(document.querySelector('[data-site-pages-rail]')!, box(0, 0, 900, 800));
    const out = view.siteSideInsets(canvas);
    // Centred in the room the rail leaves (its 24 px gap at the right too), then scaled to seven tenths.
    expect(out.right).toBe(24 * (700 / (924 + 24)));
    expect(out.left + out.right).toBeCloseTo(700);
  });

  // site-editor.md "Opening a site moves nothing": the lane mounts shut a moment after the sidebar as the editor opens.
  it('centres the frame before the lane is drawn exactly as with the lane shut, so the lane arriving moves nothing', () => {
    const canvas = { left: 0, right: 1600, width: 1600 };
    document.body.innerHTML = `<div data-site-pages-sidebar></div>`;
    place(document.querySelector('[data-site-pages-sidebar]')!, box(0, 0, 260, 800));
    const before = view.siteSideInsets(canvas);
    document.body.insertAdjacentHTML('beforeend', '<div data-site-right-lane></div>');
    place(document.querySelector('[data-site-right-lane]')!, box(1600, 0, 0, 800));
    expect(view.siteSideInsets(canvas)).toEqual(before);
    expect(before).toEqual({ left: 284, right: 24 });
  });
});

describe('the maths', () => {
  it('puts a world point at a screen point', () => {
    // At zoom 1 about centre 500: the offset that puts p=100 at s=300 is (300-500)/1+500-100.
    expect(view.offsetFor(300, 500, 1, 100)).toBe(200);
    expect(view.offsetFor(300, 500, 0.5, 100)).toBe(0);
  });

  it('moves a row’s text clear of the chrome and no further', () => {
    expect(view.clearShift(10, 0, 100)).toBe(90);
    expect(view.clearShift(150, 0, 100)).toBe(0);
  });

  it('reads where the text will start at another zoom', () => {
    const now = { band: 40, textAboveBandFoot: 30, zoom: 1 };
    expect(view.textAboveAt(now, 1)).toBe(30 - 40);
    expect(view.textAboveAt(now, 0.5)).toBeCloseTo(30 - 20);
    // Below a sixth the text is drawn smaller with the zoom, past six times it is capped.
    expect(view.textAboveAt(now, 0.1)).toBeCloseTo(30 * 0.6 - 4);
  });

  it('brings a section to just under the chrome, or leaves it between the chrome and the middle', () => {
    const canvas = { top: 0, height: 800 };
    // Above the chrome, and below the middle: down to / up to just under the chrome.
    expect(view.sectionShift(10, 10, canvas, 100)).toBe(90);
    expect(view.sectionShift(600, 600, canvas, 100)).toBe(-500);
    // Already between: stays, unless the page's text is under the chrome and uncovering it keeps it above the middle.
    expect(view.sectionShift(200, 300, canvas, 100)).toBe(0);
    expect(view.sectionShift(200, 50, canvas, 100)).toBe(50);
    expect(view.sectionShift(380, 50, canvas, 100)).toBe(0);
    // A selected section’s toolbar room moves the least line down.
    expect(view.sectionShift(110, 110, canvas, 100, 46)).toBe(36);
  });
});

/** An editor with a canvas, a page row of `width` and a frame, at zoom 1. */
function stage({ width = 1000, zoom = 1, left = 100 } = {}) {
  document.body.innerHTML = `<div id="main"></div>
    <div data-site-page="p1" id="row"><div id="band"></div><span data-site-page-label></span>
      <div data-site-frame="desktop" id="host"></div></div>
    <div data-site-page="p2" id="row2"><div data-site-frame="tablet"></div></div>`;
  const main = document.getElementById('main')!;
  place(main, box(0, 0, 1600, 900));
  const row = document.getElementById('row')!;
  place(row, box(300, 200, width, 700));
  Object.defineProperty(row, 'offsetWidth', { value: width });
  Object.defineProperty(row, 'offsetLeft', { value: left });
  Object.defineProperty(row, 'offsetTop', { value: 400 });
  place(document.getElementById('band')!, box(300, 200, width, 40));
  place(row.querySelector('[data-site-page-label]')!, box(300, 190, 50, 20));
  const setZoom = vi.fn();
  const setOffset = vi.fn();
  const state = { zoom, offset: { x: 0, y: 0 } };
  ctx.value = {
    canvasMainRef: { current: main },
    setViewportZoom: setZoom,
    setViewportOffset: setOffset,
    viewport: { get: () => state },
  };
  return { setZoom, setOffset, state };
}

describe('Fit and focus', () => {
  beforeEach(() => {
    onCustom();
    vi.useFakeTimers();
  });

  it('does nothing without an editor, a row, or a canvas', () => {
    ctx.value = null;
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.fit('p1'));
    act(() => result.current.focus('p1'));
    act(() => result.current.section('p1', 's', 'desktop'));
    document.body.innerHTML = '';
    const s = stage();
    document.body.innerHTML = '';
    const again = renderHook(() => view.useSiteView());
    act(() => again.result.current.fit('p1'));
    act(() => again.result.current.focus('p1'));
    expect(s.setOffset).not.toHaveBeenCalled();
  });

  it('frames the row across the room, no larger than 100%, and checks again once the chrome has settled', () => {
    const s = stage({ width: 2000 });
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.fit('p1'));
    // The room beside 48 px margins: 1600 - 96 = 1504, over 2000.
    expect(s.setZoom).toHaveBeenCalledWith(1504 / 2000);
    expect(s.setOffset).toHaveBeenCalledTimes(1);
    // The row's text is under a card that arrived: it moves down once, after the settle.
    document.body.insertAdjacentHTML('beforeend', '<div data-corner-row id="card"></div>');
    place(document.getElementById('card')!, box(0, 0, 100, 300));
    act(() => void vi.advanceTimersByTime(400));
    expect(s.setOffset).toHaveBeenCalledTimes(2);
    // Fit falls back to the first row for an unknown page, and a small page stays at 100%.
    const small = stage({ width: 600 });
    const again = renderHook(() => view.useSiteView());
    act(() => again.result.current.fit('missing'));
    expect(small.setZoom).toHaveBeenCalledWith(1);
  });

  // site-editor.md "Opening a site moves nothing": the frame is drawn unseen until the opening Fit has placed it.
  it('marks the frame placed once a Fit has put it in its place, and not before', async () => {
    const { siteEditorState } = await import('./site-editor-store');
    setSiteEditor({ placed: false });
    ctx.value = null;
    const none = renderHook(() => view.useSiteView());
    act(() => none.result.current.fit('p1'));
    expect(siteEditorState().placed).toBe(false);
    stage();
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.fit('p1'));
    expect(siteEditorState().placed).toBe(true);
  });

  it('keeps the place down the page on a refit after a scroll, and goes on keeping it until a plain Fit', () => {
    const s = stage({ width: 2000, zoom: 0.5 });
    s.state.offset = { x: 10, y: -800 };
    const { result } = renderHook(() => view.useSiteView());
    // The point at TOP now stays at TOP at the new zoom (1504 / 2000).
    const z = 1504 / 2000;
    const c = 450;
    const top = 88;
    const world = (top - c) / 0.5 + c - -800;
    act(() => result.current.fit('p1', false, true));
    const [{ y }] = s.setOffset.mock.calls[0] as [{ y: number }];
    expect((top - c) / z + c - y).toBeCloseTo(world, 6);
    // The view comes to the fit; no settle nudge on a kept scroll.
    s.state.zoom = z;
    s.state.offset = { x: 0, y };
    act(() => void vi.advanceTimersByTime(500));
    expect(s.setOffset).toHaveBeenCalledTimes(1);
    expect(view.zoomIsFit(s.state)).toBe(true);
    expect(view.refitKeepsScroll(s.state)).toBe(true);
    // A custom zoom stops the refit; a plain Fit forgets the kept scroll.
    expect(view.zoomIsFit({ ...s.state, zoom: 0.3 })).toBe(false);
    act(() => result.current.fit('p1'));
    act(() => void vi.advanceTimersByTime(500));
    expect(view.refitKeepsScroll(s.state)).toBe(false);
  });

  it('does not move on settle when the row is gone or the text is already clear', () => {
    const s = stage();
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.fit());
    document.getElementById('row')!.remove();
    act(() => void vi.advanceTimersByTime(400));
    expect(s.setOffset).toHaveBeenCalledTimes(1);
    const t = stage();
    const hook = renderHook(() => view.useSiteView());
    act(() => hook.result.current.focus('p1'));
    act(() => void vi.advanceTimersByTime(400));
    expect(t.setOffset).toHaveBeenCalledTimes(1);
  });

  it('brings a page’s row to the top with the zoom kept', () => {
    const s = stage({ zoom: 0.5 });
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.focus('p1'));
    expect(s.setOffset).toHaveBeenCalledWith(
      expect.objectContaining({ x: 0, y: expect.any(Number) }),
    );
    expect(s.setZoom).not.toHaveBeenCalled();
  });
});

describe('a section brought into view', () => {
  // Where the view lands, read at once: reduced motion places it without the glide (tested below).
  beforeEach(() => {
    onCustom();
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('reduce'),
      addEventListener() {},
      removeEventListener() {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('moves the frame in sideways when it is off to a side, and again after the first framing', () => {
    const s = stage();
    const host = document.getElementById('host')!;
    place(host, box(-400, 200, 1000, 700));
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<section data-section="s1"></section>';
    place(shadow.querySelector('[data-section]')!, box(-400, 700, 1000, 100));
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.section('p1', 's1', 'desktop', true));
    expect(s.setOffset).toHaveBeenCalledTimes(1);
    const call = s.setOffset.mock.calls[0]![0] as { x: number; y: number };
    expect(call.x).toBeGreaterThan(0);
    expect(call.y).toBeLessThan(0);
    act(() => void vi.advanceTimersByTime(450));
    expect(s.setOffset).toHaveBeenCalledTimes(2);
  });

  it('with no section, brings the page’s row; with a frame that fits, leaves it across', () => {
    const s = stage();
    const host = document.getElementById('host')!;
    place(host, box(300, 200, 1000, 700));
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.section('p1', null, 'phone'));
    expect((s.setOffset.mock.calls[0]![0] as { x: number }).x).toBe(0);
    // A frame wider than the room is lined up to the room's left.
    place(host, box(-100, 200, 1700, 700));
    act(() => result.current.section('p1', null, 'desktop'));
    expect((s.setOffset.mock.calls.at(-1)![0] as { x: number }).x).toBeGreaterThan(0);
  });

  it('does nothing for a page without a row or when the canvas is missing', () => {
    const s = stage();
    document.body.innerHTML = '<div id="main"></div>';
    place(document.getElementById('main')!, box(0, 0, 1600, 900));
    (ctx.value as { canvasMainRef: { current: Element } }).canvasMainRef.current =
      document.getElementById('main')!;
    const { result } = renderHook(() => view.useSiteView());
    act(() => result.current.section('nope', 's', 'desktop'));
    expect(s.setOffset).not.toHaveBeenCalled();
  });
});

describe('a section glides into view', () => {
  let frames: FrameRequestCallback[] = [];
  let clock = 0;
  beforeEach(() => {
    frames = [];
    clock = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const run = (at: number) => {
    clock = at;
    const now = frames;
    frames = [];
    now.forEach((cb) => cb(at));
  };

  it('eases the offset there over the glide, ending exactly on the target', () => {
    let at = { x: 0, y: 0 };
    const seen: number[] = [];
    view.glideOffset(
      at,
      { x: 0, y: -400 },
      () => at,
      (o) => {
        at = o;
        seen.push(o.y);
      },
    );
    expect(at.y).toBe(0);
    run(view.SECTION_GLIDE_MS / 2);
    expect(at.y).toBeCloseTo(-200);
    run(view.SECTION_GLIDE_MS);
    expect(at.y).toBe(-400);
    expect(frames).toHaveLength(0);
    expect(seen.length).toBe(2);
  });

  it('stops where it is when something else moves the view', () => {
    let at = { x: 0, y: 0 };
    view.glideOffset(
      at,
      { x: 0, y: -400 },
      () => at,
      (o) => (at = o),
    );
    run(60);
    at = { x: 5, y: 5 };
    run(120);
    expect(at).toEqual({ x: 5, y: 5 });
  });

  it('jumps at once under reduced motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('reduce'),
      addEventListener() {},
      removeEventListener() {},
    }));
    let at = { x: 0, y: 0 };
    view.glideOffset(
      at,
      { x: 0, y: -400 },
      () => at,
      (o) => (at = o),
    );
    expect(at.y).toBe(-400);
    expect(frames).toHaveLength(0);
  });
});

describe('with a device held over the page', () => {
  const PHONE = { ...DEFAULT_FRAME, device: 'iphone-17' };
  const reach = 15;
  /** What iPhone 17 shows of a page at once: its screen less the strip. */
  const SHOWS = 874 - 62;
  beforeEach(async () => {
    setSiteEditor({ frame: PHONE });
    setHold({ clearance: 88, pageHeight: 6000 });
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('reduce'),
      addEventListener() {},
      removeEventListener() {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  /** An editor whose view really moves. */
  function live() {
    const s = stage({ width: 402, left: 0 });
    s.setZoom.mockImplementation((z: number) => void (s.state.zoom = z));
    s.setOffset.mockImplementation((o: { x: number; y: number }) => void (s.state.offset = o));
    const { result } = renderHook(() => view.useSiteView());
    const now = () => view.heldStage({ width: 1600, height: 900 }, s.state)!.stage;
    return { ...s, view: result.current, now };
  }

  it('fits the whole body, its width and its height, with the page at its start', () => {
    const s = live();
    act(() => s.view.fit('p1'));
    // 900 less the chrome (88), the line and toolbar's room and the foot's, over the body's 904.
    expect(s.state.zoom).toBeCloseTo((900 - 88 - HEADROOM - FOOTROOM) / (874 + 2 * reach), 6);
    expect(s.now().scroll).toBeCloseTo(0, 6);
    expect(s.now().screenTop).toBeCloseTo(heldTop(s.state.zoom, 88, reach), 6);
    expect(s.now().page.top).toBeCloseTo(s.now().screenTop + 62 * s.state.zoom, 6);
    // Centred: as much at the left of the body as at its right.
    expect(s.now().page.left + (402 / 2) * s.state.zoom).toBeCloseTo(800, 6);
  });

  it('brings what was pressed on the dimmed page on screen, and a Fit that follows keeps it there', () => {
    const s = live();
    act(() => s.view.fit('p1'));
    act(() => s.view.reveal({ top: 3000, height: 200 }, 3050));
    expect(s.now().scroll).toBeCloseTo(3200 + 24 - SHOWS, 4);
    // The Design panel opens and the frame is fitted again.
    act(() => s.view.fit('p1', true, false));
    expect(s.now().scroll).toBeCloseTo(3200 + 24 - SHOWS, 4);
    const was = s.setOffset.mock.calls.length;
    act(() => s.view.reveal({ top: 3000, height: 200 }, 3050));
    expect(s.setOffset.mock.calls.length).toBe(was);
  });

  it('steps a screen at a time, and keeps its place on a refit after a scroll', () => {
    const s = live();
    act(() => s.view.fit('p1'));
    act(() => void vi.advanceTimersByTime(1000));
    act(() => s.view.step(1));
    act(() => s.view.step(1));
    expect(s.now().scroll).toBeCloseTo(2 * SHOWS, 4);
    act(() => void vi.advanceTimersByTime(1000));
    act(() => s.view.fit('p1', false, true));
    expect(s.now().scroll).toBeCloseTo(2 * SHOWS, 4);
    act(() => void vi.advanceTimersByTime(1000));
    act(() => s.view.fit('p1'));
    expect(s.now().scroll).toBeCloseTo(0, 4);
    act(() => s.view.step(-1));
    expect(s.now().scroll).toBeCloseTo(0, 4);
  });

  it('takes the body down with the page when a tray comes back after the Fit', () => {
    const s = live();
    act(() => s.view.fit('p1'));
    document.body.insertAdjacentHTML('beforeend', '<div data-corner-row id="card"></div>');
    place(document.getElementById('card')!, box(0, 0, 100, 120));
    act(() => void vi.advanceTimersByTime(400));
    expect(s.now().screenTop).toBeCloseTo(heldTop(s.state.zoom, 132, reach), 6);
    expect(s.now().scroll).toBeCloseTo(0, 6);
  });

  it('leaves a phone’s own editor the width it had for every device', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    for (const d of DEVICES)
      for (const landscape of [false, true]) {
        const frame = { ...DEFAULT_FRAME, device: d.id, landscape };
        setSiteEditor({ frame });
        const { width } = frameSize(frame);
        const s = stage({ width });
        place((ctx.value!.canvasMainRef as { current: HTMLElement }).current, box(0, 0, 390, 844));
        const { result } = renderHook(() => view.useSiteView());
        act(() => result.current.fit('p1'));
        expect(s.setZoom, d.id).toHaveBeenCalledWith(
          Math.max(0.08, Math.min(1, (390 - 24) / width)),
        );
      }
  });
});
