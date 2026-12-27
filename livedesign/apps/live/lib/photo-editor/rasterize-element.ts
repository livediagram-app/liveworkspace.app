// Rasterize Into Layer (docs/specs/031-photo/photo-pages.md "A photo page" Elements on top): an
// element on a photo page drawn into pixels at the photo's resolution, as the page's export draws
// it, so a new layer can take it. Only the element's own box (with room for its stroke and shadow)
// is drawn, so a large photo never needs a canvas its whole size.
import {
  arrowLabelFontStack,
  arrowLabelPass,
  contentBounds,
  supportsShadow,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import type { Raster } from '@livedesign/photo-engine';
import { loadTabImages } from '../export-tab-images';
import { elementsImage } from './photo-export';

// Room past what the element draws for its stroke and arrowheads, in canvas px; its shadow's reach is added to it.
export const RASTERIZE_MARGIN = 16;

function shadowReach(el: Element): number {
  const s = supportsShadow(el) ? el.shadow : undefined;
  return s ? Math.max(Math.abs(s.offsetX), Math.abs(s.offsetY)) + s.blur * 1.5 : 0;
}

/** What the element draws (turned, bowed, its label and shadow with it) in the photo's px, clamped to the photo. */
export function elementPhotoRect(
  el: Element,
  elements: Element[],
  page: Pick<LaidOutPage, 'rect'>,
  photo: { width: number; height: number },
): { x: number; y: number; width: number; height: number } | null {
  const labels =
    el.type === 'arrow' && el.label
      ? arrowLabelPass(elements, { fontFamilyOf: (a) => arrowLabelFontStack(a) })
      : undefined;
  const b = contentBounds([el], labels, elements);
  const m = RASTERIZE_MARGIN + shadowReach(el);
  const k = photo.width / page.rect.width;
  const x0 = Math.max(0, Math.floor((b.x - m - page.rect.x) * k));
  const y0 = Math.max(0, Math.floor((b.y - m - page.rect.y) * k));
  const x1 = Math.min(photo.width, Math.ceil((b.x + b.w + m - page.rect.x) * k));
  const y1 = Math.min(photo.height, Math.ceil((b.y + b.h + m - page.rect.y) * k));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}

/** The element's pixels and where they sit in the photo; null when it lies off the photo. Throws when the browser
 *  cannot draw it. */
export async function elementPixels(
  tab: Tab,
  el: Element,
  page: LaidOutPage,
  photo: { width: number; height: number },
  scope: Parameters<typeof loadTabImages>[1],
): Promise<{ raster: Raster; x: number; y: number } | null> {
  const rect = elementPhotoRect(el, tab.elements, page, photo);
  if (!rect) return null;
  // Drawn as the page's export draws it, its pictures and faces inside: never the page's checkerboard under it.
  const images = await loadTabImages({ ...tab, elements: [el], pages: [], photos: {} }, scope);
  const img = await elementsImage(tab, page, images, new Set([el.id]));
  if (!img) throw new Error('rasterize failed');
  const canvas = document.createElement('canvas');
  canvas.width = rect.width;
  canvas.height = rect.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('rasterize failed');
  // The whole page drawn at the photo's size, shifted so the element's box is the canvas.
  ctx.drawImage(img, -rect.x, -rect.y, photo.width, photo.height);
  const data = ctx.getImageData(0, 0, rect.width, rect.height).data;
  return { raster: { width: rect.width, height: rect.height, data }, x: rect.x, y: rect.y };
}
