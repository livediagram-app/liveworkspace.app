import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfFailed } from './doc';
import { RANGE_CHUNK_BYTES, openPdf } from './pdfjs';

// liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF": how PDF.js is asked, and what its answers become.

type Params = Record<string, unknown> & {
  BinaryDataFactory: new () => { fetch: (q: object) => Promise<Uint8Array> };
};
const made = vi.hoisted(() => ({
  asked: [] as unknown[],
  /** What the document promises: a document, an error, or nothing ever. */
  answer: (async () => null) as () => Promise<unknown>,
  ended: 0,
  task: null as { onProgress?: (p: { loaded: number; total: number }) => void } | null,
}));
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  AnnotationMode: { ENABLE: 1 },
  PDFWorker: { create: ({ port }: { port: unknown }) => ({ port, destroy: () => {} }) },
  TextLayer: class {
    textDivs: HTMLElement[] = [];
    container: HTMLElement;
    constructor({ container }: { container: HTMLElement }) {
      this.container = container;
    }
    async render() {
      const span = document.createElement('span');
      this.container.append(span);
      this.textDivs.push(span);
    }
    cancel() {}
  },
  getDocument: (params: unknown) => {
    made.asked.push(params);
    made.task = {};
    return Object.assign(made.task, {
      promise: made.answer(),
      destroy: async () => {
        made.ended += 1;
      },
    });
  },
}));
const onPage = vi.hoisted(() => vi.fn());
vi.mock('pdfjs-dist/legacy/build/pdf.worker.mjs', () => {
  onPage();
  return {};
});

class StubWorker extends EventTarget {
  static all: StubWorker[] = [];
  terminated = false;
  url: string;
  constructor(url: URL) {
    super();
    this.url = String(url);
    StubWorker.all.push(this);
  }
  terminate() {
    this.terminated = true;
  }
}

const viewport = {
  width: 100,
  height: 200,
  convertToViewportPoint: (x: number, y: number) => [x, 200 - y],
};
const page = {
  getViewport: ({ scale }: { scale: number }) => ({
    ...viewport,
    width: 100 * scale,
    height: 200 * scale,
    convertToViewportPoint: viewport.convertToViewportPoint,
  }),
  getTextContent: async () => ({
    items: [
      { str: 'one', hasEOL: true },
      { type: 'beginMarkedContent' },
      { str: 'two', hasEOL: false },
    ],
  }),
  getAnnotations: async () => [
    { subtype: 'Link', rect: [10, 20, 30, 40], url: 'https://example.com/' },
    { subtype: 'Link', rect: [0, 0, 5, 5], url: 'javascript:alert(1)' },
    { subtype: 'Link', rect: [0, 0, 5, 5], unsafeUrl: 'file:///etc/passwd' },
    { subtype: 'Link', rect: [0, 0, 5, 5], dest: 'chapter' },
    { subtype: 'Link', rect: [0, 0, 5, 5], dest: [2] },
    { subtype: 'Link', rect: [0, 0, 5, 5], dest: 'nowhere' },
    { subtype: 'Link', rect: [0, 0, 5, 5], dest: [{ num: 9 }] },
    { subtype: 'Link', url: 'https://example.com/' },
    { subtype: 'Widget', rect: [0, 0, 5, 5], url: 'https://example.com/' },
  ],
  render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
  cleanup: vi.fn(),
};
const doc = {
  numPages: 4,
  getPage: vi.fn(async (_: number) => page),
  getDestination: async (name: string) => (name === 'chapter' ? [{ num: 3 }] : null),
  getPageIndex: async ({ num }: { num: number }) => {
    if (num === 9) throw new Error('no such page');
    return 1;
  },
};
const named = (name: string, more: object = {}) =>
  Object.assign(new Error(name), { name, ...more });
const source = { url: 'https://files.example/a?sig=1' };

