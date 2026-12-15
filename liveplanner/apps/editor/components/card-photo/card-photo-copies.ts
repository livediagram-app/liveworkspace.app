// The two copies Add from Photo makes of a photo, in the browser, before anything leaves the device
// (docs/specs/026-plan/card-from-photo.md "Resizing before sending"): the AI copy (at most CARD_PHOTO_AI_EDGE_PX, a
// JPEG within CARD_PHOTO_AI_MAX_BYTES, as a data URL) and the card copy (at most IMPORT_IMAGE_MAX_EDGE_PX, WebP, JPEG
// where the browser can't write WebP). Both are drawn afresh from the decoded photo, which honours its EXIF
// orientation and drops all of its EXIF: no location leaves the device. Through the import pipeline's codec, so it
// runs under Node with a fake one.
import {
  CARD_PHOTO_AI_EDGE_PX,
  CARD_PHOTO_AI_MAX_BYTES,
  CARD_PHOTO_AI_QUALITY,
  cardPhotoDataUrl,
} from '@liveplanner/items';
import {
  IMPORT_IMAGE_JPEG_QUALITY,
  IMPORT_IMAGE_MAX_EDGE_PX,
  IMPORT_IMAGE_MAX_SOURCE_BYTES,
  IMPORT_IMAGE_WEBP_QUALITY,
} from '@liveworkspace/workbench/lib/import-images/constants';
import type { DecodedImage, ImageCodec } from '@liveworkspace/workbench/lib/import-images/types';
import { photoName } from './card-photo-review';

export const PHOTO_NOT_IMAGE = 'That file isn’t a photo this browser can open. Try a JPEG or PNG.';
export const PHOTO_TOO_LARGE = 'That photo is over 50 MB.';
export const PHOTO_ONE_AT_A_TIME = 'Add from Photo takes one photo at a time.';

export type PhotoCopies = {
  // The AI copy, `data:image/jpeg;base64,…`.
  ai: string;
  // The card copy, named as the card keeps it.
  card: File;
};

// The AI copy's steps down when a photo's JPEG is still too big: lower quality, then a smaller picture.
const AI_QUALITIES = [CARD_PHOTO_AI_QUALITY, 0.65, 0.5];
const AI_SHRINK = 0.75;
const AI_TRIES = 4;

const within = (width: number, height: number, edge: number) => {
  const scale = Math.min(1, edge / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

async function aiCopy(
  decoded: DecodedImage,
  codec: ImageCodec,
  toDataUrl: (blob: Blob) => Promise<string>,
): Promise<string | null> {
  let size = within(decoded.width, decoded.height, CARD_PHOTO_AI_EDGE_PX);
  for (let i = 0; i < AI_TRIES; i++) {
    for (const quality of AI_QUALITIES) {
      const blob = await codec.encode(decoded, size.width, size.height, 'image/jpeg', quality);
      if (!blob || blob.type !== 'image/jpeg') return null;
      if (blob.size > CARD_PHOTO_AI_MAX_BYTES) continue;
      return cardPhotoDataUrl(await toDataUrl(blob));
    }
    size = within(size.width, size.height, Math.max(size.width, size.height) * AI_SHRINK);
  }
  return null;
}

async function cardCopy(decoded: DecodedImage, codec: ImageCodec): Promise<Blob | null> {
  const { width, height } = within(decoded.width, decoded.height, IMPORT_IMAGE_MAX_EDGE_PX);
  const webp = await codec.encode(decoded, width, height, 'image/webp', IMPORT_IMAGE_WEBP_QUALITY);
  if (webp?.type === 'image/webp') return webp;
  const jpeg = await codec.encode(decoded, width, height, 'image/jpeg', IMPORT_IMAGE_JPEG_QUALITY);
  return jpeg?.type === 'image/jpeg' ? jpeg : null;
}

/** Both copies of `file`, or the words for why it can't be one. */
export async function photoCopies(
  file: File,
  codec: ImageCodec,
  toDataUrl: (blob: Blob) => Promise<string>,
  now: Date,
): Promise<{ ok: true; copies: PhotoCopies } | { ok: false; said: string }> {
  if (file.size > IMPORT_IMAGE_MAX_SOURCE_BYTES) return { ok: false, said: PHOTO_TOO_LARGE };
  let decoded: DecodedImage | null;
  try {
    decoded = await codec.decode(file, file.type);
  } catch {
    decoded = null;
  }
  if (!decoded || decoded.width < 1 || decoded.height < 1)
    return { ok: false, said: PHOTO_NOT_IMAGE };
  try {
    const ai = await aiCopy(decoded, codec, toDataUrl);
    const card = await cardCopy(decoded, codec);
    if (!ai || !card) return { ok: false, said: PHOTO_NOT_IMAGE };
    const name = photoName(file.name, card.type, now);
    return { ok: true, copies: { ai, card: new File([card], name, { type: card.type }) } };
  } catch {
    return { ok: false, said: PHOTO_NOT_IMAGE };
  } finally {
    decoded.close();
  }
}

/** The one photo among what was dropped, pasted or picked: the first image, and whether there were others. */
export function firstPhoto(list: FileList | readonly File[] | null | undefined): {
  file: File | null;
  more: boolean;
} {
  const all = Array.from(list ?? []);
  const file = all.find((f) => f.type.startsWith('image/')) ?? null;
  return { file, more: all.length > 1 };
}
