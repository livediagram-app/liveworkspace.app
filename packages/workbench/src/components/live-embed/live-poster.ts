// An embedded file's picture (liveworkspace/docs/specs/004-index/live-embeds.md "The snapshot picture"): the file's own
// preview, asked of this page's address with the reader's own token, so each reader sees what their access gives them.
// It is drawn small on a canvas twice: the picture shown and exported, which stays in this page's memory, and the coarse
// one the host file keeps (`livePoster`). One read per file per page load, shared by every embed of it. Null when there
// is no preview for this reader, or it cannot be drawn.
import {
  LIVE_POSTER_MAX_CHARS,
  LIVE_POSTER_MAX_EDGE,
  isLiveItem,
  isLivePoster,
  livePictureKey,
} from '@liveworkspace/element-model/live-item';
import { COARSE_PICTURE_MAX_EDGE, isCoarsePicture } from '@liveworkspace/model-core/coarse-picture';
import { withPreviewReader } from '@liveworkspace/media/preview-reader';
import { workbench } from '../../bindings';

export type LivePicture = {
  // The file's picture as this reader may see it: never written into the host file.
  picture: string;
  // What the host file may keep of it, or null when this browser could not make one.
  coarse: string | null;
};

export type LiveAppearance = 'light' | 'dark';

export const appearanceNow = (): LiveAppearance =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

// An item's preview on this page's own address (@liveworkspace/media previews.ts previewItemPath).
const previewPath = (itemId: string, appearance: LiveAppearance) =>
  `/api/previews/items/${encodeURIComponent(itemId)}?appearance=${appearance}`;

// Tried in turn until one fits the cap.
const ENCODINGS: readonly [type: string, quality: number][] = [
  ['image/webp', 0.82],
  ['image/webp', 0.6],
  ['image/jpeg', 0.7],
  ['image/jpeg', 0.5],
];

/** The size to draw at: the longer side at most `maxEdge`, never enlarged, at least one pixel. */
export function posterSize(
  width: number,
  height: number,
  maxEdge = LIVE_POSTER_MAX_EDGE,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The first encoding of `canvas` that fits the cap, else null. */
export function encodePoster(canvas: HTMLCanvasElement): string | null {
  for (const [type, quality] of ENCODINGS) {
    const url = canvas.toDataURL(type, quality);
    // A browser without webp hands back a png: kept only if it fits.
    if (url.length <= LIVE_POSTER_MAX_CHARS && isLivePoster(url)) return url;
  }
  return null;
}

function drawnAt(
  source: CanvasImageSource,
  size: { width: number; height: number },
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Each coarse pixel is the average of what it covers, not one point of it.
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
}

function coarseOf(canvas: HTMLCanvasElement): string | null {
  const small = drawnAt(canvas, posterSize(canvas.width, canvas.height, COARSE_PICTURE_MAX_EDGE));
  const url = small?.toDataURL('image/png');
  return isCoarsePicture(url) ? url : null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** The file's picture now, in `appearance`, as this reader may see it, or null. */
export async function captureLivePicture(
  itemId: string,
  appearance: LiveAppearance,
  origin: string = window.location.origin,
): Promise<LivePicture | null> {
  const bearer = await workbench.api.currentBearer();
  if (!bearer) return null;
  let blob: Blob;
  try {
    // Revalidated, never the browser's copy: the preview answers `private, max-age=86400` under one address, so a
    // cached read would hand back the file as it was up to a day ago, and to a reader whose access has ended since.
    const headers = new Headers({ Authorization: `Bearer ${bearer}` });
    // Named for this reader too, so the copy it leaves in the browser is never another account's (previews.md).
    const res = await fetch(
      new URL(await withPreviewReader(previewPath(itemId, appearance), headers), origin),
      { headers, cache: 'no-cache' },
    );
    if (!res.ok) return null;
    blob = await res.blob();
  } catch {
    return null;
  }
  if (blob.size === 0) return null;
  const src = URL.createObjectURL(blob);
  try {
    const img = await loadImage(src);
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return null;
    const canvas = drawnAt(img, posterSize(img.naturalWidth, img.naturalHeight));
    const picture = canvas && encodePoster(canvas);
    return picture ? { picture, coarse: coarseOf(canvas) } : null;
  } finally {
    URL.revokeObjectURL(src);
  }
}

// One read per file per page load (live-embeds.md "Kept fresh"): two embeds of one file, an export, or an embed that
// leaves the screen and comes back, share it. Bounded by the files embedded in the page. A read that came back with
// nothing (the connection dropped, the sign-in was renewing) is asked again once it is this old, by the next that wants it.
const FAILED_PICTURE_RETRY_MS = 60_000;
type Read = { read: Promise<LivePicture | null>; known?: LivePicture | null; failedAt?: number };
const reads = new Map<string, Read>();

const keyOf = (itemId: string, appearance: LiveAppearance) => `${itemId}:${appearance}`;

/** The file's picture as it is now, read once per page load per file and appearance. `again` reads it anew. */
export function livePictureOf(
  itemId: string,
  appearance: LiveAppearance,
  { again = false, capture = captureLivePicture } = {},
): Promise<LivePicture | null> {
  const key = keyOf(itemId, appearance);
  const held = reads.get(key);
  if (
    held &&
    !again &&
    !(held.failedAt !== undefined && Date.now() - held.failedAt >= FAILED_PICTURE_RETRY_MS)
  )
    return held.read;
  const entry: Read = {
    read: capture(itemId, appearance)
      .catch(() => null)
      .then((got) => {
        entry.known = got;
        if (got === null) entry.failedAt = Date.now();
        return got;
      }),
  };
  reads.set(key, entry);
  return entry.read;
}

/** The picture this page already holds for the file, without asking for it. */
export const heldLivePicture = (itemId: string, appearance: LiveAppearance): string | undefined =>
  reads.get(keyOf(itemId, appearance))?.known?.picture;

/** The coarse picture a host keeps for a file just chosen, read anew, or null. */
export const coarsePictureOf = async (
  itemId: string,
  appearance: LiveAppearance,
): Promise<string | null> =>
  (await livePictureOf(itemId, appearance, { again: true }))?.coarse ?? null;

/** Forgets every read (tests). */
export function forgetLivePictures(): void {
  reads.clear();
}

type MaybeEmbed = { type?: unknown; liveItem?: unknown };

/** The files embedded among `elements`, once each. */
export function embeddedFileIds(elements: readonly object[]): string[] {
  const ids = new Set<string>();
  for (const el of elements as readonly MaybeEmbed[])
    if (el.type === 'video' && isLiveItem(el.liveItem)) ids.add(el.liveItem.itemId);
  return [...ids];
}

/** Adds each embedded file's picture, as this reader may see it, to the pictures an export draws with (by
 *  `livePictureKey`). One that cannot be had is left out, and its embed draws its coarse picture. */
export async function addLivePictures<Image>(
  map: Map<string, { href: string; image?: Image }>,
  elements: readonly object[],
  decode: (src: string) => Promise<Image>,
): Promise<void> {
  await Promise.all(
    embeddedFileIds(elements).map(async (itemId) => {
      const got = await livePictureOf(itemId, appearanceNow());
      if (!got) return;
      try {
        map.set(livePictureKey(itemId), { href: got.picture, image: await decode(got.picture) });
      } catch {
        // Left out: it draws its coarse picture.
      }
    }),
  );
}
