// A card's picture turned a quarter left or right, or mirrored (docs/specs/026-plan/item-types.md "Turning a
// picture"), as a new file to upload. Never lossy twice: a JPEG keeps its bytes and only its Exif Orientation is
// rewritten (@liveworkspace/media orientation.ts); anything else is drawn turned and written as a lossless PNG, or,
// only when that PNG would pass the upload limit, a JPEG at TURN_JPEG_QUALITY, whose later turns are lossless again.
import {
  MAX_IMAGE_BYTES,
  isJpegBytes,
  jpegOrientation,
  orientationAfter,
  withJpegOrientation,
  type PictureTurn,
} from '@liveworkspace/media';

export type { PictureTurn };

/** The quality of the one JPEG a turned picture is written as when its PNG is too big to upload. */
export const TURN_JPEG_QUALITY = 0.92;

/** The canvas a seen picture `width` × `height` is drawn on turned, and the transform (`setTransform`'s a..f) that
 *  draws it there from (0, 0). */
export function turnMatrix(
  turn: PictureTurn,
  width: number,
  height: number,
): { width: number; height: number; matrix: [number, number, number, number, number, number] } {
  if (turn === 'right') return { width: height, height: width, matrix: [0, 1, -1, 0, height, 0] };
  if (turn === 'left') return { width: height, height: width, matrix: [0, -1, 1, 0, 0, width] };
  return { width, height, matrix: [-1, 0, 0, 1, width, 0] };
}

// A name with its extension swapped for `ext` ("photo.webp" → "photo.png"); one with none gets it.
function renamed(name: string, ext: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name || 'image'}.${ext}`;
}

/** How a picture is drawn turned: the browser's canvas, swapped in tests. Null when it can't decode or encode. */
export type TurnCanvas = (
  picture: Blob,
  turn: PictureTurn,
  type: 'image/png' | 'image/jpeg',
  quality?: number,
) => Promise<Blob | null>;

/** `picture` turned, as a file named `name` to upload; null when it can't be read. */
export async function turnedPicture(
  picture: Blob,
  turn: PictureTurn,
  name: string,
  draw: TurnCanvas = canvasTurn,
): Promise<File | null> {
  const bytes = new Uint8Array(await picture.arrayBuffer());
  if (isJpegBytes(bytes)) {
    const turned = withJpegOrientation(bytes, orientationAfter(jpegOrientation(bytes), turn));
    if (turned)
      return new File([turned as Uint8Array<ArrayBuffer>], renamed(name, 'jpg'), {
        type: 'image/jpeg',
      });
  }
  const png = await draw(picture, turn, 'image/png');
  if (png && png.size <= MAX_IMAGE_BYTES)
    return new File([png], renamed(name, 'png'), { type: 'image/png' });
  const jpeg = await draw(picture, turn, 'image/jpeg', TURN_JPEG_QUALITY);
  return jpeg ? new File([jpeg], renamed(name, 'jpg'), { type: 'image/jpeg' }) : null;
}

// The browser's turn: decoded as it is seen (its own orientation applied), drawn through turnMatrix on a canvas of
// the turned size, at whole pixels, so a quarter turn moves every pixel exactly.
const canvasTurn: TurnCanvas = async (picture, turn, type, quality) => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(picture, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  try {
    const { width, height, matrix } = turnMatrix(turn, bitmap.width, bitmap.height);
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.setTransform(...matrix);
      ctx.drawImage(bitmap, 0, 0);
      return await canvas.convertToBlob({ type, ...(quality === undefined ? {} : { quality }) });
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(...matrix);
    ctx.drawImage(bitmap, 0, 0);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  } catch {
    return null;
  } finally {
    bitmap.close();
  }
};
