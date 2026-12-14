// @vitest-environment jsdom

// The old recent-diagrams note (docs/specs/019-marketing/returning-visitor.md "The old recent-diagrams note"):
// nothing writes it now, and sign-out clears any an older build left, with its thumbnails.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RECENT_NOTE_KEY,
  RECENT_THUMBS_CACHE,
  forgetRecentDiagrams,
} from './recent-diagrams-snapshot';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('forgetRecentDiagrams', () => {
  it('clears the note and the thumbnails an older build left', async () => {
    localStorage.setItem(RECENT_NOTE_KEY, '{"v":1,"diagrams":[]}');
    const deleted: string[] = [];
    vi.stubGlobal('caches', { delete: async (name: string) => deleted.push(name) > 0 });

    await forgetRecentDiagrams();

    expect(localStorage.getItem(RECENT_NOTE_KEY)).toBeNull();
    expect(deleted).toEqual([RECENT_THUMBS_CACHE]);
  });

  it('clears the note where the browser has no Cache Storage', async () => {
    localStorage.setItem(RECENT_NOTE_KEY, 'x');
    vi.stubGlobal('caches', undefined);
    Reflect.deleteProperty(window, 'caches');

    await forgetRecentDiagrams();

    expect(localStorage.getItem(RECENT_NOTE_KEY)).toBeNull();
  });

  it('still settles when Cache Storage refuses', async () => {
    vi.stubGlobal('caches', { delete: () => Promise.reject(new Error('quota')) });

    await expect(forgetRecentDiagrams()).resolves.toBeUndefined();
  });
});
