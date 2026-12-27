// @vitest-environment jsdom
// The redacted capture (liveworkspace/docs/specs/007-community/feedback.md "Capturing part of the screen"): the window
// drawn with every text transparent, without Send Feedback's own UI, the area cut from it, its lines barred, then
// encoded under the cap. modern-screenshot draws
// only in a real browser, so a stand-in records what it was asked; the canvases are stand-ins too.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const drawn = vi.hoisted(() => ({
  options: null as Record<string, unknown> | null,
  node: null as Node | null,
  fail: false,
  canvas: null as unknown,
}));

type FakeCanvas = {
  width: number;
  height: number;
  ownerDocument: Document;
  calls: unknown[][];
  getContext: () => unknown;
  toBlob: (cb: (b: Blob | null) => void, type: string, q?: number) => void;
};

// Each canvas's blob size, by its width: the first encodings can be made too big.
let blobBytes: (width: number) => number;
let webp = true;

function fakeCanvas(width: number, height: number): FakeCanvas {
  const calls: unknown[][] = [];
  const canvas: FakeCanvas = {
    width,
    height,
    ownerDocument: document,
    calls,
    getContext: () => ({
      canvas,
      fillStyle: '',
      imageSmoothingEnabled: true,
      fillRect: (...a: unknown[]) => calls.push(['fillRect', ...a]),
      beginPath: () => {},
      fill: () => calls.push(['fill']),
      roundRect: (...a: unknown[]) => calls.push(['roundRect', ...a]),
      drawImage: (...a: unknown[]) => calls.push(['drawImage', ...a.slice(1)]),
    }),
    toBlob: (cb, type) =>
      cb(new Blob([new Uint8Array(blobBytes(canvas.width))], { type: webp ? type : 'image/png' })),
  };
  return canvas;
}

vi.mock('modern-screenshot', () => ({
  domToCanvas: async (node: Node, options: Record<string, unknown>) => {
    drawn.node = node;
    drawn.options = options;
    if (drawn.fail) throw new Error('tainted');
    drawn.canvas = fakeCanvas(800, 600);
    return drawn.canvas;
  },
}));

const capture = await import('./capture');
const {
  FEEDBACK_UI_ATTR,
  screenArea,
  REDACT_CSS,
  addRedactStyle,
  base64Of,
  captureRedacted,
  encodeWithin,
  keepInDrawing,
} = capture;

beforeEach(() => {
  drawn.options = null;
  drawn.fail = false;
  webp = true;
  blobBytes = () => 10;
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) =>
    tag === 'canvas' ? (fakeCanvas(0, 0) as unknown as HTMLElement) : create(tag),
  );
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  Object.defineProperty(window, 'innerWidth', { value: 1600, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 1200, configurable: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.documentElement.classList.remove('dark');
});

describe('the copy that is drawn', () => {
  it('paints every text transparent, in HTML and SVG, generated content and placeholders too', () => {
    for (const rule of [
      'color: transparent !important',
      '-webkit-text-fill-color: transparent !important',
      '*::before',
      '*::after',
      '::placeholder',
      'text, tspan, textPath { fill: transparent !important',
    ])
      expect(REDACT_CSS).toContain(rule);
  });

  it('adds the style to an HTML copy, and an SVG style to an SVG copy', () => {
    const div = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
    addRedactStyle(div);
    expect(div.lastElementChild!.tagName).toBe('STYLE');
    expect(div.lastElementChild!.textContent).toBe(REDACT_CSS);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    addRedactStyle(svg);
    expect(svg.lastElementChild!.namespaceURI).toBe('http://www.w3.org/2000/svg');
    addRedactStyle(document.createTextNode('x'));
  });

  // A gradient clipped to the letters paints them whatever their colour, so the clip goes as well.
  it('draws no background in the shape of its text', () => {
    const everything = REDACT_CSS.slice(0, REDACT_CSS.indexOf('}'));
    expect(everything.startsWith('*, *::before, *::after {')).toBe(true);
    expect(everything).toContain('; background-clip: border-box !important;');
    expect(everything).toContain('-webkit-background-clip: border-box !important;');
  });

  it("leaves Send Feedback's own UI out", () => {
    const ui = document.createElement('div');
    ui.setAttribute(FEEDBACK_UI_ATTR, '');
    expect(keepInDrawing(ui)).toBe(false);
    expect(keepInDrawing(document.createElement('div'))).toBe(true);
    expect(keepInDrawing(document.createTextNode('x'))).toBe(true);
  });
});

