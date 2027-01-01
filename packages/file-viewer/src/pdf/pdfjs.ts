// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient declaration reaches a package importing this one no other way
/// <reference path="./pdfjs-worker-modules.d.ts" />
// PDF.js, loaded and its worker made (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF"). The only
// module that names pdfjs-dist; the viewer and describe reach it through import() alone, so PDF.js is a chunk of its own,
// fetched when a PDF opens. Nothing in a file runs: no scripting, no XFA, and PDF.js 6 has no eval path.

import { failureOfStatus } from '../failure';
import { PdfFailed, type OpenPdf, type PdfDoc, type PdfLink } from './doc';
import { safeLink } from './links';

type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
type Task = ReturnType<Pdfjs['getDocument']>;
type Opened = Awaited<Task['promise']>;
type Page = Awaited<ReturnType<Opened['getPage']>>;

/** What one range request asks for: few requests, as each is checked. */
export const RANGE_CHUNK_BYTES = 1024 * 1024;

// PDF.js's picture decoders, compiled to WebAssembly: JBIG2 (scanned black-and-white pages) and OpenJPEG (JPEG 2000).
// Each is an asset the bundler emits, fetched only when a page holds such a picture; without them it would draw blank.
const DECODERS: Readonly<Record<string, () => URL>> = {
  'jbig2.wasm': () => new URL('pdfjs-dist/wasm/jbig2.wasm', import.meta.url),
  'openjpeg.wasm': () => new URL('pdfjs-dist/wasm/openjpeg.wasm', import.meta.url),
};

