// The DOM half of PDF import (docs/specs/020-import-export/pdf-import.md; the blueprint's "pdfjs.ts"): PDF.js loaded,
// its two workers made for this one document, and each page's size, text and picture. Only index.ts imports this,
// lazily, so PDF.js never reaches the editor's first load.

import { IMPORT_IMAGE_WEBP_QUALITY } from '@liveworkspace/workbench/lib/import-images/constants';
import { PdfImportError } from './errors';

type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

/** One page of an open PDF. */
export type PdfSourcePage = {
  widthPt: number;
  heightPt: number;
  /** The page's text, as PDF.js extracts it. */
  text(): Promise<string>;
  /** The page drawn on white at `width` x `height` px, as WebP where the browser writes it (else PNG). */
  render(width: number, height: number): Promise<Blob>;
  release(): void;
};

/** An open PDF. `destroy` ends the document and its workers. */
export type PdfSource = {
  numPages: number;
  page(pageNumber: number): Promise<PdfSourcePage>;
  destroy(): Promise<void>;
};

type WorkerFactories = {
  /** PDF.js's parsing worker; null where there are no workers. */
  parser: () => Worker | null;
  /** The renderer worker, made only where a worker can draw (OffscreenCanvas). */
  renderer: () => Worker | null;
  /** Loads PDF.js's worker code onto the page, for a browser whose worker would not start: PDF.js then reads the
   *  file on the page itself. */
  inPage: () => Promise<unknown>;
};

const BROWSER_WORKERS: WorkerFactories = {
  parser: () =>
    typeof Worker === 'undefined'
      ? null
      : new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' }),
  renderer: () =>
    typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined'
      ? null
      : new Worker(new URL('./pdf-renderer.worker.ts', import.meta.url), { type: 'module' }),
  inPage: () => import('pdfjs-dist/legacy/build/pdf.worker.mjs'),
};

// PDF.js's image decoders compiled to WebAssembly (D83): JBIG2 (scanned black-and-white pages) and OpenJPEG (JPEG 2000
// pictures). Each is its own asset the bundler emits beside the chunks, fetched only when a page holds such a picture;
// without them those pictures would draw blank. ICC colour profiles keep PDF.js's own conversion (no qcms).
export const PDF_WASM_FILES: Readonly<Record<string, () => URL>> = {
  'jbig2.wasm': () => new URL('pdfjs-dist/wasm/jbig2.wasm', import.meta.url),
  'openjpeg.wasm': () => new URL('pdfjs-dist/wasm/openjpeg.wasm', import.meta.url),
};

/** Where PDF.js's worker asks the page for a decoder's bytes (`useWorkerFetch: false`): from the bundled asset. A file
 *  this does not ship (a CMap, a standard font) is refused, and PDF.js goes on without it. */
