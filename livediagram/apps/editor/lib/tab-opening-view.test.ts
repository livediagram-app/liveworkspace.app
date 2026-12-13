import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { markTemplateExamples, type Element as CanvasElement } from '@livediagram/document';
import {
  focusView,
  hasTitleAtTop,
  pickMainElement,
  PHONE_READABLE_ZOOM,
  PHONE_TEMPLATE_MIN_ZOOM,
  tabOpeningView,
  templateOpeningView,
  titleFirstView,
} from './tab-opening-view';
import { EXAMPLE_TRAY_ALLOWANCE_PX, tabFitView } from './tab-fit-view';

// docs/specs/008-canvas/canvas-and-palette.md "On a phone the opening view focuses on the main element".

const box = (type: string, id: string, x: number, y: number, width = 100, height = 50) =>
  ({ id, type, shape: 'square', x, y, width, height, label: '' }) as unknown as CanvasElement;
const shape = (id: string, x: number, y: number, width?: number, height?: number) =>
  box('shape', id, x, y, width, height);
const arrow = (id: string, from: string, to: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 'e' },
    to: { kind: 'pinned', elementId: to, anchor: 'w' },
  }) as unknown as CanvasElement;
const freeArrow = (id: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'free', x: 10, y: 10 },
  }) as unknown as CanvasElement;

// A phone-sized canvas: 390 x 700.
const canvas = () => {
  const node = document.createElement('main');
  node.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 700, width: 390, height: 700 }) as DOMRect;
  document.body.append(node);
  return node;
};

afterEach(() => document.body.replaceChildren());

// Where the view's centre lands, in canvas coordinates.
const centreOf = (view: { offset: { x: number; y: number } }, w = 390, h = 700) => ({
  x: w / 2 - view.offset.x,
  y: h / 2 - view.offset.y,
});

describe('pickMainElement', () => {
  it('is null for a tab with no boxed element', () => {
    expect(pickMainElement([])).toBeNull();
    expect(pickMainElement([freeArrow('a')])).toBeNull();
  });

  it('picks the most connected element, wherever it sits', () => {
    const els = [
      shape('a', 0, 0),
      shape('hub', 2000, 0),
      shape('b', 0, 400),
      shape('c', 400, 400),
      arrow('1', 'hub', 'a'),
      arrow('2', 'b', 'hub'),
      arrow('3', 'hub', 'c'),
      arrow('4', 'a', 'b'),
    ];
    expect(pickMainElement(els)?.element.id).toBe('hub');
  });

  it('breaks a tie, or no arrows at all, by nearness to the area-weighted centre', () => {
    // A big sticky on the right pulls the weighted centre toward itself.
    const els = [
      shape('left', 0, 0),
      shape('middle', 500, 0),
      box('sticky', 'big', 1000, 0, 400, 400),
    ];
    expect(pickMainElement(els)?.element.id).toBe('big');
    const evenly = [shape('l', 0, 0), shape('m', 500, 0), shape('r', 1000, 0)];
    expect(pickMainElement(evenly)?.element.id).toBe('m');
  });

  it('never picks a title, a callout or a pen stroke while a shape is there', () => {
    const els = [
      box('text', 'title', 400, 0, 600, 80),
      box('annotation', 'note', 450, 200),
      box('freehand', 'ink', 500, 300),
      shape('corner', 0, 600),
    ];
    expect(pickMainElement(els)?.element.id).toBe('corner');
  });

  it('skips a frame covering over half the content, and falls back to everything when nothing is left', () => {
    const framed = [shape('frame', 0, 0, 1000, 1000), shape('a', 100, 100), shape('b', 800, 800)];
    expect(['a', 'b']).toContain(pickMainElement(framed)?.element.id);
    expect(pickMainElement(framed)?.element.id).not.toBe('frame');
    expect(pickMainElement([box('text', 't', 0, 0)])?.element.id).toBe('t');
    expect(pickMainElement([shape('only', 5, 5, 300, 300)])?.element.id).toBe('only');
  });

  it('returns the box of every boxed element', () => {
    const els = [shape('a', -50, 10), box('text', 't', 300, -20, 100, 20)];
    expect(pickMainElement(els)?.content).toEqual({ x: -50, y: -20, width: 450, height: 80 });
  });

  it('stays linear: 100,000 elements pick in well under a second', () => {
    const els: CanvasElement[] = [];
    for (let i = 0; i < 50_000; i += 1) {
      els.push(shape(`s${i}`, (i % 300) * 150, Math.floor(i / 300) * 100));
      els.push(arrow(`a${i}`, `s${i}`, `s${(i + 1) % 50_000}`));
    }
    expect(cpuMsOf(() => void pickMainElement(els))).toBeLessThan(cpuBudgetMs(1000));
  });
});

