// In-memory cache of item snapshot thumbnails (each product's snapshots spec), shared
// by every thumbnail on the page.
//
// Without it each thumbnail owned its blob URL and revoked it on unmount,
// so switching Explorer views, folders or routes threw every preview away
// and the next mount went back to the network (at best the browser's HTTP
// cache) and re-decoded it, showing the loader in between. Keyed by the
// same inputs the thumbnail fetches for (viewer, design, version, share
// code), so an edited item's new `savedAt` is a new key and never
// reads the old picture.
//
// A "no snapshot" answer is cached too: it is version-keyed like the
// picture, so it cannot change until the item does. A thrown fetch
// (network error) is not, so the next mount retries it.

export type ThumbnailEntry =
  { status: 'ready'; src: string; backgroundColor: string | null } | { status: 'broken' };

type ThumbnailCacheConfig<Request> = {
  // What a picture is of: who reads it, the item, its version, the share code, and the viewer's appearance where the
  // product draws each half apart.
  keyOf: (req: Request) => readonly unknown[];
  // The product's read of an item's snapshot (its api client): null when it has none.
  fetchUrl: (req: Request) => Promise<{ url: string; backgroundColor: string | null } | null>;
};

// Enough for a full Explorer grid, its folder mosaics and a History dialog,
// while bounding the blob URLs held: each is a few KB to a few hundred KB
// of SVG text. Evicted least recently used.
export const THUMBNAIL_CACHE_MAX = 200;

/** One editor's page-wide thumbnail cache, bound once in its lib/thumbnail-cache.ts. */
export function createThumbnailCache<Request>({ keyOf, fetchUrl }: ThumbnailCacheConfig<Request>) {
  const entries = new Map<string, ThumbnailEntry>();
  const inflight = new Map<string, Promise<ThumbnailEntry>>();

  function thumbnailKey(req: Request): string {
    return JSON.stringify(keyOf(req));
  }

  // A settled entry, if there is one. Pure (no recency bump), so a render
  // can call it.
  function peekThumbnail(key: string): ThumbnailEntry | undefined {
    return entries.get(key);
  }

  // The entry for `req`, fetching it at most once however many thumbnails
  // ask at the same time (an item in both Recent and a folder mosaic).
  function loadThumbnail(req: Request): Promise<ThumbnailEntry> {
    const key = thumbnailKey(req);
    const hit = entries.get(key);
    if (hit) {
      remember(key, hit);
      return Promise.resolve(hit);
    }
    const pending = inflight.get(key);
    if (pending) return pending;
    const request = fetchUrl(req)
      .then((result): ThumbnailEntry => {
        const entry: ThumbnailEntry = result
          ? { status: 'ready', src: result.url, backgroundColor: result.backgroundColor }
          : { status: 'broken' };
        remember(key, entry);
        return entry;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, request);
    return request;
  }

  function remember(key: string, entry: ThumbnailEntry) {
    entries.delete(key);
    entries.set(key, entry);
    while (entries.size > THUMBNAIL_CACHE_MAX) {
      const [oldest, evicted] = entries.entries().next().value!;
      entries.delete(oldest);
      // An <img> that already decoded this URL keeps its pixels; only a
      // fresh mount would miss it, and that mount refetches.
      if (evicted.status === 'ready') URL.revokeObjectURL(evicted.src);
    }
  }

  // The browser could not draw a snapshot it was given (its <img> failed to decode): remembered as broken for that
  // version, so every thumbnail of it, now and on a remount, shows the undrawn sketch instead of a broken image.
  function markThumbnailBroken(key: string) {
    const entry = entries.get(key);
    if (entry?.status === 'ready') URL.revokeObjectURL(entry.src);
    remember(key, { status: 'broken' });
  }

  // Tests only: start each case from an empty cache.
  function resetThumbnailCache() {
    for (const entry of entries.values()) {
      if (entry.status === 'ready') URL.revokeObjectURL(entry.src);
    }
    entries.clear();
    inflight.clear();
  }

  return { thumbnailKey, peekThumbnail, loadThumbnail, markThumbnailBroken, resetThumbnailCache };
}
