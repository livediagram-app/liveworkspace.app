// @vitest-environment jsdom
// The device on the canvas with the page, its pins and its toolbar (device-preview.md "The device round the page"),
// drawn through the canvas's own world layer: where the body stands, what it never takes, and what it never changes.
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livesites/design';
import { insertSection, type Site } from '@livesites/design/site';
import { buildSite, previewPage } from '@livesites/site-build';
import { bakeryInput, bakerySite } from '@livesites/site-build/testing';
import { blankSite, buildSection } from '@livesites/templates/site';
import { BODY_METALS } from '@liveworkspace/design-model/device-body-finish';
import { EditorContext } from '@/app/site/[id]/EditorContext';
import { CanvasWorldLayer } from '@/components/canvas/CanvasWorldLayer';
import {
  CUSTOM_DEVICE,
  DEFAULT_FRAME,
  DEVICES,
  frameBreakpoint,
  frameSize,
  type FrameDevice,
} from '../devices';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { LABEL_BAND, offsetForScroll, startTop } from './device-hold';
import { setHold } from './hold-store';
import { shownBody } from './shown-body';

const reveal = vi.hoisted(() => vi.fn());
vi.mock('../site-view', async (orig) => {
  const view = { fit: vi.fn(), section: vi.fn(), reveal, step: vi.fn() };
  return { ...(await orig<object>()), useSiteView: () => view };
});
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('../site-fonts-settled', () => ({ useFontsSettled: () => true }));
const phone = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', async (orig) => ({
  ...(await orig<object>()),
  useIsMobileViewport: () => phone.on,
}));

const CANVAS = { width: 1440, height: 900 };
const CLEARANCE = 100;
const on = (device: string, landscape = false): FrameDevice => ({
  ...DEFAULT_FRAME,
  device,
  landscape,
});
const everyWay = DEVICES.flatMap((d) => [on(d.id), on(d.id, true)]);

let tab: Tab;
let site: Site;
let hero: string;
let last: string;
function World({
  zoom,
  offset = { x: 0, y: 0 },
  cursors = [],
}: {
  zoom: number;
  offset?: { x: number; y: number };
  cursors?: object[];
}) {
  const ctx = {
    activeTab: tab,
    commitTabs: vi.fn(),
    can: { level: 'edit', takePart: true },
    isReadOnly: false,
    embedMode: false,
    sessionCommunity: null,
    selfParticipant: { id: 'me', name: 'Me', color: '#000000' },
  };
  return (
    <EditorContext.Provider value={ctx as never}>
      <CanvasWorldLayer
        wrapperRef={{ current: null }}
        onPointerDown={() => {}}
        onDoubleClick={() => {}}
        cursorClass=""
        viewportZoom={zoom}
        viewportOffset={offset}
        canvasSize={CANVAS}
        remoteCursors={cursors as never}
      />
    </EditorContext.Provider>
  );
}

const show = (frame: FrameDevice) =>
  setSiteEditor({ frame, breakpoint: frameBreakpoint(frame), placed: true });
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q);
const host = () => $('[data-site-frame]')!;
const body = () => $('[data-device-body]');
const sectionEl = (id: string) =>
  host().shadowRoot!.querySelector<HTMLElement>(`[data-section="${id}"]`)!;
const pageHtml = () => host().shadowRoot!.querySelector('.ls-site')!.outerHTML;
const MARKS = ['data-site-canvas', 'data-device-stage', 'data-canvas-over'];
/** A translate's two numbers. */
const placeOf = (el: HTMLElement) =>
  /translate\((-?[\d.e-]+)px, (-?[\d.e-]+)px\)/.exec(el.style.transform)!.slice(1).map(Number);

