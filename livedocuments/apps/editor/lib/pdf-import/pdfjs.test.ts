// @vitest-environment jsdom

// docs/specs/020-import-export/pdf-import.md "Untrusted files", "Performance"; the blueprint's "pdfjs.ts": PDF.js
// faked, its wiring real: the workers it is handed and ends, a password or a broken file named, a page drawn on
// white at the asked size and its text read.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPdf, PDF_WASM_FILES, PdfBinaryData } from './pdfjs';
import { PdfImportError } from './errors';

type Listener = () => void;
class FakeWorker {
  terminated = false;
  listeners: Listener[] = [];
  addEventListener(_type: 'error', fn: Listener) {
    this.listeners.push(fn);
  }
  fail() {
    for (const fn of this.listeners) fn();
  }
  terminate() {
    this.terminated = true;
  }
}

const run = (str: string, x: number, hasEOL = false) => ({
  str,
  hasEOL,
  dir: 'ltr',
  transform: [12, 0, 0, 12, x, 700],
});

function fakePdfjs(open: (params: Record<string, unknown>) => Promise<unknown>) {
  const renders: Record<string, unknown>[] = [];
  const workerDestroyed = vi.fn();
  const loadingDestroyed = vi.fn(async () => {});
  const cleanup = vi.fn();
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({
      width: 960 * scale,
      height: 540 * scale,
      scale,
    }),
    getTextContent: async () => ({
      items: [
        run('Hello', 10, true),
        { type: 'beginMarkedContent' },
        // As PDF.js gives a line whose fonts change: its spaces are runs of their own.
        run('Note', 10),
        run(':', 40),
        run(' ', 44),
        run('un', 48),
        run('finished', 60),
        // A cell drawn back to the left on the same line, no space given.
        run('cell', 20),
      ],
    }),
    render: (params: Record<string, unknown>) => {
      renders.push(params);
      return { promise: Promise.resolve() };
    },
    cleanup,
  };
  const doc = {
    numPages: 2,
    getPage: vi.fn(async () => page),
    loadingTask: { destroy: loadingDestroyed },
  };
  const getDocument = vi.fn((params: Record<string, unknown>) => ({
    promise: open(params).then(() => doc),
    destroy: vi.fn(async () => {}),
  }));
  const pdfjs = {
    getDocument,
    GlobalWorkerOptions: { rendererPorts: [] as unknown[] },
    PDFWorker: {
      create: vi.fn(({ port }: { port: unknown }) => ({ port, destroy: workerDestroyed })),
    },
    AnnotationMode: { ENABLE: 1 },
  };
  return { pdfjs, getDocument, renders, workerDestroyed, loadingDestroyed, cleanup };
}

// The fake stands in for the module's type; only the members openPdf uses exist.
type Pdfjs = Parameters<typeof openPdf>[1] extends (() => Promise<infer M>) | undefined ? M : never;
const loader = (pdfjs: unknown) => async () => pdfjs as Pdfjs;
const named = (name: string) => Object.assign(new Error(name), { name });

function workers(parser: FakeWorker | null, renderer: FakeWorker | null) {
  return {
    parser: () => parser as unknown as Worker | null,
    renderer: () => renderer as unknown as Worker | null,
    inPage: vi.fn(async () => {}),
  };
}

afterEach(() => vi.restoreAllMocks());

describe('PdfBinaryData', () => {
  it('serves JBIG2 and OpenJPEG from the bundled pdfjs-dist assets', () => {
    expect(Object.keys(PDF_WASM_FILES).sort()).toEqual(['jbig2.wasm', 'openjpeg.wasm']);
    for (const [name, url] of Object.entries(PDF_WASM_FILES)) {
      expect(url().pathname.endsWith(`/pdfjs-dist/wasm/${name}`)).toBe(true);
    }
  });

  it('fetches a decoder’s bytes', async () => {
    const fetched = vi.fn(async (_url: URL) => new Response(new Uint8Array([0, 97, 115, 109])));
    vi.stubGlobal('fetch', fetched);
    const bytes = await new PdfBinaryData().fetch({ kind: 'wasmUrl', filename: 'jbig2.wasm' });
    expect([...bytes]).toEqual([0, 97, 115, 109]);
    expect(String(fetched.mock.calls[0]![0])).toMatch(/pdfjs-dist\/wasm\/jbig2\.wasm$/);
    vi.unstubAllGlobals();
  });

  it('refuses a file it does not ship, and a decoder that fails to load', async () => {
    const data = new PdfBinaryData();
    await expect(data.fetch({ kind: 'cMapUrl', filename: 'jbig2.wasm' })).rejects.toThrow(
      'ships no cMapUrl',
    );
    await expect(data.fetch({ kind: 'wasmUrl', filename: 'qcms_bg.wasm' })).rejects.toThrow(
      'ships no wasmUrl',
    );
    vi.stubGlobal('fetch', async () => new Response('gone', { status: 404 }));
    await expect(data.fetch({ kind: 'wasmUrl', filename: 'openjpeg.wasm' })).rejects.toThrow(
      'openjpeg.wasm: 404',
    );
    vi.unstubAllGlobals();
  });
});

