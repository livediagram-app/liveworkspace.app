// PDF import, file to tab (docs/specs/020-import-export/pdf-import.md; the blueprint's "importPdfFile"). The one entry
// the editor imports, lazily (useTabImport), so PDF.js stays out of the first bundle. Never throws: every failure
// comes back named.

import { MAX_TAB_BYTES } from '@livedocuments/api-schema';
import { pagesOf, type Tab } from '@livedocuments/document';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type { ImportImageOutcome, ImportImageSession } from '../import-images';
import { tabBytes } from '../tab-bytes';
import type { ReportLine } from '../office-import/report';
import { buildPdfTab, type PdfPagePicture } from './build-tab';
import { pageAltText, pageNotesText } from './alt-text';
import { PdfImportError, type PdfImportFailure } from './errors';
import { pdfRenderSize, pdfTabKind, type PdfKindChoice, type PdfPageKind } from './layout';
import {
  PDF_MAX_FILE_BYTES,
  PDF_MAX_PAGES,
  PDF_SIGNATURE_WINDOW,
  PDF_STORE_CONCURRENCY,
  pdfNotesRoom,
} from './limits';
import type { PdfSource } from './pdfjs';
import { pdfImportReport, pdfImportSummary } from './report';

export { pdfErrorMessage, type PdfImportFailure } from './errors';
export type { PdfKindChoice, PdfPageKind } from './layout';

/** Where a PDF import is up to, for the file panel's stage line. */
export type PdfImportStage = { stage: 'reading' } | { stage: 'pages'; done: number; total: number };

type PdfImportDeps = {
  tabName: string;
  /** An Offline Mode document: images are embedded and the tab never reaches the api, so its size is not capped. */
  offline: boolean;
  /** The panel's switch. */
  kind: PdfKindChoice;
  /** The tab's own kind, which the import keeps; null on an empty tab. */
  fixedKind: PdfPageKind | null;
  createSession: () => Promise<ImportImageSession>;
  onStage?: (stage: PdfImportStage) => void;
  /** Opens the bytes with PDF.js; the real one by default (tests hand a fake). */
  open?: (bytes: Uint8Array) => Promise<PdfSource>;
};

/** A slide page's speaker notes: its PDF page's text (D82). */
export type PdfSlideNotes = { pageId: string; notes: string };

type PdfImportResult =
  | { ok: true; tab: Tab; slides?: PdfSlideNotes[]; summary: string; failures: ReportLine[] }
  | { ok: false; failure: PdfImportFailure; count?: number };

const SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

/** Whether `%PDF-` starts within the first PDF_SIGNATURE_WINDOW bytes (D77). */
export function looksLikePdf(bytes: Uint8Array): boolean {
  const last = Math.min(bytes.length, PDF_SIGNATURE_WINDOW) - SIGNATURE.length;
  for (let i = 0; i <= last; i++) {
    if (SIGNATURE.every((b, j) => bytes[i + j] === b)) return true;
  }
  return false;
}

const openWithPdfjs = async (bytes: Uint8Array) => (await import('./pdfjs')).openPdf(bytes);

// A turn of the event loop, so the editor handles input between pages.
const yieldToEditor = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The size a PDF page is read as when no page could be opened: A4, in points.
const A4_PT = { widthPt: 595, heightPt: 842 };

const FAILED_PAGE: ImportImageOutcome = { ok: false, failure: 'unsupported' };

/** A page drawn, with its whole text kept for the speaker notes. */
type DrawnPage = PdfPagePicture & { text: string };

