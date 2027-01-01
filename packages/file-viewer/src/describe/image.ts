// An image's size and thumbnail (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file"). Its size comes from
// an <img>, which reads the header and decodes nothing until it is drawn; the thumbnail is decoded straight to its own
// size, turned as the camera was held, so a photo of 50 MB is never held whole where the browser can help it.

import type { Described } from './index';
import { once } from './once';
import { thumbOf, thumbSize } from './thumb';

/** Past this an image is measured and not drawn: decoded it would be 800 MB. */
const DRAW_MAX_PIXELS = 200_000_000;

export async function describeImage(file: File, signal: AbortSignal): Promise<Described> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await once(img, 'load', signal);
    const meta = { width: img.naturalWidth, height: img.naturalHeight };
    if (!meta.width || !meta.height) return { meta: {}, thumb: null };
    if (meta.width * meta.height > DRAW_MAX_PIXELS) return { meta, thumb: null };
    const size = thumbSize(meta);
    const small = await smallBitmap(file, size);
    signal.throwIfAborted();
    try {
      return { meta, thumb: await thumbOf(small ?? img, size).catch(() => null) };
    } finally {
      small?.close();
    }
  } finally {
    img.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

async function smallBitmap(file: File, size: { width: number; height: number }) {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    return await createImageBitmap(file, {
      resizeWidth: size.width,
      resizeHeight: size.height,
      resizeQuality: 'high',
      imageOrientation: 'from-image',
    });
  } catch {
    // A browser with no such options: the <img> is drawn instead.
    return null;
  }
}