describe('openPdf', () => {
  it('reads the file in its worker, draws in the renderer worker, and ends both', async () => {
    const fake = fakePdfjs(async () => {});
    const parser = new FakeWorker();
    const renderer = new FakeWorker();
    const w = workers(parser, renderer);
    const bytes = new Uint8Array([1, 2, 3]);
    const source = await openPdf(bytes, loader(fake.pdfjs), w);
    expect(source.numPages).toBe(2);
    expect(fake.pdfjs.GlobalWorkerOptions.rendererPorts).toEqual([renderer]);
    const params = fake.getDocument.mock.calls[0]![0];
    expect(params).toMatchObject({ useSystemFonts: true, enableXfa: false, stopAtErrors: false });
    // The image decoders come from the page, through PdfBinaryData (D83).
    expect(params).toMatchObject({
      useWasm: true,
      useWorkerFetch: false,
      BinaryDataFactory: PdfBinaryData,
    });
    // A copy: PDF.js may take the buffer it is given.
    expect(params.data).toEqual(bytes);
    expect(params.data).not.toBe(bytes);
    expect(w.inPage).not.toHaveBeenCalled();

    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      this: HTMLCanvasElement,
      done: BlobCallback,
      type?: string,
    ) {
      done(new Blob([`${this.width}x${this.height}`], { type }));
    });
    const page = await source.page(1);
    expect([page.widthPt, page.heightPt]).toEqual([960, 540]);
    expect(await page.text()).toBe('Hello\nNote: unfinished cell');
    const blob = await page.render(1920, 1080);
    expect(blob.type).toBe('image/webp');
    expect(await blob.text()).toBe('1920x1080');
    expect(fake.renders[0]).toMatchObject({ background: 'white', annotationMode: 1 });
    expect((fake.renders[0]!.viewport as { scale: number }).scale).toBe(2);
    expect((fake.renders[0]!.canvas as HTMLCanvasElement).width).toBe(0);
    page.release();
    expect(fake.cleanup).toHaveBeenCalled();

    await source.destroy();
    expect(fake.loadingDestroyed).toHaveBeenCalled();
    expect(fake.workerDestroyed).toHaveBeenCalled();
    expect([parser.terminated, renderer.terminated]).toEqual([true, true]);
    expect(fake.pdfjs.GlobalWorkerOptions.rendererPorts).toEqual([]);
  });

  it('rejects a draw the canvas gives no picture for', async () => {
    const fake = fakePdfjs(async () => {});
    const source = await openPdf(
      new Uint8Array(1),
      loader(fake.pdfjs),
      workers(new FakeWorker(), null),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done: BlobCallback) =>
      done(null),
    );
    await expect((await source.page(1)).render(10, 10)).rejects.toThrow('canvas gave no picture');
  });

  it('reads on the page where there are no workers', async () => {
    const fake = fakePdfjs(async () => {});
    const w = workers(null, null);
    await openPdf(new Uint8Array(1), loader(fake.pdfjs), w);
    expect(w.inPage).toHaveBeenCalledOnce();
    expect(fake.getDocument.mock.calls[0]![0]).not.toHaveProperty('worker');
    expect(fake.pdfjs.GlobalWorkerOptions.rendererPorts).toEqual([]);
  });

  it('reads on the page when its worker fails to start', async () => {
    const parser = new FakeWorker();
    let first = true;
    const fake = fakePdfjs(() => {
      if (!first) return Promise.resolve();
      first = false;
      queueMicrotask(() => parser.fail());
      return new Promise(() => {});
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const w = workers(parser, null);
    const source = await openPdf(new Uint8Array(1), loader(fake.pdfjs), w);
    expect(source.numPages).toBe(2);
    expect(w.inPage).toHaveBeenCalledOnce();
    expect(parser.terminated).toBe(true);
    expect(fake.getDocument).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalled();
  });

  it('names a password-protected file and a broken one, ending the workers', async () => {
    for (const [error, failure] of [
      [named('PasswordException'), 'password'],
      [named('InvalidPDFException'), 'not-a-pdf'],
      [new Error('not named'), 'not-a-pdf'],
    ] as const) {
      const fake = fakePdfjs(() => Promise.reject(error));
      const parser = new FakeWorker();
      const renderer = new FakeWorker();
      const thrown = await openPdf(
        new Uint8Array(1),
        loader(fake.pdfjs),
        workers(parser, renderer),
      ).catch((e: unknown) => e);
      expect(thrown).toBeInstanceOf(PdfImportError);
      expect((thrown as PdfImportError).failure).toBe(failure);
      expect([parser.terminated, renderer.terminated]).toEqual([true, true]);
      expect(fake.pdfjs.GlobalWorkerOptions.rendererPorts).toEqual([]);
    }
  });
});
