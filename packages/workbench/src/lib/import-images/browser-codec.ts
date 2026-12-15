// The browser half of the import image pipeline's codec: decode with an <img> (SVG) or createImageBitmap, draw on a
// canvas at the target size, and encode, WebP through the canvas or a WASM libwebp the app loads
// (docs/specs/020-import-export/blueprints/import-image-pipeline.md "Interfaces and contracts"). One copy for every
// editor; each app's browser.ts wires it to its own api and Offline Mode. Proven end to end in the running editors.

import { debugLog } from '../debug-log';
import type { DecodedImage, ImageCodec } from './types';
import { createWebpEncoder, type WasmWebpEncode } from './webp';

type Drawable = ImageBitmap | HTMLImageElement;
type BrowserDecoded = DecodedImage & { source: Drawable };

// SVG goes through an <img>: scripts never run and external references never
// load there. Its natural size may be 0 when the SVG declares none.
function decodeSvg(blob: Blob): Promise<BrowserDecoded | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function decodeRaster(blob: Blob): Promise<BrowserDecoded | null> {
  try {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    return null;
  }
}

type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

// Draw the image at the target size; OffscreenCanvas where there is one.
function draw(
  source: Drawable,
  width: number,
  height: number,
): { ctx: Canvas2D; toBlob: (type: string, quality: number) => Promise<Blob | null> } | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, width, height);
    return { ctx, toBlob: (type, quality) => canvas.convertToBlob({ type, quality }) };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return {
    ctx,
    toBlob: (type, quality) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality)),
  };
}

// A tainted canvas (an SVG with foreignObject in some engines) refuses to export
// or to be read; both surface as null.
const orNull = async <T>(run: () => Promise<T | null> | T | null): Promise<T | null> => {
  try {
    return await run();
  } catch {
    return null;
  }
};

function encodeWith(webpEncoder: ReturnType<typeof createWebpEncoder> | null) {
  return async (
    image: DecodedImage,
    width: number,
    height: number,
    type: string,
    quality: number,
  ): Promise<Blob | null> => {
    const drawn = await orNull(() => draw((image as BrowserDecoded).source, width, height));
    if (!drawn) return null;
    const native = () => orNull(() => drawn.toBlob(type, quality));
    // Without a WASM loader the canvas's own answer stands: Safari's PNG for WebP, which the policy then weighs.
    if (type !== 'image/webp' || !webpEncoder) return native();
    return webpEncoder.encode({
      encodeNative: native,
      readPixels: () => {
        try {
          return drawn.ctx.getImageData(0, 0, width, height);
        } catch {
          return null;
        }
      },
      quality,
    });
  };
}

// The canvas codec every editor's import pipeline uses. `loadWebpWasm` is the app's own `import('@jsquash/webp/encode')`
// (libwebp as WASM, @jsquash/webp Apache-2.0, libwebp BSD-3-Clause), fetched only when a canvas cannot encode WebP
// itself, as its own chunk and .wasm asset. An app without it (liveplanner's Add from Photo) takes what the canvas
// gives: Safari's canvas answers WebP with a PNG, and the caller asks for JPEG there.
export function createBrowserImageCodec({
  loadWebpWasm,
}: { loadWebpWasm?: () => Promise<WasmWebpEncode> } = {}): ImageCodec {
  const webpEncoder = loadWebpWasm
    ? createWebpEncoder({
        loadWasm: loadWebpWasm,
        log: (fingerprint, outcome, detail) => debugLog(fingerprint, outcome, detail),
      })
    : null;
  return {
    decode: (blob, mimeType) =>
      mimeType === 'image/svg+xml' ? decodeSvg(blob) : decodeRaster(blob),
    encode: encodeWith(webpEncoder),
  };
}