beforeEach(() => {
  vi.stubGlobal('Worker', StubWorker);
  made.answer = async () => doc;
});
afterEach(() => {
  made.asked.length = 0;
  made.ended = 0;
  StubWorker.all = [];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('how a PDF is asked for', () => {
  it('reads it in large pieces, never ahead, with no form scripts, in a worker of its own', async () => {
    const onProgress = vi.fn();
    const opened = await openPdf({ source, onProgress });
    const asked = made.asked[0] as Params;
    expect(asked).toMatchObject({
      url: source.url,
      rangeChunkSize: RANGE_CHUNK_BYTES,
      disableAutoFetch: true,
      disableStream: true,
      enableXfa: false,
    });
    expect(StubWorker.all).toHaveLength(1);
    expect(StubWorker.all[0]!.url).toMatch(/pdf\.worker/);
    made.task!.onProgress!({ loaded: 1, total: 2 });
    expect(onProgress).toHaveBeenCalledWith(1, 2);
    opened.destroy();
    expect(StubWorker.all[0]!.terminated).toBe(true);
    expect(made.ended).toBe(1);
  });

  it('gives PDF.js its picture decoders from the bundle, and nothing else', async () => {
    await openPdf({ source });
    const data = new (made.asked[0] as Params).BinaryDataFactory();
    const fetched = vi.fn(async () => new Response(new Uint8Array([1, 2])));
    vi.stubGlobal('fetch', fetched);
    expect(await data.fetch({ kind: 'wasmUrl', filename: 'jbig2.wasm' })).toHaveLength(2);
    expect(await data.fetch({ kind: 'wasmUrl', filename: 'openjpeg.wasm' })).toHaveLength(2);
    expect(String((fetched.mock.calls as unknown[][])[0]![0])).toContain('jbig2');
    await expect(data.fetch({ kind: 'wasmUrl', filename: 'quickjs.wasm' })).rejects.toThrow();
    await expect(data.fetch({ kind: 'cMapUrl', filename: 'x' })).rejects.toThrow();
    fetched.mockResolvedValue(new Response('', { status: 404 }));
    await expect(data.fetch({ kind: 'wasmUrl', filename: 'jbig2.wasm' })).rejects.toThrow('404');
  });

  it('hands over a copy of bytes it is given', async () => {
    const data = new Uint8Array([1, 2, 3]);
    await openPdf({ source: { data } });
    const asked = made.asked[0] as { data: Uint8Array };
    expect(asked.data).toEqual(data);
    expect(asked.data.buffer).not.toBe(data.buffer);
  });

  it('reads on the page where a worker won’t start, or there is none', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    made.answer = () => (made.asked.length === 1 ? new Promise(() => {}) : Promise.resolve(doc));
    const opening = openPdf({ source });
    await vi.waitFor(() => expect(made.asked).toHaveLength(1));
    StubWorker.all[0]!.dispatchEvent(new Event('error'));
    expect((await opening).pages).toBe(4);
    expect(made.asked[1]).not.toHaveProperty('worker');
    expect(onPage).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    vi.stubGlobal('Worker', undefined);
    expect((await openPdf({ source })).pages).toBe(4);
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    expect((await openPdf({ source })).pages).toBe(4);
  });

  it('stops when told to', async () => {
    made.answer = () => new Promise(() => {});
    const stop = new AbortController();
    const opening = openPdf({ source, signal: stop.signal });
    await vi.waitFor(() => expect(made.asked).toHaveLength(1));
    stop.abort();
    await expect(opening).rejects.toHaveProperty('name', 'AbortError');
    expect(StubWorker.all[0]!.terminated).toBe(true);
    await expect(openPdf({ source, signal: stop.signal })).rejects.toHaveProperty(
      'name',
      'AbortError',
    );
  });

  it.each([
    [named('PasswordException'), 'locked', undefined],
    [named('InvalidPDFException'), 'broken', undefined],
    [named('ResponseException', { status: 404 }), 'gone', 404],
    [named('ResponseException', { status: 503 }), 'offline', 503],
    [Object.assign(new Error('Failed to fetch'), { name: 'UnknownErrorException' }), 'offline', 0],
  ] as const)('says why it didn’t open: %s', async (error, why, status) => {
    made.answer = async () => {
      throw error;
    };
    const failure = await openPdf({ source }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(PdfFailed);
    expect(failure).toMatchObject({ why, status });
    expect(StubWorker.all[0]!.terminated).toBe(true);
  });
});

describe('an open PDF', () => {
  it('draws a page on white, its notes with it, at the size asked', async () => {
    const first = await (await openPdf({ source })).page(1);
    expect(first.size).toEqual({ width: 100, height: 200 });
    const canvas = document.createElement('canvas');
    await first.draw(canvas, 2, new AbortController().signal);
    expect([canvas.width, canvas.height]).toEqual([200, 400]);
    expect(page.render).toHaveBeenLastCalledWith(
      expect.objectContaining({ canvas, background: 'white', annotationMode: 1 }),
    );
    first.release();
    expect(page.cleanup).toHaveBeenCalled();
  });

  it('stops drawing a page that leaves, and says why one failed', async () => {
    const first = await (await openPdf({ source })).page(1);
    let fail = (_: unknown) => {};
    const cancel = vi.fn(() => fail(named('RenderingCancelledException')));
    page.render.mockImplementationOnce(() => ({
      promise: new Promise<void>((_, reject) => {
        fail = reject;
      }),
      cancel,
    }));
    const stop = new AbortController();
    const drawing = first.draw(document.createElement('canvas'), 1, stop.signal);
    stop.abort();
    await expect(drawing).rejects.toHaveProperty('name', 'AbortError');
    expect(cancel).toHaveBeenCalled();
    page.render.mockImplementationOnce(() => ({
      promise: Promise.reject(named('ResponseException', { status: 403 })),
      cancel,
    }));
    await expect(
      first.draw(document.createElement('canvas'), 1, new AbortController().signal),
    ).rejects.toMatchObject({ why: 'gone' });
    doc.getPage.mockRejectedValueOnce(named('ResponseException', { status: 404 }));
    await expect((await openPdf({ source })).page(2)).rejects.toMatchObject({ why: 'gone' });
  });

  it('gives its words, and where each line ends', async () => {
    const opened = await openPdf({ source });
    expect(await opened.text(1)).toEqual([
      { str: 'one', ends: true },
      { str: 'two', ends: false },
    ]);
    const into = document.createElement('div');
    const runs = await (await opened.page(1)).writeText(into, new AbortController().signal);
    expect(runs).toEqual([into.firstChild]);
  });

  it('gives only links out to the web or an address, and to pages it has', async () => {
    const links = await (await (await openPdf({ source })).page(1)).links();
    expect(links.map((l) => l.href ?? l.page)).toEqual(['https://example.com/', 2, 3]);
    expect(links[0]).toMatchObject({ left: 0.1, top: 0.8, width: 0.2, height: 0.1 });
  });
});
