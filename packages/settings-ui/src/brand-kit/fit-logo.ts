// A logo as a kit keeps it (liveworkspace/docs/specs/003-accounts/brand-kit.md "What a kit holds"): any picture the
// browser can draw (PNG, JPEG, WebP, SVG) fitted inside LOGO_BOX and encoded as WebP (PNG where the browser can't),
// its quality and then its size lowered until it fits BRAND_LOGO_MAX_CHARS. The drawing and encoding are handed in,
// so the steps are tested without a canvas.
import { BRAND_LOGO_MAX_CHARS, isBrandLogo } from '@liveworkspace/settings/brand-kit';

/** The largest a logo is kept: twice the size a page draws it at. */
export const LOGO_BOX = { width: 480, height: 240 } as const;
// The qualities tried at each size, then how much smaller each next size is, and the smallest worth keeping.
const QUALITIES = [0.92, 0.8, 0.65, 0.5] as const;
const SHRINK = 0.75;
const MIN_SIDE = 48;

export type LogoPicture = { width: number; height: number };

export type LogoCodec<P extends LogoPicture> = {
  decode: (file: Blob) => Promise<P>;
  // The picture drawn at a size, as a data URL of the type asked for (the browser may answer another).
  encode: (picture: P, width: number, height: number, type: string, quality: number) => string;
};

export class LogoError extends Error {
  readonly code: 'logo_unreadable' | 'logo_too_large';
  constructor(code: 'logo_unreadable' | 'logo_too_large') {
    super(code);
    this.name = 'LogoError';
    this.code = code;
  }
}

/** A picture's size inside a box, never larger than it was. */
export function fitWithin(
  width: number,
  height: number,
  box: { width: number; height: number } = LOGO_BOX,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, box.width / width, box.height / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The logo `file` as a kit keeps it, or a LogoError. */
export async function fitLogo<P extends LogoPicture>(
  file: Blob,
  codec: LogoCodec<P>,
): Promise<string> {
  let picture: P;
  try {
    picture = await codec.decode(file);
  } catch {
    throw new LogoError('logo_unreadable');
  }
  let size = fitWithin(picture.width, picture.height);
  if (!size.width) throw new LogoError('logo_unreadable');
  // A wide wordmark is under MIN_SIDE high in the box itself: it is tried there, and goes no smaller.
  const least = Math.min(MIN_SIDE, size.width, size.height);
  while (Math.min(size.width, size.height) >= least) {
    for (const quality of QUALITIES) {
      const webp = codec.encode(picture, size.width, size.height, 'image/webp', quality);
      // A browser that can't write WebP answers PNG: then the PNG is what is tried, once per size.
      const wroteWebp = webp.startsWith('data:image/webp');
      if (isBrandLogo(webp)) return webp;
      if (!wroteWebp) break;
    }
    const png = codec.encode(picture, size.width, size.height, 'image/png', 1);
    if (isBrandLogo(png)) return png;
    const next = {
      width: Math.round(size.width * SHRINK),
      height: Math.round(size.height * SHRINK),
    };
    if (next.width < 1 || next.height < 1 || next.width === size.width) break;
    size = next;
  }
  throw new LogoError('logo_too_large');
}

/** The browser's own codec: an image element for anything it can show (SVG included), a canvas to encode. */
export const browserLogoCodec: LogoCodec<LogoPicture> = {
  decode: (file) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        // An SVG with no size of its own draws at the box.
        if (!img.naturalWidth || !img.naturalHeight) {
          img.width = LOGO_BOX.width;
          img.height = LOGO_BOX.height;
        }
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('unreadable'));
      };
      img.src = url;
    }),
  encode: (img, width, height, type, quality) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(img as HTMLImageElement, 0, 0, width, height);
    return canvas.toDataURL(type, quality);
  },
};

/** The most characters a logo may be, for words that say so. */
export const LOGO_MAX_KB = Math.floor((BRAND_LOGO_MAX_CHARS * 3) / 4 / 1024);
