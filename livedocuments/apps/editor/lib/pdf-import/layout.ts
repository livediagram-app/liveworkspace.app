// Where a PDF's pages go (docs/specs/020-import-export/pdf-import.md "Slides or an article", "Each page becomes a
// picture"): the kind of page the import makes, the size each page is drawn at, the tab page sizes nearest the
// PDF's, and a picture's box on its page. Pure.

import { PAGE_SIZES, type PageSizeId } from '@livedocuments/document';
import { PDF_MAX_EDGE_PX, PDF_RENDER_SCALE, PX_PER_PT } from './limits';

/** The switch: Match the PDF, Slides or Article. */
export type PdfKindChoice = 'auto' | 'slide' | 'article';
/** What the import makes. */
export type PdfPageKind = 'slide' | 'article';
/** A PDF page's size, in points. */
export type PdfPageSize = { widthPt: number; heightPt: number };

const isLandscape = (page: PdfPageSize) => page.widthPt > page.heightPt;

/** The kind of page the import makes: the tab's own kind when it has one, else the switch, else the first page's
 *  shape (a page wider than tall makes slides; a portrait or square one an article, D78). */
export function pdfTabKind(
  choice: PdfKindChoice,
  fixed: PdfPageKind | null,
  first: PdfPageSize,
): PdfPageKind {
  if (fixed) return fixed;
  if (choice !== 'auto') return choice;
  return isLandscape(first) ? 'slide' : 'article';
}

/** The pixel size a page is drawn at: twice its size on screen, scaled down so its longest side is at most
 *  PDF_MAX_EDGE_PX. Whole px, at least 1. */
export function pdfRenderSize(page: PdfPageSize): { width: number; height: number } {
  const scale = PX_PER_PT * PDF_RENDER_SCALE;
  let w = Math.max(0, page.widthPt) * scale;
  let h = Math.max(0, page.heightPt) * scale;
  const longest = Math.max(w, h);
  if (longest > PDF_MAX_EDGE_PX) {
    w *= PDF_MAX_EDGE_PX / longest;
    h *= PDF_MAX_EDGE_PX / longest;
  }
  return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
}

const ratio = (page: PdfPageSize) =>
  Math.max(page.widthPt, page.heightPt) / Math.max(1e-6, Math.min(page.widthPt, page.heightPt));
const sizeRatio = (id: PageSizeId) => PAGE_SIZES[id].long / PAGE_SIZES[id].short;

// The candidate nearest the page's shape, the first on a tie.
function nearest(page: PdfPageSize, candidates: readonly PageSizeId[]): PageSizeId {
  const r = ratio(page);
  let best = candidates[0]!;
  for (const id of candidates.slice(1)) {
    if (Math.abs(sizeRatio(id) - r) < Math.abs(sizeRatio(best) - r)) best = id;
  }
  return best;
}

/** The slide size nearest the first page's shape: 16:9 or the classic 4:3. */
export function slideSizeForPdf(first: PdfPageSize): PageSizeId {
  return nearest(first, ['slide', 'slide-classic']);
}

/** An article's paper size nearest the first page's shape: A4 or US Letter. */
export function articleSizeForPdf(first: PdfPageSize): PageSizeId {
  return nearest(first, ['a4', 'letter']);
}

/** The largest box of the page's shape that fits inside `rect`, centred, in whole px: full-bleed when the shapes
 *  match, never stretched or cropped when they don't. */
export function fitInside(
  rect: { x: number; y: number; width: number; height: number },
  page: PdfPageSize,
): { x: number; y: number; width: number; height: number } {
  const w = Math.max(1e-6, page.widthPt);
  const h = Math.max(1e-6, page.heightPt);
  const scale = Math.min(rect.width / w, rect.height / h);
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));
  return {
    x: Math.round(rect.x + (rect.width - width) / 2),
    y: Math.round(rect.y + (rect.height - height) / 2),
    width,
    height,
  };
}
