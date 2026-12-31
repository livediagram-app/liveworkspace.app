'use client';
// A picture read in the browser for the favicon and social pictures (docs/specs/040-publishing/publishing.md "Site
// Pictures"): its size, and a part of it as a new file.
import type { PictureSize, SitePictureKind } from '@livesites/design/site';
import type { CropRect } from '@liveworkspace/workbench/lib/image-crop-math';
import { croppedName, keptSize } from './crop-picture';

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // A picture on another website is drawn only when that site allows it to be read.
    if (/^https?:/i.test(url)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('unreadable'));
    img.src = url;
  });
}

/** Its size in pixels, or null when the browser can't read it. Reading a size needs no leave from its website. */
export function measurePicture(url: string): Promise<PictureSize | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve(
        img.naturalWidth && img.naturalHeight
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : null,
      );
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** The part of a picture as a file: a PNG favicon, which keeps what is see-through, or a JPEG social picture, on white
 *  where it is see-through. Null when the browser may not read the picture. */
export async function cropPictureFile(
  url: string,
  part: CropRect,
  kind: SitePictureKind,
  name: string,
): Promise<File | null> {
  try {
    const img = await load(url);
    const { width, height } = keptSize(kind, part);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (kind === 'social') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, part.x, part.y, part.width, part.height, 0, 0, width, height);
    const type = kind === 'favicon' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    return blob ? new File([blob], croppedName(kind, name), { type }) : null;
  } catch {
    return null;
  }
}
