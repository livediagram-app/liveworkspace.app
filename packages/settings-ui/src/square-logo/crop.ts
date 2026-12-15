// The square logo's crop step (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo", "Padding and
// background"): where a picked picture sits in the square stage as the person drags, zooms and pads it, and the square
// it becomes over its background. Plain numbers, so the steps are tested without a canvas; the drawing and encoding
// are handed in.
import {
  SQUARE_LOGO_FILE_MAX_BYTES,
  SQUARE_LOGO_FILE_TYPES,
  SQUARE_LOGO_SIDE,
  isSquareLogo,
} from '@liveworkspace/settings/square-logo';
import { LogoError } from '../brand-kit/fit-logo';

/** The picture's own size. */
export type CropPicture = { width: number; height: number };

/** How the picture sits in the stage: its zoom (1 fills the square edge to edge) and its top-left corner, in stage
 *  pixels. */
export type Crop = { zoom: number; x: number; y: number };

/** The most a picture zooms in. */
export const MAX_ZOOM = 4;

/** Edge to edge: the whole picture inside the square, its longest side filling it (a wide wordmark shows whole, the
 *  rest of the square clear). Padding is measured from here. */
export const fitZoom = (picture: CropPicture): number =>
  Math.min(picture.width, picture.height) / Math.max(picture.width, picture.height);

/** How small the whole picture may go, as a share of the square: half of it, a quarter clear on each side. */
export const LEAST_FIT = 0.5;

/** The least zoom: the whole picture at LEAST_FIT of the square (Work Tracker 1834: room for padding). */
export const minZoom = (picture: CropPicture): number => fitZoom(picture) * LEAST_FIT;

/** The Padding switch's steps: the whole picture, centred, with `share` of the square clear on each side. */
export const PADDINGS = [
  { id: 'none', label: 'None', share: 0 },
  { id: 'small', label: 'Small', share: 0.08 },
  { id: 'medium', label: 'Medium', share: 0.15 },
  { id: 'large', label: 'Large', share: 0.22 },
] as const;

export type PaddingId = (typeof PADDINGS)[number]['id'];

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

/** Stage pixels a picture pixel takes at `zoom`. */
export const scaleOf = (picture: CropPicture, stage: number, zoom: number): number =>
  (stage / Math.min(picture.width, picture.height)) * zoom;

/** `crop` kept to what the stage allows: the zoom in range, and the picture covering the square on each side it is
 *  larger than it (centred within it on each side it is smaller). */
export function clampCrop(picture: CropPicture, stage: number, crop: Crop): Crop {
  const zoom = clamp(crop.zoom, minZoom(picture), MAX_ZOOM);
  const scale = scaleOf(picture, stage, zoom);
  const free = (length: number, at: number) => {
    const room = stage - length * scale;
    return clamp(at, Math.min(0, room), Math.max(0, room));
  };
  return { zoom, x: free(picture.width, crop.x), y: free(picture.height, crop.y) };
}

/** The first crop: the picture filling the square, centred. */
export function centredCrop(picture: CropPicture, stage: number): Crop {
  const scale = scaleOf(picture, stage, 1);
  return clampCrop(picture, stage, {
    zoom: 1,
    x: (stage - picture.width * scale) / 2,
    y: (stage - picture.height * scale) / 2,
  });
}

/** The crop at a Padding step: the whole picture centred, `share` of the square clear on each side. */
export function paddedCrop(picture: CropPicture, stage: number, padding: PaddingId): Crop {
  const share = PADDINGS.find((p) => p.id === padding)?.share ?? 0;
  const zoom = fitZoom(picture) * (1 - 2 * share);
  const scale = scaleOf(picture, stage, zoom);
  return clampCrop(picture, stage, {
    zoom,
    x: (stage - picture.width * scale) / 2,
    y: (stage - picture.height * scale) / 2,
  });
}

/** The Padding step the crop's zoom is at, or null between steps or cropped in (the slider, wheel or keys moved it). */
export function paddingOf(picture: CropPicture, crop: Crop): PaddingId | null {
  const fit = fitZoom(picture);
  const step = PADDINGS.find((p) => Math.abs(crop.zoom - fit * (1 - 2 * p.share)) < fit * 0.005);
  return step?.id ?? null;
}

