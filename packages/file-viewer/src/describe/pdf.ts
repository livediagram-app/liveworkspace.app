// A PDF's first page and how many it has (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file"). One with
// a password, or that can't be read, has neither.

import { FILE_THUMB_SIDE } from '@liveworkspace/files';
import type { Described } from './index';
import { thumbOf } from './thumb';

export async function describePdf(file: File, signal: AbortSignal): Promise<Described> {
  const { openPdf } = await import('../pdf/pdfjs');
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const doc = await openPdf({ source: { data }, signal });
  const meta = { pages: doc.pages };
  const canvas = document.createElement('canvas');
  try {
    const page = await doc.page(1);
    // The page is drawn at its thumbnail's own size, larger or smaller than it prints.
    await page.draw(canvas, FILE_THUMB_SIDE / Math.max(page.size.width, page.size.height), signal);
    return { meta, thumb: await thumbOf(canvas, canvas) };
  } catch {
    return { meta, thumb: null };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    doc.destroy();
  }
}