// Where PDF.js's worker asks the page for a decoder's bytes. A file this does not ship (a CMap, a standard font) is
// refused, and PDF.js goes on without it.
class BundledData {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = kind === 'wasmUrl' ? DECODERS[filename]?.() : undefined;
    if (!url) throw new Error(`no ${kind} file ${filename}`);
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${filename}: ${answer.status}`);
    return new Uint8Array(await answer.arrayBuffer());
  }
}

let loading: Promise<Pdfjs> | null = null;
const loadPdfjs = () => {
  loading ??= import('pdfjs-dist/legacy/build/pdf.mjs');
  // A load that failed (offline) is tried again next time.
  loading.catch(() => {
    loading = null;
  });
  return loading;
};

const makeWorker = (): Worker | null => {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
};

// A worker that doesn't load (a blocked script, a chunk gone after a deploy) only says so in an error event; PDF.js
// would wait for it for ever.
class WorkerFailed extends Error {}

function failed(error: unknown): PdfFailed {
  if (error instanceof PdfFailed) return error;
  const { name, status } = (error ?? {}) as { name?: string; status?: number };
  if (name === 'PasswordException') return new PdfFailed('locked');
  // Nothing answered: the browser's own fetch error, which PDF.js hands on as unknown.
  if (name === 'UnknownErrorException' && /fetch|network|load failed/i.test(String(error)))
    return new PdfFailed('offline', 0);
  if (name === 'ResponseException' && typeof status === 'number')
    return new PdfFailed(failureOfStatus(status), status);
  return new PdfFailed('broken');
}

export const openPdf: OpenPdf = async ({ source, onProgress, signal }) => {
  const pdfjs = await loadPdfjs().catch(() => {
    throw new PdfFailed('offline');
  });
  signal?.throwIfAborted();

  const start = async (port: Worker | null) => {
    // No port: PDF.js reads the file on the page, with its worker's code loaded here.
    if (!port) await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    const worker = port ? pdfjs.PDFWorker.create({ port }) : undefined;
    const task = pdfjs.getDocument({
      // PDF.js gives the bytes it is handed to its worker, so it gets a copy.
      ...('url' in source ? { url: source.url } : { data: source.data.slice() }),
      ...(worker ? { worker } : {}),
      rangeChunkSize: RANGE_CHUNK_BYTES,
      disableStream: true,
      disableAutoFetch: true,
      enableXfa: false,
      useSystemFonts: true,
      disableWorkerRendering: true,
      useWasm: true,
      useWorkerFetch: false,
      BinaryDataFactory: BundledData,
    });
    const end = () => {
      void task.destroy().catch(() => undefined);
      worker?.destroy();
      port?.terminate();
    };
    if (onProgress)
      task.onProgress = ({ loaded, total }: { loaded: number; total: number }) =>
        onProgress(loaded, total);
    const stopped = new Promise<never>((_, reject) => {
      port?.addEventListener('error', () => reject(new WorkerFailed()));
      signal?.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), {
        once: true,
      });
    });
    stopped.catch(() => undefined);
    try {
      return { doc: await Promise.race([task.promise, stopped]), end };
    } catch (error) {
      end();
      throw error;
    }
  };

  try {
    const { doc, end } = await start(makeWorker()).catch((error: unknown) => {
      if (!(error instanceof WorkerFailed)) throw error;
      console.warn('[file-viewer] the PDF worker did not start; reading on the page');
      return start(null);
    });
    return bound(pdfjs, doc, end);
  } catch (error) {
    signal?.throwIfAborted();
    throw failed(error);
  }
};

function bound(pdfjs: Pdfjs, doc: Opened, end: () => void): PdfDoc {
  return {
    pages: doc.numPages,
    async text(n) {
      const page = await doc.getPage(n);
      const { items } = await page.getTextContent();
      return items.flatMap((item) => ('str' in item ? [{ str: item.str, ends: item.hasEOL }] : []));
    },
    async page(n) {
      const page = await doc.getPage(n).catch((error: unknown) => {
        throw failed(error);
      });
      const { width, height } = page.getViewport({ scale: 1 });
      return {
        size: { width, height },
        async draw(canvas, scale, signal) {
          signal.throwIfAborted();
          const viewport = page.getViewport({ scale });
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const task = page.render({
            canvas,
            viewport,
            background: 'white',
            // Notes, stamps and filled fields are drawn with the page, and do nothing.
            annotationMode: pdfjs.AnnotationMode.ENABLE,
          });
          const stop = () => task.cancel();
          signal.addEventListener('abort', stop, { once: true });
          try {
            await task.promise;
          } catch (error) {
            signal.throwIfAborted();
            throw failed(error);
          } finally {
            signal.removeEventListener('abort', stop);
          }
        },
        async writeText(into, signal) {
          const layer = new pdfjs.TextLayer({
            textContentSource: await page.getTextContent(),
            container: into,
            viewport: page.getViewport({ scale: 1 }),
          });
          signal.throwIfAborted();
          const stop = () => layer.cancel();
          signal.addEventListener('abort', stop, { once: true });
          try {
            await layer.render();
          } finally {
            signal.removeEventListener('abort', stop);
          }
          return layer.textDivs;
        },
        links: () => linksOf(doc, page),
        release: () => {
          page.cleanup();
        },
      };
    },
    destroy: end,
  };
}

// What is read of an annotation: nothing of it is believed.
type Note = { subtype?: unknown; rect?: unknown; url?: unknown; dest?: unknown };

// A link's rectangle on the page, and where it goes: an address safeLink passes, or a page of this file.
async function linksOf(doc: Opened, page: Page): Promise<PdfLink[]> {
  const viewport = page.getViewport({ scale: 1 });
  const out: PdfLink[] = [];
  for (const note of (await page.getAnnotations()) as Note[]) {
    if (note.subtype !== 'Link' || !Array.isArray(note.rect)) continue;
    const href = safeLink(note.url);
    const to = href ? null : await pageOf(doc, note.dest);
    if (!href && !to) continue;
    const [x, y, right, bottom] = note.rect.map(Number) as [number, number, number, number];
    const [x1, y1] = viewport.convertToViewportPoint(x, y) as [number, number];
    const [x2, y2] = viewport.convertToViewportPoint(right, bottom) as [number, number];
    out.push({
      left: Math.min(x1, x2) / viewport.width,
      top: Math.min(y1, y2) / viewport.height,
      width: Math.abs(x2 - x1) / viewport.width,
      height: Math.abs(y2 - y1) / viewport.height,
      ...(href ? { href } : {}),
      ...(to ? { page: to } : {}),
    });
  }
  return out;
}

async function pageOf(doc: Opened, dest: unknown): Promise<number | null> {
  try {
    const places = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
    const first: unknown = Array.isArray(places) ? places[0] : null;
    const index =
      typeof first === 'number'
        ? first
        : first && typeof first === 'object'
          ? await doc.getPageIndex(first as Parameters<Opened['getPageIndex']>[0])
          : -1;
    return index >= 0 && index < doc.numPages ? index + 1 : null;
  } catch {
    return null;
  }
}