describe('captureRedacted', () => {
  function page() {
    document.body.innerHTML = '<div id="el"><p>Secret plan</p></div>';
    Range.prototype.getClientRects = () =>
      [{ left: 110, top: 60, width: 100, height: 20 }] as unknown as DOMRectList;
  }
  afterEach(() => {
    delete (Range.prototype as Partial<Range>).getClientRects;
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('draws the window as it shows with no fonts, no Send Feedback UI and every text transparent, cuts the area and bars its lines', async () => {
    page();
    Object.defineProperty(window, 'scrollY', { value: 40, configurable: true });
    const shot = await captureRedacted({ x: 100, y: 50, width: 400, height: 300 });
    expect(drawn.node).toBe(document.documentElement);
    expect(drawn.options).toMatchObject({
      scale: 1,
      width: 1600,
      height: 1200,
      font: false,
      filter: keepInDrawing,
      onCloneNode: addRedactStyle,
      // Shifted to its scroll, not transformed, so what is fixed stays where it shows.
      style: { position: 'relative', left: '0px', top: '-40px' },
    });
    expect(shot).toEqual({
      screenshot: { type: 'image/webp', data: expect.any(String) },
      url: 'blob:preview',
      width: 200,
      height: 150,
    });
    // The drawing is half the window's size (800 of 1,600): the area is cut at half its place, and the line's bar
    // drawn at half its box within the area, its middle 70%.
    const out = vi
      .mocked(document.createElement)
      .mock.results.find((r) => (r.value as FakeCanvas).width === 200)!.value as FakeCanvas;
    expect(out.calls[0]).toEqual(['drawImage', 50, 25, 200, 150, 0, 0, 200, 150]);
    expect(out.calls).toContainEqual(['roundRect', 5, 6.5, 50, 7, 1.5]);
  });

  it('draws the whole window, scaled so its long side is at most 1,600 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 3200, configurable: true });
    const shot = await captureRedacted(screenArea());
    expect(drawn.options).toMatchObject({ scale: 0.5, width: 3200, height: 1200 });
    expect(shot).not.toBeNull();
  });

  it('falls back to PNG where the browser makes no WebP', async () => {
    webp = false;
    const shot = await captureRedacted({ x: 0, y: 0, width: 100, height: 100 });
    expect(shot!.screenshot.type).toBe('image/png');
  });

  it('gives nothing when the drawing fails, or the area has no size', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    drawn.fail = true;
    expect(await captureRedacted({ x: 0, y: 0, width: 100, height: 100 })).toBeNull();
    drawn.fail = false;
    expect(await captureRedacted({ x: 0, y: 0, width: 0, height: 100 })).toBeNull();
  });

  it('gives nothing when no encoding fits the cap', async () => {
    blobBytes = () => 2_000_000;
    expect(await captureRedacted({ x: 0, y: 0, width: 100, height: 100 })).toBeNull();
  });
});

describe('encodeWithin', () => {
  it('shrinks the drawing by a quarter each time until it fits', async () => {
    blobBytes = (w) => (w > 500 ? 2_000 : 100);
    const out = await encodeWithin(fakeCanvas(1000, 800) as unknown as HTMLCanvasElement, 1_000);
    expect(out).toMatchObject({ width: 422, height: 338, type: 'image/webp' });
  });

  it('gives up after four tries', async () => {
    blobBytes = () => 2_000;
    expect(
      await encodeWithin(fakeCanvas(1000, 800) as unknown as HTMLCanvasElement, 1_000),
    ).toBeNull();
  });
});

describe('base64Of', () => {
  it("reads a blob's bytes as base64, a chunk at a time", async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256);
    const data = await base64Of(new Blob([bytes]));
    expect(atob(data).length).toBe(70_000);
    expect(atob(data).charCodeAt(69_999)).toBe(69_999 % 256);
  });
});
