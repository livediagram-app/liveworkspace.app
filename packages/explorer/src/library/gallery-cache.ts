// A space's Gallery read (its list and its usage), kept for a minute (liveworkspace/docs/specs/004-index/one-explorer.md
// "A space's Dashboard", "The read"): a space's Dashboard and its Assets › Images read the same two requests, so the
// one opened second takes the first's answer rather than asking again. Keyed by the Library host the page holds and the
// space (a host builds a fresh Gallery host per call, so the Gallery host itself is no key). Bounded: a few spaces per
// page, each one entry. A read that fails is forgotten at once; an upload or a delete reads again and replaces it.

import { UNKNOWN_USAGE } from './gallery-filter';
import type { GalleryHost, GalleryImage, GalleryUsage } from './types';

/** How long an answer stands in for a fresh read. */
export const GALLERY_CACHE_MS = 60_000;
/** At most this many spaces' answers are kept per Library host. */
const GALLERY_CACHE_MAX = 12;

/** The list (null: images are off where the host keeps them) and which items place each picture. */
export type GalleryRead = { images: GalleryImage[] | null; usage: GalleryUsage };

type Entry = { at: number; read: Promise<GalleryRead> };

const caches = new WeakMap<object, Map<string, Entry>>();

/** The two reads, as the Gallery has always made them: a usage read that fails checks nothing. */
function readNow(host: GalleryHost): Promise<GalleryRead> {
  // Neither is aborted when one asker leaves: another may be waiting on the same answer, and it is a minute's worth.
  const usage = host.usage?.().catch(() => UNKNOWN_USAGE) ?? Promise.resolve(UNKNOWN_USAGE);
  return Promise.all([host.list(), usage]).then(([images, used]) => ({ images, usage: used }));
}

/**
 * The space's Gallery, from the last minute's read when there is one (`fresh` reads again and keeps the new answer).
 * `owner` is the Library host the page holds, `space` the space's key (a team id, '' for My Work).
 */
export function readGallery(
  owner: object,
  space: string,
  host: GalleryHost,
  { fresh = false, now = Date.now() }: { fresh?: boolean; now?: number } = {},
): Promise<GalleryRead> {
  let cache = caches.get(owner);
  if (!cache) {
    cache = new Map();
    caches.set(owner, cache);
  }
  const had = cache.get(space);
  if (!fresh && had && now - had.at < GALLERY_CACHE_MS) return had.read;
  const read = readNow(host);
  const entry: Entry = { at: now, read };
  cache.delete(space);
  cache.set(space, entry);
  if (cache.size > GALLERY_CACHE_MAX) cache.delete(cache.keys().next().value as string);
  read.catch(() => {
    if (cache.get(space) === entry) cache.delete(space);
  });
  return read;
}

/** Forgets a space's answer (a picture deleted): the next read asks again. */
export function forgetGallery(owner: object, space: string): void {
  caches.get(owner)?.delete(space);
}