/** Each page drawn, read and handed to the session, at most PDF_STORE_CONCURRENCY stores in flight. */
async function drawPages(
  source: PdfSource,
  session: ImportImageSession,
  onProgress: (done: number) => void,
): Promise<DrawnPage[]> {
  const pictures: DrawnPage[] = [];
  const inFlight = new Set<Promise<void>>();
  let done = 0;
  for (let n = 1; n <= source.numPages; n++) {
    while (inFlight.size >= PDF_STORE_CONCURRENCY) await Promise.race(inFlight);
    const index = n - 1;
    let blob: Blob | null = null;
    let size = { widthPt: 0, heightPt: 0 };
    let text = '';
    try {
      const page = await source.page(n);
      size = { widthPt: page.widthPt, heightPt: page.heightPt };
      try {
        text = await page.text();
        const { width, height } = pdfRenderSize(size);
        blob = await page.render(width, height);
      } finally {
        page.release();
      }
    } catch (error) {
      debugLog('[pdf-import]', 'page-failed', { page: n, error: String(error) });
    }
    pictures[index] = { ...size, alt: pageAltText(text), text, outcome: FAILED_PAGE };
    if (blob) {
      const { width, height } = pdfRenderSize(size);
      const stored: Promise<void> = session
        .store({ kind: 'blob', blob, name: `page-${n}.webp` }, { width, height })
        .catch((): ImportImageOutcome => ({ ok: false, failure: 'upload-failed' }))
        .then((outcome) => {
          pictures[index]!.outcome = outcome;
          inFlight.delete(stored);
          onProgress(++done);
        });
      inFlight.add(stored);
    } else {
      onProgress(++done);
    }
    await yieldToEditor();
  }
  await Promise.all(inFlight);
  return pictures;
}

// Each slide page's notes, its page's text within the room the import's budget gives it; pages with no text have none.
function slideNotes(tab: Tab, pages: readonly DrawnPage[]): PdfSlideNotes[] {
  const room = pdfNotesRoom(pages.length);
  const ids = pagesOf(tab).map((page) => page.id);
  return pages.flatMap((page, i) => {
    const notes = pageNotesText(page.text, room);
    return notes ? [{ pageId: ids[i]!, notes }] : [];
  });
}

export async function importPdfFile(file: Blob, deps: PdfImportDeps): Promise<PdfImportResult> {
  const refuse = (failure: PdfImportFailure, count?: number): PdfImportResult => {
    debugLog('[pdf-import]', 'refused', { failure, count });
    return { ok: false, failure, ...(count !== undefined ? { count } : {}) };
  };
  if (file.size > PDF_MAX_FILE_BYTES) return refuse('too-large');
  let source: PdfSource | null = null;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    deps.onStage?.({ stage: 'reading' });
    if (!looksLikePdf(bytes)) return refuse('not-a-pdf');
    source = await (deps.open ?? openWithPdfjs)(bytes);
    const total = source.numPages;
    debugLog('[pdf-import]', 'opened', { pages: total });
    if (total > PDF_MAX_PAGES) return refuse('too-many-pages', total);
    if (total < 1) return refuse('not-a-pdf');

    const session = await deps.createSession();
    deps.onStage?.({ stage: 'pages', done: 0, total });
    const pictures = await drawPages(source, session, (done) =>
      deps.onStage?.({ stage: 'pages', done, total }),
    );
    // A first page that could not be read has no size: the kind and sizes follow the first page that has one.
    const opened = pictures.find((p) => p.widthPt > 0 && p.heightPt > 0);
    const first = opened ? { widthPt: opened.widthPt, heightPt: opened.heightPt } : A4_PT;
    const sized = pictures.map((p) => (p.widthPt > 0 && p.heightPt > 0 ? p : { ...p, ...first }));
    const kind = pdfTabKind(deps.kind, deps.fixedKind, first);
    const tab = buildPdfTab(sized, kind, deps.tabName);
    const bytesSaved = tabBytes(tab);
    debugLog('[pdf-import]', 'built', { bytes: bytesSaved, pages: total, kind });
    if (!deps.offline && bytesSaved > MAX_TAB_BYTES) return refuse('too-large-for-tab');
    const slides = kind === 'slide' ? slideNotes(tab, pictures) : [];
    return {
      ok: true,
      tab,
      ...(slides.length > 0 ? { slides } : {}),
      summary: pdfImportSummary(total),
      failures: pdfImportReport(pictures.map((p) => p.outcome)),
    };
  } catch (error) {
    if (error instanceof PdfImportError) return refuse(error.failure, error.count);
    console.warn('[pdf-import] error', error);
    return refuse('not-a-pdf');
  } finally {
    await source?.destroy().catch(() => undefined);
  }
}
