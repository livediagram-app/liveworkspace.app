// A picture of any size drawn small (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets"), within a Worker's memory:
// PNG and GIF are read a row at a time, a JPEG by its lowest frequencies, and a WebP by libwebp, which holds it whole.
// Nothing here says what a file is but its own first bytes.
import {
  imageDimensions,
  pictureOrientation,
  sniffImageType,
  type AcceptedImageType,
} from '@liveworkspace/media';
import { encodePng } from './encode-png';
import { shrinkGif } from './gif';
import { shrinkJpeg } from './jpeg';
import { shrinkPng } from './png';
import type { Rgba, ShrinkTo } from './box-shrink';

export type { ShrinkTo } from './box-shrink';

// A WebP is held whole, four bytes a pixel: 12.6 megapixels is every 4096 x 3072 photo, and 55 MB measured, which with
// the sheet's renderer beside it stays inside a Worker's 128 MB. Safe range: 6 to 16 million.
export const SHRINK_WEBP_MAX_PIXELS = 12_600_000;
// The others cost time, not memory, about 40 ms a megapixel: far past any camera, and short of a file made to be slow.
// Safe range: 50 to 200 million.
export const SHRINK_MAX_PIXELS = 100_000_000;

export type SmallPicture = { png: Uint8Array; width: number; height: number };
export type Shrunk =
  | { ok: true; picture: SmallPicture; pixels: number }
  // 'too_many_pixels': past the limits above. 'unreadable': damaged, or not a picture.
  | { ok: false; reason: 'too_many_pixels' | 'unreadable' };

// The WebP decoder, handed in by whoever has its compiled module, so nothing here loads WebAssembly.
export type WebpShrinker = (
  bytes: Uint8Array,
  size: { width: number; height: number },
  to: ShrinkTo,
) => Promise<Rgba | null>;

async function draw(
  bytes: Uint8Array,
  type: AcceptedImageType,
  size: { width: number; height: number },
  to: ShrinkTo,
  webp: WebpShrinker,
): Promise<Rgba | null> {
  if (type === 'image/png') return shrinkPng(bytes, to, pictureOrientation(bytes));
  if (type === 'image/jpeg') return shrinkJpeg(bytes, to, pictureOrientation(bytes));
  if (type === 'image/gif') return shrinkGif(bytes, to);
  return webp(bytes, size, to);
}

/** `bytes` drawn between one and two times as large as it takes to fit `to` (never larger than it is). `maxPixels`:
 *  what is left of a caller's own budget. */
export async function shrinkPicture(
  bytes: Uint8Array,
  to: ShrinkTo,
  webp: WebpShrinker,
  maxPixels = SHRINK_MAX_PIXELS,
): Promise<Shrunk> {
  const type = sniffImageType(bytes);
  const size = type ? imageDimensions(bytes, type) : null;
  if (!type || !size) return { ok: false, reason: 'unreadable' };
  const pixels = size.width * size.height;
  const most = Math.min(
    maxPixels,
    type === 'image/webp' ? SHRINK_WEBP_MAX_PIXELS : SHRINK_MAX_PIXELS,
  );
  if (pixels > most) return { ok: false, reason: 'too_many_pixels' };
  let small: Rgba | null = null;
  try {
    small = await draw(bytes, type, size, to, webp);
  } catch (err) {
    console.warn('[pictures] shrink failed', { type, err: String(err) });
  }
  if (!small) return { ok: false, reason: 'unreadable' };
  return {
    ok: true,
    picture: { png: await encodePng(small), width: small.width, height: small.height },
    pixels,
  };
}
