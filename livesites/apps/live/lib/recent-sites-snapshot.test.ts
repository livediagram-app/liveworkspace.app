// @vitest-environment jsdom

// The recent-sites note's leftovers (docs/specs/019-marketing/returning-visitor.md "The old note"): signing
// out clears an old note and its thumbnails.

import {
  RECENT_SITES_KEY,
  RECENT_THUMBS_CACHE,
  RECENT_THUMBS_CACHE_LEGACY,
} from '@livesites/api-schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetRecentSites } from './recent-sites-snapshot';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('forgetRecentSites', () => {
  it('clears an old note and both thumbnail caches', async () => {
    const names = new Set([RECENT_THUMBS_CACHE, RECENT_THUMBS_CACHE_LEGACY, 'other']);
    vi.stubGlobal('caches', { delete: async (name: string) => names.delete(name) });
    localStorage.setItem(RECENT_SITES_KEY, '{"v":1,"designs":[]}');

    await forgetRecentSites();

    expect(localStorage.getItem(RECENT_SITES_KEY)).toBeNull();
    expect([...names]).toEqual(['other']);
  });

  it('clears the note where the browser has no Cache Storage', async () => {
    localStorage.setItem(RECENT_SITES_KEY, '{"v":1,"designs":[]}');
    await forgetRecentSites();
    expect(localStorage.getItem(RECENT_SITES_KEY)).toBeNull();
  });
});