describe('focusView', () => {
  const size = { width: 390, height: 700 };
  const content = { x: 0, y: 0, width: 4000, height: 3000 };

  it('centres the main element at the readable zoom', () => {
    const view = focusView(size, content, { x: 2000, y: 1500, width: 160, height: 80 }, 60);
    expect(view.zoom).toBe(PHONE_READABLE_ZOOM);
    expect(centreOf(view)).toEqual({ x: 2080, y: 1540 });
  });

  // Work Tracker 1200: fitting a small main element zoomed a template's landing in to 100%, a box or two of it.
  it('never zooms in past the readable zoom to fit a small or a big main element', () => {
    const small = focusView(size, content, { x: 1000, y: 1000, width: 60, height: 30 }, 60);
    expect(small.zoom).toBe(PHONE_READABLE_ZOOM);
    const huge = focusView(size, content, { x: 1000, y: 1000, width: 3000, height: 100 }, 60);
    expect(huge.zoom).toBe(PHONE_READABLE_ZOOM);
  });

  it('pulls toward the content when the main element sits at its edge, and keeps it on screen', () => {
    const main = { x: 0, y: 0, width: 100, height: 50 };
    const view = focusView(size, content, main, 60);
    const c = centreOf(view);
    // Visible padded span at 60%: 450 x 966.67, so the window starts at the content's corner.
    expect(c.x).toBeCloseTo(225);
    expect(c.y).toBeCloseTo(580 / PHONE_READABLE_ZOOM / 2);
    expect(main.x).toBeGreaterThanOrEqual(c.x - 225);
    expect(main.x + main.width).toBeLessThanOrEqual(c.x + 225);
  });

  it('centres an axis on the content when the content is narrower than the screen', () => {
    const tall = { x: 0, y: 0, width: 200, height: 3000 };
    const view = focusView(size, tall, { x: 50, y: 1500, width: 100, height: 50 }, 60);
    expect(centreOf(view).x).toBe(100);
    expect(centreOf(view).y).toBe(1525);
  });
});

