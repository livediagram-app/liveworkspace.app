// A space's Gallery read, kept for a minute (gallery-cache.ts): a space's Dashboard and its Assets › Images share one
// list and one usage read; a fresh read replaces it, a failed one is forgotten, and a deleted picture forgets it.
import { describe, expect, it, vi } from 'vitest';
import { forgetGallery, GALLERY_CACHE_MS, readGallery } from './gallery-cache';
import type { GalleryHost } from './types';

function host(over: Partial<GalleryHost> = {}): GalleryHost {
  return {
    list: vi.fn(async () => [{ id: 'a', byteSize: 1, width: 1, height: 1 }]),
    usage: vi.fn(async () => ({ uses: {}, unchecked: new Set<string>() })),
    imageBlob: vi.fn(async () => null),
    remove: vi.fn(async () => {}),
    ...over,
  };
}

describe('readGallery', () => {
  it('answers a second ask within the minute from the first read, per space', async () => {
    const owner = {};
    const h = host();
    const first = await readGallery(owner, '', h, { now: 1000 });
    const again = await readGallery(owner, '', host(), { now: 1000 + GALLERY_CACHE_MS - 1 });
    expect(again).toBe(first);
    expect(h.list).toHaveBeenCalledTimes(1);
    expect(h.usage).toHaveBeenCalledTimes(1);
    // Another space, or another page's host, reads its own.
    const team = host();
    await readGallery(owner, 't1', team, { now: 1000 });
    expect(team.list).toHaveBeenCalledTimes(1);
    const other = host();
    await readGallery({}, '', other, { now: 1000 });
    expect(other.list).toHaveBeenCalledTimes(1);
  });

  it('reads again once the minute is up, when asked fresh, and after a forget', async () => {
    const owner = {};
    const h = host();
    await readGallery(owner, '', h, { now: 0 });
    await readGallery(owner, '', h, { now: GALLERY_CACHE_MS });
    expect(h.list).toHaveBeenCalledTimes(2);
    await readGallery(owner, '', h, { now: GALLERY_CACHE_MS, fresh: true });
    expect(h.list).toHaveBeenCalledTimes(3);
    forgetGallery(owner, '');
    await readGallery(owner, '', h, { now: GALLERY_CACHE_MS });
    expect(h.list).toHaveBeenCalledTimes(4);
  });

  it('forgets a read that failed, and checks nothing when the usage fails', async () => {
    const owner = {};
    const failing = host({ list: vi.fn(async () => Promise.reject(new Error('down'))) });
    await expect(readGallery(owner, '', failing, { now: 0 })).rejects.toThrow('down');
    const ok = host({ usage: vi.fn(async () => Promise.reject(new Error('usage down'))) });
    const read = await readGallery(owner, '', ok, { now: 1 });
    expect(ok.list).toHaveBeenCalledTimes(1);
    expect(read.usage.unchecked).toBe('all');
  });
});
