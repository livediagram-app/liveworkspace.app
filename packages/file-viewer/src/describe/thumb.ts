// A thumbnail's size and its bytes (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file").

import { FILE_THUMB_BYTES_MAX, FILE_THUMB_SIDE } from '@liveworkspace/files';

export type Size = { width: number; height: number };

/** `size` no longer than a thumbnail's longest side; never made larger. */
export function thumbSize({ width, height }: Size, side = FILE_THUMB_SIDE): Size {
  const k = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

// Each try is smaller than the last: a worse picture first, then a smaller one.
const TRIES = [
  { quality: 0.82, by: 1 },
  { quality: 0.6, by: 1 },
  { quality: 0.6, by: 0.5 },
] as const;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });

function canvasOf(source: CanvasImageSource, { width, height }: Size, ground: string | null) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

const letGo = (canvas: HTMLCanvasElement | null) => {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
};

/** `source` at `size` as WebP, or JPEG where the browser writes none, under the most a thumbnail may be. */
export async function thumbOf(source: CanvasImageSource, size: Size): Promise<Blob | null> {
  for (const { quality, by } of TRIES) {
    const at = { width: Math.ceil(size.width * by), height: Math.ceil(size.height * by) };
    const canvas = canvasOf(source, at, null);
    if (!canvas) return null;
    let blob = await encode(canvas, 'image/webp', quality);
    letGo(canvas);
    // A browser that writes no WebP answers a PNG. A JPEG has no clear parts, so it stands on white.
    if (blob && blob.type !== 'image/webp') {
      const white = canvasOf(source, at, '#fff');
      blob = white && (await encode(white, 'image/jpeg', quality));
      letGo(white);
    }
    if (blob && blob.size <= FILE_THUMB_BYTES_MAX) return blob;
  }
  return null;
}