/** Moved by `dx`, `dy` stage pixels. */
export const moveCrop = (picture: CropPicture, stage: number, crop: Crop, dx: number, dy: number) =>
  clampCrop(picture, stage, { ...crop, x: crop.x + dx, y: crop.y + dy });

/** Zoomed to `zoom`, the point of the stage at `at` (its centre unless given) staying where it is. */
export function zoomCrop(
  picture: CropPicture,
  stage: number,
  crop: Crop,
  zoom: number,
  at: { x: number; y: number } = { x: stage / 2, y: stage / 2 },
): Crop {
  const next = clamp(zoom, minZoom(picture), MAX_ZOOM);
  const ratio = scaleOf(picture, stage, next) / scaleOf(picture, stage, crop.zoom);
  return clampCrop(picture, stage, {
    zoom: next,
    x: at.x - (at.x - crop.x) * ratio,
    y: at.y - (at.y - crop.y) * ratio,
  });
}

/** Where the picture is drawn in a square of `side` pixels, for the crop seen on a stage of `stage`. */
export function drawRect(
  picture: CropPicture,
  stage: number,
  crop: Crop,
  side: number,
): { x: number; y: number; width: number; height: number } {
  const k = side / stage;
  const scale = scaleOf(picture, stage, crop.zoom) * k;
  return {
    x: crop.x * k,
    y: crop.y * k,
    width: picture.width * scale,
    height: picture.height * scale,
  };
}

/** Draws the crop into a square of `side` and answers a data URL of `type` (the browser may answer another). */
export type SquareDraw = (side: number, type: string, quality: number) => string;

// The sides tried, largest first: 256, then smaller for a picture too detailed to fit at the lowest quality.
const SIDES = [SQUARE_LOGO_SIDE, 192, 128] as const;
const QUALITIES = [0.92, 0.8, 0.65, 0.5] as const;

/** The crop as a stored logo: a WebP (PNG where the browser can't) square of 256 pixels, its quality and then its
 *  side lowered until it fits SQUARE_LOGO_MAX_CHARS; a LogoError('logo_too_large') when nothing fits. */
export function encodeSquareLogo(draw: SquareDraw): string {
  for (const side of SIDES) {
    for (const quality of QUALITIES) {
      const webp = draw(side, 'image/webp', quality);
      // A browser that can't write WebP answers PNG: then the PNG is what is tried, once per side.
      const wroteWebp = webp.startsWith('data:image/webp');
      if (isSquareLogo(webp)) return webp;
      if (!wroteWebp) break;
    }
    const png = draw(side, 'image/png', 1);
    if (isSquareLogo(png)) return png;
  }
  throw new LogoError('logo_too_large');
}

/** What fills the square behind the picture: null keeps it transparent, else a `#rrggbb` colour (White is
 *  `#ffffff`). */
export type LogoFill = string | null;

/** The browser's drawing: the decoded picture on a canvas of `side`, where the crop puts it, over `fill` (a clear
 *  canvas when null, so the WebP or PNG keeps its alpha). */
export function canvasDraw(
  image: CanvasImageSource & CropPicture,
  stage: number,
  crop: Crop,
  fill: LogoFill = null,
): SquareDraw {
  return (side, type, quality) => {
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, side, side);
      }
      ctx.imageSmoothingQuality = 'high';
      const rect = drawRect(image, stage, crop, side);
      ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height);
    }
    return canvas.toDataURL(type, quality);
  };
}

const EXTENSIONS: Record<string, (typeof SQUARE_LOGO_FILE_TYPES)[number]> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

/** Why a picked file can't be a logo, in words, or null when it can: its type (by its MIME type, else its name's
 *  extension) and its size. */
export function logoFileProblem(file: {
  type: string;
  size: number;
  name?: string;
}): string | null {
  const ext = file.name?.split('.').pop()?.toLowerCase() ?? '';
  const type = file.type || EXTENSIONS[ext] || '';
  if (!(SQUARE_LOGO_FILE_TYPES as readonly string[]).includes(type)) {
    return 'Choose a PNG, JPEG, WebP or SVG picture.';
  }
  if (file.size > SQUARE_LOGO_FILE_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `That picture is ${mb} MB. Choose one under ${SQUARE_LOGO_FILE_MAX_BYTES / (1024 * 1024)} MB.`;
  }
  return null;
}