beforeEach(() => {
  resetSiteEditorForTests();
  setHold({ clearance: CLEARANCE, pageHeight: 0, canvas: CANVAS });
  phone.on = false;
  reveal.mockClear();
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
  const base = blankSite('Shop');
  const pageId = base.pages[0]!.id;
  const a = buildSection('hero.centred');
  const b = buildSection('features.grid');
  const empty = { ...base, sections: base.sections.filter((s) => s.pageId !== pageId) };
  // No header or footer, so the two are the page's first and last.
  const bare = { ...empty, sections: [] };
  site = insertSection(insertSection(bare, pageId, a), pageId, b);
  [hero, last] = [a.id, b.id];
  tab = { id: 't', name: 'Site', elements: [], site };
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the page and the body round it', () => {
  it('keeps the page exactly the screen’s size with the body and without, at every zoom, both ways up', async () => {
    show(on('iphone-17'));
    const view = render(<World zoom={1} />);
    await waitFor(() => expect(body()).not.toBeNull());
    for (const zoom of [0.4, 1, 2])
      for (const frame of everyWay) {
        act(() => show(frame));
        view.rerender(<World zoom={zoom} />);
        const size = frameSize(frame);
        const g = shownBody(frame)!.geometry;
        expect(host().style.width, frame.device).toBe(`${size.width}px`);
        const svg = body()!.querySelector('svg')!;
        expect(Number(svg.getAttribute('width'))).toBeCloseTo(g.width * zoom, 6);
        expect(Number(svg.getAttribute('height'))).toBeCloseTo(g.height * zoom, 6);
        // The screen's left is the page's, where the world's transform puts it.
        const left = placeOf($('[data-device-place]')!)[0]! + g.screen.x * zoom;
        expect(left).toBeCloseTo(CANVAS.width / 2 - (CANVAS.width / 2) * zoom, 6);
      }
    // The same size as a Custom one, which has no body.
    act(() => show({ ...on(CUSTOM_DEVICE), custom: { width: 402, height: 874 } }));
    expect(host().style.width).toBe('402px');
    expect(body()).toBeNull();
    expect($('[data-device-stage]')).toBeNull();
    expect($('[data-site-sheet="plain"]')).not.toBeNull();
    expect($('[data-site-fold]')).not.toBeNull();
  });

  it('holds the body while the page slides through it, and never draws it again for a scroll', async () => {
    const frame = on('iphone-17');
    show(frame);
    setHold({ pageHeight: 6000 });
    const start = startTop(shownBody(frame)!, 0.5, CLEARANCE);
    const at = (scroll: number) => ({ x: 400, y: offsetForScroll(scroll, start, 0.5, 900) });
    const view = render(<World zoom={0.5} offset={at(0)} />);
    await waitFor(() => expect(body()).not.toBeNull());
    act(() => setHold({ pageHeight: 6000 }));
    const before = body()!.outerHTML;
    const place = $('[data-device-place]')!.style.transform;
    for (const scroll of [30, 500, 2000, 6000 - 812]) {
      view.rerender(<World zoom={0.5} offset={at(scroll)} />);
      expect($('[data-device-place]')!.style.transform).toBe(place);
      expect(body()!.outerHTML).toBe(before);
    }
    // Dimmed above the screen and below it: one sheet, the body's outline cut out of it.
    expect(document.querySelectorAll('[data-page-dim]')).toHaveLength(1);
  });

  it('takes no press and is unheard: it is over the page, and everything in it lets a press by', async () => {
    show(on('iphone-17'));
    render(<World zoom={1} />);
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()!.getAttribute('aria-hidden')).toBe('true');
    expect($('[data-device-stage]')!.className).toContain('pointer-events-none');
    for (const el of $('[data-device-stage]')!.querySelectorAll('*'))
      expect(el.getAttribute('class') ?? '').not.toContain('pointer-events-auto');
    // Page, then the device, then what stands over both.
    const order = [
      ...document.querySelectorAll('[data-site-canvas],[data-device-stage],[data-canvas-over]'),
    ];
    expect(order.map((el) => MARKS.find((m) => el.hasAttribute(m)))).toEqual([
      'data-site-canvas',
      'data-device-stage',
      'data-canvas-over',
    ]);
  });

  it('names the page and the device over the body', async () => {
    show(on('pixel-10'));
    render(<World zoom={1} />);
    expect($('[data-site-page-label]')!.textContent).toContain('Pixel 10');
    expect(document.querySelectorAll('[data-site-page-label]')).toHaveLength(1);
  });

  it('is silver in a light editor and graphite in a dark one, whatever the site’s own theme', async () => {
    show(on('galaxy-s25'));
    render(<World zoom={1} />);
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()!.dataset.deviceBody).toBe('silver');
    expect(body()!.innerHTML).toContain(BODY_METALS.silver.highlight);
    act(() => setSiteEditor({ scheme: 'dark' }));
    expect(body()!.dataset.deviceBody).toBe('silver');
  });
});

