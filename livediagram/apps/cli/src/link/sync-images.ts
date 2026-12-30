// The images a sync saves beside a mirror file (docs/specs/027-repositories/repository-link.md "Images"; blueprint
// "Images"): each image a document uses read once from the api as the person, named by a hash of its bytes, within
// the limits, and recorded in the mirror file as the file it is saved as or why it is not.

import type { VerbContext } from '@livediagram/agent-verbs';
import { sha256Hex, tabImageIds } from '@livediagram/api-schema';
import { plural } from '@livediagram/document';
import { ApiError } from '@liveworkspace/api-client';
import { sniffImageType } from '@liveworkspace/api-schema/image-sniff';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { failureOf } from '@liveworkspace/cli-kit/app/failure-of';
import type { ImageSkip, SavedImage, SavedImages } from '../sync/pull-file';
import {
  IMAGE_FILE_HEX,
  SYNC_IMAGE_MAX_BYTES,
  SYNC_IMAGES_MAX,
  SYNC_IMAGES_TOTAL_BYTES,
} from './constants';
import type { MirrorFile } from './mirror-file';
import type { MirrorTree } from './mirror-tree';
import { PRODUCT } from '../product';

// What a pass did with one document's images, for its line and its exit.
export type ImagesDone = {
  // Image files written.
  saved: number;
  // Images found not to be saved this time, by why.
  skipped: Partial<Record<ImageSkip, number>>;
  // Reads that failed for a transient reason, tried again at the next sync, and the exit that failure asks for.
  failed: number;
  exit: 0 | 6 | 7;
  // The saved images removed because the link no longer saves them.
  cleared: boolean;
  // A dry run's: how many images a sync would read.
  due: number;
};

export const nothingDone = (): ImagesDone => ({
  saved: 0,
  skipped: {},
  failed: 0,
  exit: 0,
  cleared: false,
  due: 0,
});

const EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;

const SKIP_TEXT: Record<ImageSkip, string> = {
  'too-large': 'too large (over 1 MB)',
  'past-limit': 'past the limit (50 images or 10 MB a document)',
  missing: 'no longer in livediagram',
  unsupported: 'not a PNG, JPEG, WebP or GIF',
};

export function imagesText(done: ImagesDone): string {
  return [
    ...(done.cleared ? ['images removed'] : []),
    ...(done.due > 0 ? [`${plural(done.due, 'image')} to save`] : []),
    ...(done.saved > 0 ? [`${plural(done.saved, 'image')} saved`] : []),
    ...Object.entries(done.skipped).map(
      ([why, n]) => `${plural(n, 'image')} not saved: ${SKIP_TEXT[why as ImageSkip]}`,
    ),
    ...(done.failed > 0
      ? [`${plural(done.failed, 'image')} could not be read; the next sync tries again`]
      : []),
  ].join(' · ');
}

const imageIdsOf = (file: MirrorFile) => [...new Set(file.document.tabs.flatMap(tabImageIds))];

// What a record says of one image: its file's name, or why it has none; both null when it says nothing.
export function recordedImage(images: SavedImages | undefined, id: string) {
  const image: SavedImage | null = images && Object.hasOwn(images, id) ? images[id]! : null;
  return {
    file: image && 'file' in image ? image.file : null,
    skipped: image && 'skipped' in image ? image.skipped : null,
  };
}

// What an in-step document's images still need: null when its record and its folder hold what the link asks for.
export async function imagesDue(
  tree: MirrorTree,
  path: string,
  file: MirrorFile,
  on: boolean,
): Promise<ImagesDone | null> {
  const recorded = file.livediagramSync.images;
  if (!on) return recorded ? { ...nothingDone(), cleared: true } : null;
  const there = await tree.images(path);
  const due = imageIdsOf(file).filter((id) => {
    const { file: name, skipped } = recordedImage(recorded, id);
    return name === null ? skipped === null : !there.has(name);
  }).length;
  return due > 0 ? { ...nothingDone(), due } : null;
}

type Read = { bytes: Uint8Array } | { skipped: ImageSkip } | { exit: 6 | 7 };

