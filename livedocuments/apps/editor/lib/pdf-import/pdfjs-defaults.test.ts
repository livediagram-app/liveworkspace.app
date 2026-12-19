// @vitest-environment jsdom

// The blueprint's "pdfjs.ts": what openPdf uses when nothing is handed in. PDF.js's module is loaded once, by dynamic
// import; its parsing worker is made from this folder's worker file, and the renderer worker only where a worker can
// draw (OffscreenCanvas).
import { afterEach, describe, expect, it, vi } from 'vitest';

const getDocument = vi.fn(() => ({
  promise: Promise.resolve({ numPages: 1, loadingTask: { destroy: async () => {} } }),
  destroy: async () => {},
}));
const GlobalWorkerOptions = { rendererPorts: [] as unknown[] };
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  getDocument,
  GlobalWorkerOptions,
  PDFWorker: { create: () => ({ destroy: () => {} }) },
  AnnotationMode: { ENABLE: 1 },
}));
const inPage = vi.fn();
vi.mock('pdfjs-dist/legacy/build/pdf.worker.mjs', () => {
  inPage();
  return {};
});

const made: string[] = [];
class StubWorker {
  constructor(url: URL) {
    made.push(new URL(String(url)).pathname.split('/').pop()!);
  }
  addEventListener() {}
  terminate() {}
}

afterEach(() => {
  vi.unstubAllGlobals();
  made.length = 0;
});

describe('openPdf defaults', () => {
  it('makes the parsing worker, and the renderer worker where OffscreenCanvas exists', async () => {
    vi.stubGlobal('Worker', StubWorker);
    const { openPdf } = await import('./pdfjs');
    await (await openPdf(new Uint8Array(1))).destroy();
    expect(made).toEqual(['pdf.worker.ts']);
    vi.stubGlobal('OffscreenCanvas', class {});
    await openPdf(new Uint8Array(1));
    expect(made).toEqual(['pdf.worker.ts', 'pdf-renderer.worker.ts', 'pdf.worker.ts']);
    expect(GlobalWorkerOptions.rendererPorts).toHaveLength(1);
    expect(inPage).not.toHaveBeenCalled();
  });

  it('reads on the page where the browser has no workers', async () => {
    vi.stubGlobal('Worker', undefined);
    const { openPdf } = await import('./pdfjs');
    await openPdf(new Uint8Array(1));
    expect(made).toEqual([]);
    expect(inPage).toHaveBeenCalledOnce();
  });
});
