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
          return content.items
            .map((item) => ('str' in item ? `${item.str}${item.hasEOL ? '\n' : ' '}` : ''))
            .join('');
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