export class PdfBinaryData {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = kind === 'wasmUrl' ? PDF_WASM_FILES[filename]?.() : undefined;
    if (!url) throw new Error(`PDF import ships no ${kind} file ${filename}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${filename}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

let loading: Promise<Pdfjs> | null = null;
const loadPdfjs = () => (loading ??= import('pdfjs-dist/legacy/build/pdf.mjs'));

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('canvas gave no picture'))),
      'image/webp',
      IMPORT_IMAGE_WEBP_QUALITY,
    ),
  );
}

type PdfPage = Awaited<ReturnType<PdfDocument['getPage']>>;
type TextItem = Awaited<ReturnType<PdfPage['getTextContent']>>['items'][number];

// PDF.js's runs as one text. It writes the page's spaces as text of their own, and starts a new run at a change of
// font, so runs join as they are: a space put between them would split a word, or stand before a comma. The one gap
// it leaves unwritten is a run drawn back to the left of the one before it on the same line (a row's cells drawn
// out of order).
function joinedText(items: readonly TextItem[]): string {
  let text = '';
  let before: number | null = null;
  for (const item of items) {
    if (!('str' in item)) continue;
    const x: number = item.dir === 'ltr' ? Number(item.transform[4]) : NaN;
    if (before !== null && x < before) text += ' ';
    text += item.hasEOL ? `${item.str}\n` : item.str;
    before = item.hasEOL || Number.isNaN(x) ? null : x;
  }
  return text;
}

type PdfDocument = Awaited<ReturnType<Pdfjs['getDocument']>['promise']>;

// A worker that fails to load (a blocked script, a chunk gone after a deploy) only says so in an error event; PDF.js
// would wait for it for ever.
class WorkerFailed extends Error {}

// The document opened through `port` (or on the page when there is none). Each call owns its workers and ends them
// with `end`.
async function openWith(
  pdfjs: Pdfjs,
  bytes: Uint8Array,
  port: Worker | null,
): Promise<{ doc: PdfDocument; end: () => void }> {
  const worker = port ? pdfjs.PDFWorker.create({ port }) : undefined;
  const end = () => {
    worker?.destroy();
    port?.terminate();
  };
  const failed = new Promise<never>((_, reject) =>
    port?.addEventListener('error', () => reject(new WorkerFailed())),
  );
  const task = pdfjs.getDocument({
    // A copy: PDF.js transfers the buffer it is given to its worker.
    data: bytes.slice(),
    ...(worker ? { worker } : {}),
    useSystemFonts: true,
    // The decoders come through PdfBinaryData on the page, from the bundle's own assets (D83).
    useWasm: true,
    useWorkerFetch: false,
    BinaryDataFactory: PdfBinaryData,
    stopAtErrors: false,
    enableXfa: false,
  });
  try {
    return { doc: await Promise.race([task.promise, failed]), end };
  } catch (error) {
    void task.destroy();
    end();
    throw error;
  }
}

/** Open `bytes` with PDF.js. Throws a PdfImportError for a password-protected or unreadable file. */
export async function openPdf(
  bytes: Uint8Array,
  load: () => Promise<Pdfjs> = loadPdfjs,
  workers: WorkerFactories = BROWSER_WORKERS,
): Promise<PdfSource> {
  const pdfjs = await load();
  const rendererPort = workers.renderer();
  pdfjs.GlobalWorkerOptions.rendererPorts = rendererPort ? [rendererPort] : [];
  const endRenderer = () => {
    rendererPort?.terminate();
    pdfjs.GlobalWorkerOptions.rendererPorts = [];
  };

  let opened: { doc: PdfDocument; end: () => void };
  try {
    const port = workers.parser();
    if (!port) await workers.inPage();
    opened = await openWith(pdfjs, bytes, port).catch(async (error: unknown) => {
      if (!(error instanceof WorkerFailed)) throw error;
      console.warn('[pdf-import] worker failed to start; reading on the page');
      await workers.inPage();
      return openWith(pdfjs, bytes, null);
    });
  } catch (error) {
    endRenderer();
    const name = error instanceof Error ? error.name : '';
    throw new PdfImportError(name === 'PasswordException' ? 'password' : 'not-a-pdf');
  }
  const { doc, end } = opened;

  return {
    numPages: doc.numPages,
    page: async (pageNumber) => {
      const page = await doc.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      return {
        widthPt: base.width,
        heightPt: base.height,
        text: async () => {
          const content = await page.getTextContent();
          return joinedText(content.items);
        },
        render: async (width, height) => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          try {
            await page.render({
              canvas,
              viewport: page.getViewport({ scale: width / base.width }),
              background: 'white',
              annotationMode: pdfjs.AnnotationMode.ENABLE,
            }).promise;
            return await toBlob(canvas);
          } finally {
            // Let the browser have the canvas's memory back at once.
            canvas.width = 0;
            canvas.height = 0;
          }
        },
        release: () => {
          page.cleanup();
        },
      };
    },
    destroy: async () => {
      try {
        await doc.loadingTask.destroy();
      } finally {
        end();
        endRenderer();
      }
    },
  };
}