describe('tabOpeningView', () => {
  const big = () => {
    const els: CanvasElement[] = [];
    for (let i = 0; i < 20; i += 1)
      els.push(shape(`s${i}`, (i % 5) * 400, Math.floor(i / 5) * 300));
    for (let i = 1; i < 20; i += 1) els.push(arrow(`a${i}`, 's7', `s${i === 7 ? 0 : i}`));
    return els;
  };

  it('is Fit to Screen off a phone', () => {
    const els = big();
    expect(tabOpeningView(canvas(), els, false)).toEqual(tabFitView(canvas(), els));
  });

  it('just fits a small diagram on a phone', () => {
    const els = [shape('a', 0, 0), shape('b', 0, 200)];
    const fit = tabFitView(canvas(), els)!;
    expect(fit.zoom).toBeGreaterThanOrEqual(PHONE_READABLE_ZOOM);
    expect(tabOpeningView(canvas(), els, true)).toEqual(fit);
  });

  it('focuses a big diagram on its main element at a readable zoom on a phone', () => {
    const els = big();
    expect(tabFitView(canvas(), els)!.zoom).toBeLessThan(PHONE_READABLE_ZOOM);
    const view = tabOpeningView(canvas(), els, true)!;
    expect(view.zoom).toBe(PHONE_READABLE_ZOOM);
    // s7 sits at (800, 300); its centre is (850, 325). The content (1700 x 950) is wider than the padded screen at
    // 60%, so x stays on s7; it is shorter than the screen, so y centres on the content.
    expect(centreOf(view)).toEqual({ x: 850, y: 475 });
  });

  // Work Tracker 1200: a template-sized board (C4 Component, about 1100 x 900) lands at the readable zoom on a
  // 390-wide phone, showing its whole height and several of its boxes across rather than one box at 100%.
  it('lands a template-sized board on a phone at the readable zoom, its whole height in view', () => {
    const els: CanvasElement[] = [];
    for (let i = 0; i < 9; i += 1)
      els.push(shape(`c${i}`, (i % 3) * 500, Math.floor(i / 3) * 400, 160, 80));
    for (let i = 1; i < 9; i += 1) els.push(arrow(`a${i}`, 'c4', `c${i === 4 ? 0 : i}`));
    const view = tabOpeningView(canvas(), els, true)!;
    expect(tabFitView(canvas(), els)!.zoom).toBeLessThan(PHONE_READABLE_ZOOM);
    expect(view.zoom).toBe(PHONE_READABLE_ZOOM);
    // The canvas shows 390 / 0.6 = 650 x 700 / 0.6 = 1167 canvas px: every row, and the hub's neighbours either side.
    const c = centreOf(view);
    const seen = { left: c.x - 325, right: c.x + 325, top: c.y - 583, bottom: c.y + 583 };
    expect(seen.top).toBeLessThanOrEqual(0);
    expect(seen.bottom).toBeGreaterThanOrEqual(880);
    expect(seen.left).toBeLessThanOrEqual(500);
    expect(seen.right).toBeGreaterThanOrEqual(660);
  });

  it('leaves an empty tab and an unmeasured canvas as Fit to Screen has them', () => {
    expect(tabOpeningView(canvas(), [], true)).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
    expect(tabOpeningView(null, big(), true)).toBeNull();
  });
});

