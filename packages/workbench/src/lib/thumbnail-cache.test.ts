// The page-wide thumbnail cache (each product's snapshots spec): bounded, least recently
// used out first, and an evicted picture's blob URL is released.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THUMBNAIL_CACHE_MAX, createThumbnailCache } from './thumbnail-cache';

type Req = { ownerId: string; itemId: string; version: number; shareCode: string | null };
const { loadThumbnail, peekThumbnail, resetThumbnailCache, thumbnailKey } =
  createThumbnailCache<Req>({
    keyOf: (r) => [r.ownerId, r.itemId, r.version, r.shareCode],
    fetchUrl: async (r) => ({ url: `blob:${r.itemId}`, backgroundColor: null }),
  });

const req = (itemId: string) => ({ ownerId: 'me', itemId, version: 1, shareCode: null });

beforeEach(() => {
  URL.revokeObjectURL = vi.fn();
  resetThumbnailCache();
});

describe('thumbnail cache', () => {
  it('evicts the least recently used picture and releases its blob URL', async () => {
    for (let i = 0; i < THUMBNAIL_CACHE_MAX; i++) await loadThumbnail(req(`d${i}`));
    // Touch the oldest, so the second-oldest is now the one to go.
    await loadThumbnail(req('d0'));
    await loadThumbnail(req('overflow'));
    expect(peekThumbnail(thumbnailKey(req('d0')))).toBeDefined();
    expect(peekThumbnail(thumbnailKey(req('d1')))).toBeUndefined();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:d1');
  });
});
