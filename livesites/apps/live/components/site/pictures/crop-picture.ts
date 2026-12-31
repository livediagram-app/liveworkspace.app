// The crop of a picture that is the wrong shape for a favicon or a social picture (docs/specs/040-publishing/
// publishing.md "Site Pictures"): a frame of the shape it is shown in that stays still, over the picture, which is
// moved and zoomed under it. The geometry is the canvas crop's (@liveworkspace/workbench image-crop-math); here are the
// frame's shape, how far it zooms (never past the size needed, so a crop is never too small) and what is kept. Pure.
import { PICTURE_NEEDS, type PictureSize, type SitePictureKind } from '@livesites/design/site';
import {
  IMAGE_CROP_ZOOM_MAX,
  cropSessionStart,
  type CropRect,
  type CropSession,
} from '@liveworkspace/workbench/lib/image-crop-math';

/** The frame's width in the crop's own units; the stage draws it at whatever width it has. */
export const CROP_UNITS = 1000;

/** The widest a crop is kept (blueprint DEFAULTS P16): a favicon, then a shared link's card. */
const KEPT_WIDTH: Readonly<Record<SitePictureKind, number>> = { favicon: 512, social: 1200 };

/** The picture covering the frame, centred. */
export function startCrop(kind: SitePictureKind, size: PictureSize): CropSession {
  const height = CROP_UNITS / PICTURE_NEEDS[kind].aspect;
  return cropSessionStart({ width: CROP_UNITS, height }, size);
}

/** How far the picture zooms: until the part in the frame is the least size that is not blurred. */
export function cropZoomMax(kind: SitePictureKind, size: PictureSize): number {
  const { aspect, min } = PICTURE_NEEDS[kind];
  const widest = Math.min(size.width, size.height * aspect);
  return Math.max(1, Math.min(IMAGE_CROP_ZOOM_MAX, widest / min.width));
}

/** The part of the picture in the frame, in its own pixels. */
export function croppedPart(session: CropSession, size: PictureSize): CropRect {
  const { frame, picture } = session;
  const scale = size.width / picture.width;
  const width = Math.min(size.width, frame.width * scale);
  const height = Math.min(size.height, frame.height * scale);
  return {
    x: Math.max(0, Math.min(size.width - width, (frame.x - picture.x) * scale)),
    y: Math.max(0, Math.min(size.height - height, (frame.y - picture.y) * scale)),
    width,
    height,
  };
}

/** The size a crop is kept at: its own, or the widest it is shown at when that is smaller. Never enlarged. */
export function keptSize(kind: SitePictureKind, part: CropRect): PictureSize {
  const width = Math.min(KEPT_WIDTH[kind], Math.round(part.width));
  return { width, height: Math.round(width / PICTURE_NEEDS[kind].aspect) };
}

/** The crop's file name, from the picture's: `shopfront.jpg` is kept as `shopfront-favicon.png`. */
export function croppedName(kind: SitePictureKind, name: string): string {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name).trim() || 'picture';
  return kind === 'favicon' ? `${base}-favicon.png` : `${base}-social.jpg`;
}