// "On a phone a template opens fitted" (Work Tracker 1787): the whole template when it reads fitted, else its width
// fitted with its top-left (the title) in view.
describe('templateOpeningView', () => {
  // Where a canvas point shows on the 390 x 700 canvas (it scales about its middle).
  const onScreen = (
    view: { zoom: number; offset: { x: number; y: number } },
    x: number,
    y: number,
  ) => ({
    x: view.zoom * (x + view.offset.x) + 195 * (1 - view.zoom),
    y: view.zoom * (y + view.offset.y) + 350 * (1 - view.zoom),
  });
  // A flowchart-like template: a title at its top-left, a column of steps and a branch to the right.
  const flow = (rows: number, wide = 600) => {
    const els: CanvasElement[] = [box('text', 'title', 0, 0, 300, 40)];
    for (let i = 0; i < rows; i += 1) els.push(shape(`s${i}`, 100, 100 + i * 160, 200, 80));
    els.push(shape('side', wide - 200, 400, 200, 80));
    for (let i = 1; i < rows; i += 1) els.push(arrow(`a${i}`, `s${i - 1}`, `s${i}`));
    return els;
  };

  it('is Fit to Screen off a phone, and on a phone while the fit reads', () => {
    const big = flow(12);
    expect(templateOpeningView(canvas(), big, false)).toEqual(tabFitView(canvas(), big));
    const small = flow(2, 300);
    const fit = tabFitView(canvas(), small)!;
    expect(fit.zoom).toBeGreaterThanOrEqual(PHONE_TEMPLATE_MIN_ZOOM);
    expect(templateOpeningView(canvas(), small, true)).toEqual(fit);
  });

  it('fits a tall template to its width, title at the top-left, never the focus view', () => {
    const els = flow(12);
    expect(tabFitView(canvas(), els)!.zoom).toBeLessThan(PHONE_TEMPLATE_MIN_ZOOM);
    const view = templateOpeningView(canvas(), els, true)!;
    // 390 less 20 px each side, over the 600 px wide template.
    expect(view.zoom).toBeCloseTo(350 / 600, 5);
    const title = onScreen(view, 0, 0);
    expect(title.x).toBeCloseTo(20, 5);
    expect(title.y).toBeCloseTo(60, 5);
    // The right edge lands at the other margin: the whole width shows.
    expect(onScreen(view, 600, 0).x).toBeCloseTo(370, 5);
    expect(view).not.toEqual(tabOpeningView(canvas(), els, true));
  });

  it("opens a template too wide to read fitted to width at the floor, its title's corner in view", () => {
    const els = flow(12, 2000);
    const view = templateOpeningView(canvas(), els, true)!;
    expect(view.zoom).toBe(PHONE_TEMPLATE_MIN_ZOOM);
    expect(onScreen(view, 0, 0)).toEqual({ x: 20, y: 60 });
  });

  // A mind map: no title, a hub in the middle and branches far out either side, too wide to read fitted.
  it('opens a wide template with no title on its main element, centred down the screen', () => {
    const els: CanvasElement[] = [shape('hub', 1000, 200, 300, 200)];
    for (let i = 0; i < 6; i += 1) {
      els.push(shape(`l${i}`, 0, i * 100, 160, 60), shape(`r${i}`, 2140, i * 100, 160, 60));
      els.push(arrow(`al${i}`, 'hub', `l${i}`), arrow(`ar${i}`, 'hub', `r${i}`));
    }
    const view = templateOpeningView(canvas(), els, true)!;
    expect(view.zoom).toBe(PHONE_TEMPLATE_MIN_ZOOM);
    // The hub's centre (1150, 300) at the screen's middle across; the content (560 tall, 280 on screen) centred
    // in the band between the 60 px margins.
    const hub = onScreen(view, 1150, 300);
    expect(hub.x).toBeCloseTo(195, 5);
    expect(onScreen(view, 0, 280).y).toBeCloseTo(350, 5);
  });

  it('keeps the title clear of the example tray while the examples are untouched', () => {
    const sticky = {
      ...shape('note', 100, 0),
      type: 'sticky',
      label: 'An example idea',
    } as CanvasElement;
    const els = [...flow(12), ...markTemplateExamples([sticky])];
    const strip = document.createElement('div');
    strip.setAttribute('data-toolbar-palette', '');
    const palette = document.createElement('div');
    palette.setAttribute('data-tour-id', 'palette');
    palette.getBoundingClientRect = () =>
      ({ left: 0, top: 10, right: 390, bottom: 70, width: 390, height: 60 }) as DOMRect;
    strip.append(palette);
    document.body.append(strip);
    const view = templateOpeningView(canvas(), els, true)!;
    // Below the strip's bottom (70) and the tray's allowance under it.
    expect(onScreen(view, 0, 0).y).toBeGreaterThanOrEqual(70 + EXAMPLE_TRAY_ALLOWANCE_PX);
  });

  it('leaves an empty tab and an unmeasured canvas as Fit to Screen has them', () => {
    expect(templateOpeningView(canvas(), [], true)).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
    expect(templateOpeningView(null, flow(12), true)).toBeNull();
  });
});

describe('titleFirstView', () => {
  it('never zooms in past 100%, and centres a thin template across', () => {
    const view = titleFirstView(
      { width: 390, height: 700 },
      { x: 0, y: 0, width: 100, height: 3000 },
      { x: 20, top: 60, bottom: 60 },
    );
    expect(view.zoom).toBe(1);
    // Centred across: the 100 px column's middle at the canvas's middle.
    expect(view.offset.x).toBe(195 - 50);
    expect(view.offset.y).toBe(60);
  });

  it('survives a zero-width content box', () => {
    const view = titleFirstView(
      { width: 390, height: 700 },
      { x: 5, y: 5, width: 0, height: 0 },
      { x: 20, top: 60, bottom: 60 },
    );
    expect(view.zoom).toBe(1);
    expect(Number.isFinite(view.offset.x) && Number.isFinite(view.offset.y)).toBe(true);
  });
});

describe('hasTitleAtTop', () => {
  it('is a text element at the top of the content, not a caption below it', () => {
    const content = { x: 0, y: 0, width: 600, height: 900 };
    expect(hasTitleAtTop([box('text', 't', 0, 4, 300, 40), shape('a', 0, 100)], content)).toBe(
      true,
    );
    expect(hasTitleAtTop([shape('a', 0, 0), box('text', 'c', 0, 800, 300, 40)], content)).toBe(
      false,
    );
  });
});