describe('the strip under the camera', () => {
  const strip = () => $('[data-device-strip]');

  it('is there at the page’s start on a phone upright, as tall as its camera needs, and nowhere else', async () => {
    show(on('iphone-17'));
    const view = render(<World zoom={1} />);
    for (const frame of everyWay) {
      act(() => show(frame));
      const shown = shownBody(frame)!;
      const start = startTop(shown, 0.5, CLEARANCE);
      view.rerender(
        <World zoom={0.5} offset={{ x: 400, y: offsetForScroll(0, start, 0.5, 900) }} />,
      );
      if (!shown.strip) {
        expect(strip(), frame.device).toBeNull();
        continue;
      }
      expect(strip()!.style.height, frame.device).toBe(`${shown.strip * 0.5 + 0.5}px`);
      expect(strip()!.textContent).toBe('');
      expect(strip()!.getAttribute('aria-hidden')).toBe('true');
      // A short page fills what is left of the screen.
      expect(host().shadowRoot!.innerHTML).toContain(`.ls-site{min-height:${shown.view}px}`);
    }
  });

  it('goes up with the page as it slides, and is gone once it has passed', () => {
    const frame = on('pixel-10');
    show(frame);
    const shown = shownBody(frame)!;
    const start = startTop(shown, 0.5, CLEARANCE);
    const at = (scroll: number) => ({ x: 400, y: offsetForScroll(scroll, start, 0.5, 900) });
    const view = render(<World zoom={0.5} offset={at(0)} />);
    act(() => setHold({ pageHeight: 6000 }));
    const ground = () => (strip()!.firstElementChild as HTMLElement).style.transform;
    expect(ground()).toBe('');
    view.rerender(<World zoom={0.5} offset={at(20)} />);
    expect(ground()).toBe('translateY(-10px)');
    view.rerender(<World zoom={0.5} offset={at(shown.strip + 1)} />);
    expect(strip()).toBeNull();
  });
});

describe('selecting under the body', () => {
  const press = (el: Element, init = {}) =>
    fireEvent.pointerDown(el, { button: 0, detail: 1, clientX: 5, clientY: 5, ...init });

  it('opens the camera over what is selected under it, and shuts it again', async () => {
    show(on('iphone-17'));
    // The page 200 px past its start, so the camera is over its first section.
    const y = offsetForScroll(200, startTop(shownBody(on('iphone-17'))!, 1, CLEARANCE), 1, 900);
    act(() => setHold({ pageHeight: 6000 }));
    const view = render(<World zoom={1} offset={{ x: 0, y }} />);
    act(() => setHold({ pageHeight: 6000 }));
    await waitFor(() => expect(body()).not.toBeNull());
    const camera = () => $('[data-device-camera]')!.dataset.deviceCamera;
    expect(camera()).toBe('solid');
    vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 402, 2000));
    Object.defineProperty(host(), 'offsetWidth', { value: 402, configurable: true });
    vi.spyOn(sectionEl(hero), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 402, 500));
    vi.spyOn(sectionEl(last), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 500, 402, 900),
    );
    press(sectionEl(hero));
    expect(siteEditorState().selection).toEqual({ sectionId: hero });
    expect(camera()).toBe('open');
    press(sectionEl(last), { clientX: 50, clientY: 700 });
    expect(siteEditorState().selection).toEqual({ sectionId: last });
    expect(camera()).toBe('solid');
    // At the page's start nothing of it is under the camera, its first section selected or not.
    press(sectionEl(hero));
    expect(camera()).toBe('open');
    view.rerender(<World zoom={1} offset={{ x: 0, y: y + 200 }} />);
    expect(camera()).toBe('solid');
  });

  it('hands a press in a corner the sheet cut away to the section beneath', () => {
    show(on('iphone-17'));
    render(<World zoom={1} />);
    vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 402, 2000));
    const wrap = $('[data-site-frame-wrap]')!;
    press(wrap, { clientX: 1, clientY: 1 });
    expect(siteEditorState().selection).toEqual({ sectionId: hero });
    press(wrap, { clientX: 401, clientY: 1999 });
    expect(siteEditorState().selection).toEqual({ sectionId: last });
    // Past the page it is the canvas's own.
    act(() => setSiteEditor({ selection: null }));
    press(wrap, { clientX: 500, clientY: 1 });
    expect(siteEditorState().selection).toBeNull();
  });

  it('asks for what was pressed to be brought on screen, with how far down it was', () => {
    show(on('iphone-17'));
    render(<World zoom={1} />);
    vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 402, 2000));
    Object.defineProperty(host(), 'offsetWidth', { value: 402 });
    press(sectionEl(last), { clientY: 1500 });
    expect(reveal).toHaveBeenCalledWith(expect.objectContaining({ height: 0 }), 1400);
  });

  it('turns the outline with the screen’s corners on the first and last sections alone', () => {
    show(on('iphone-17', true));
    render(<World zoom={1} />);
    const css = () =>
      [...host().shadowRoot!.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    expect(css()).toContain(
      '[data-section]:first-child::after{border-top-left-radius:62px;border-top-right-radius:62px}',
    );
    expect(css()).toContain(
      '[data-section]:last-child::after{border-bottom-right-radius:62px;border-bottom-left-radius:62px}',
    );
    // Upright, the page's top meets the strip's foot edge to edge.
    act(() => show(on('iphone-17')));
    expect(css()).toContain(
      '[data-section]:first-child::after{border-top-left-radius:0px;border-top-right-radius:0px}',
    );
    expect(css()).toContain('border-bottom-right-radius:62px;border-bottom-left-radius:62px');
    expect($('[data-site-sheet]')!.style.borderRadius).toBe('0px 0px 62px 62px');
    act(() => show(on(CUSTOM_DEVICE)));
    expect(css()).not.toContain('border-bottom-left-radius:62px');
  });
});