// One image as the person may read it through its document. A 401 ends the pass, as every read's does (RL14).
async function readImage(
  ctx: VerbContext,
  host: string,
  documentId: string,
  id: string,
): Promise<Read> {
  try {
    const response = await ctx.api.fetch(
      `/images/${encodeURIComponent(id)}?d=${encodeURIComponent(documentId)}`,
    );
    if (response.status === 404) return { skipped: 'missing' };
    if (!response.ok) throw new ApiError(response.status, await response.text(), null);
    if (Number(response.headers.get('Content-Length')) > SYNC_IMAGE_MAX_BYTES) {
      await response.body?.cancel();
      return { skipped: 'too-large' };
    }
    return { bytes: new Uint8Array(await response.arrayBuffer()) };
  } catch (err) {
    const { exit } = failureOf(err, host, PRODUCT);
    if (exit === EXIT.auth) throw err;
    return { exit: exit === EXIT.rateLimited ? EXIT.rateLimited : EXIT.failure };
  }
}

// The document's images saved beside `path`, and `file` with its record of them. `before` is the record the mirror
// file held: an image whose file is still there, or that was too large, is not read again.
export async function saveImages(input: {
  ctx: VerbContext;
  host: string;
  tree: MirrorTree;
  path: string;
  file: MirrorFile;
  before: SavedImages | undefined;
}): Promise<{ file: MirrorFile; done: ImagesDone }> {
  const { ctx, host, tree, path, file, before } = input;
  const done = nothingDone();
  const there = await tree.images(path);
  const kept = new Map<string, number>();
  const images = new Map<string, SavedImage>();
  let total = 0;
  let full = false;
  const skip = (id: string, why: ImageSkip) => {
    images.set(id, { skipped: why });
    if (recordedImage(before, id).skipped !== why) done.skipped[why] = (done.skipped[why] ?? 0) + 1;
  };
  for (const id of imageIdsOf(file)) {
    const was = recordedImage(before, id);
    if (was.skipped === 'too-large' || full) {
      skip(id, was.skipped === 'too-large' ? 'too-large' : 'past-limit');
      continue;
    }
    const held = was.file === null ? null : await tree.readImage(path, was.file);
    const read: Read = held ? { bytes: held } : await readImage(ctx, host, file.document.id, id);
    if ('exit' in read) {
      done.failed += 1;
      done.exit = Math.max(done.exit, read.exit) as ImagesDone['exit'];
      continue;
    }
    if ('skipped' in read) {
      skip(id, read.skipped);
      continue;
    }
    const { bytes } = read;
    const type = sniffImageType(bytes);
    if (type === null || bytes.byteLength > SYNC_IMAGE_MAX_BYTES) {
      skip(id, type === null ? 'unsupported' : 'too-large');
      continue;
    }
    const name = `${(await sha256Hex(new Uint8Array(bytes))).slice(0, IMAGE_FILE_HEX)}.${EXTENSIONS[type]}`;
    if (!kept.has(name)) {
      if (kept.size >= SYNC_IMAGES_MAX || total + bytes.byteLength > SYNC_IMAGES_TOTAL_BYTES) {
        full = true;
        skip(id, 'past-limit');
        continue;
      }
      kept.set(name, bytes.byteLength);
      total += bytes.byteLength;
      if (!there.has(name)) {
        await tree.writeImage(path, name, bytes);
        done.saved += 1;
      }
    }
    images.set(id, { file: name });
  }
  ctx.log(
    `images ${file.document.id} saved ${done.saved} kept ${kept.size} failed ${done.failed} bytes ${total}`,
  );
  return {
    file: {
      ...file,
      livediagramSync: { ...file.livediagramSync, images: Object.fromEntries(images) },
    },
    done,
  };
}

// The image files a record names.
export const imageFilesOf = (images: SavedImages | undefined): Set<string> =>
  new Set(Object.values(images ?? {}).flatMap((i) => ('file' in i ? [i.file] : [])));

// Whether the pass has anything to say about a document's images.
export const didAnything = (done: ImagesDone): boolean => imagesText(done) !== '';