describe('what stands over the device', () => {
  it('puts the toolbar and people’s cursors where they stand on the page, over the body', async () => {
    show(on('iphone-17'));
    setSiteEditor({ selection: { sectionId: hero } });
    const pageId = site.pages[0]!.id;
    setSiteEditor({ pageId, thread: { pageId, sectionId: last, frame: 'phone' } });
    const cursor = { id: 'p2', name: 'Grace', color: '#0e7490', x: 120, y: 340 };
    const view = render(<World zoom={0.5} offset={{ x: 30, y: -700 }} cursors={[cursor]} />);
    const over = $('[data-canvas-over]')!;
    const world = $('[data-canvas-content]')!;
    expect(over.style.transform).toBe(world.style.transform);
    const layer = over.querySelector<HTMLElement>('[data-over-page]')!;
    expect([layer.style.top, layer.style.width]).toEqual([`${LABEL_BAND}px`, '402px']);
    expect(layer.querySelector('[data-section-toolbar]')).not.toBeNull();
    const at = () => over.querySelector<HTMLElement>('[data-remote-cursor]')!.style.transform;
    expect(at()).toContain('translate(120px, 340px)');
    const pin = () => layer.querySelector<HTMLElement>('[data-section-pin]')!.style.top;
    const pinned = pin();
    // Another device, with a strip or without, leaves the same world point where it was.
    for (const device of ['iphone-se', 'pixel-10', 'galaxy-s25']) {
      act(() => show(on(device)));
      view.rerender(<World zoom={0.5} offset={{ x: 30, y: -700 }} cursors={[cursor]} />);
      expect(at(), device).toContain('translate(120px, 340px)');
      expect(layer.style.top, device).toBe(`${LABEL_BAND}px`);
      expect(pin(), device).toBe(pinned);
    }
  });
});

describe('a phone’s own editor', () => {
  it('has a slim ring that goes with the page, for every device, and the page’s own width', () => {
    phone.on = true;
    show(on('iphone-17'));
    const view = render(<World zoom={0.5} />);
    for (const frame of everyWay) {
      act(() => show(frame));
      view.rerender(<World zoom={0.5} />);
      expect($('[data-device-stage]')).toBeNull();
      expect($('[data-device-strip]')).toBeNull();
      const ring = $('[data-site-canvas] [data-device-ring]')!;
      // Ten on screen at half size.
      expect(ring.style.inset).toBe('-20px');
      expect(ring.className).toContain('pointer-events-none');
      expect(host().style.width).toBe(`${frameSize(frame).width}px`);
      // As long as the page is: no least height, so no scroll inside a scroll.
      expect(host().shadowRoot!.innerHTML).not.toContain('.ls-site{min-height');
    }
    act(() => show(on(CUSTOM_DEVICE)));
    expect($('[data-device-ring]')).toBeNull();
  });
});

describe('what is published', () => {
  it('is byte for byte the same whichever device is shown', async () => {
    const files = async () =>
      JSON.stringify([...Object.entries((await buildSite(bakeryInput())).files)]);
    const draft = () => {
      const s = bakerySite();
      return previewPage(s, s.pages[0]!.id, { pageHref: (r) => r, connected: {} }).html;
    };
    show(on(CUSTOM_DEVICE));
    const [plain, plainDraft] = [await files(), draft()];
    const view = render(<World zoom={1} />);
    const plainPage = pageHtml();
    for (const d of DEVICES) {
      act(() => show(on(d.id)));
      view.rerender(<World zoom={1} />);
      // The page's own markup on the canvas holds nothing of the body either.
      expect(pageHtml(), d.id).toBe(plainPage);
      expect(draft(), d.id).toBe(plainDraft);
      expect(await files(), d.id).toBe(plain);
    }
    expect(plain).not.toMatch(/device-body|data-device/);
  });
});
