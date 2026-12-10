// Offline previews (liveworkspace/docs/specs/004-index/one-explorer.md "Offline previews"): the store an app keeps its
// Offline items' drawings in, for every Explorer on its origin. Kept per app and item at a version, never over a newer
// one, never one too big, trimmed to the newest PREVIEW_STORE_MAX per app, dropped with the item, heard as it changes,
// and read as "none" wherever IndexedDB is missing.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PREVIEW_STORE_MAX,
  PREVIEW_SVG_MAX,
  __resetThisBrowserPreviews,
  dropThisBrowserPreview,
  putThisBrowserPreview,
  readThisBrowserPreview,
  subscribeThisBrowserPreviews,
  thisBrowserPreviewVersions,
} from './this-browser-previews';

const drawing = (version: number, art = `<svg>${version}</svg>`) => ({
  version,
  light: art,
  dark: `${art}-dark`,
});

beforeEach(() => {
  __resetThisBrowserPreviews();
  vi.stubGlobal('indexedDB', new IDBFactory());
});

afterEach(() => {
  __resetThisBrowserPreviews();
  vi.unstubAllGlobals();
});

describe('the Offline preview store', () => {
  it('keeps a drawing and reads it back, per app', async () => {
    expect(await putThisBrowserPreview('liveplanner', 'a', drawing(5))).toBe(true);
    expect(await readThisBrowserPreview('liveplanner', 'a')).toEqual(drawing(5));
    expect(await readThisBrowserPreview('livediagram', 'a')).toBeNull();
    expect(await readThisBrowserPreview('liveplanner', 'b')).toBeNull();
  });

  it('replaces an older drawing, never a newer one', async () => {
    await putThisBrowserPreview('liveplanner', 'a', drawing(5));
    expect(await putThisBrowserPreview('liveplanner', 'a', drawing(7))).toBe(true);
    expect(await putThisBrowserPreview('liveplanner', 'a', drawing(6))).toBe(false);
    expect((await readThisBrowserPreview('liveplanner', 'a'))?.version).toBe(7);
  });

  it('never keeps a drawing too big', async () => {
    const huge = 'x'.repeat(PREVIEW_SVG_MAX + 1);
    expect(await putThisBrowserPreview('liveplanner', 'a', drawing(1, huge))).toBe(false);
    expect(await readThisBrowserPreview('liveplanner', 'a')).toBeNull();
  });

  it('answers each kept version without reading a picture, for one app', async () => {
    await putThisBrowserPreview('liveplanner', 'a', drawing(5));
    await putThisBrowserPreview('liveplanner', 'b', drawing(6));
    await putThisBrowserPreview('livediagram', 'c', drawing(7));
    expect(await thisBrowserPreviewVersions('liveplanner')).toEqual(
      new Map([
        ['a', 5],
        ['b', 6],
      ]),
    );
  });

  it('keeps the newest PREVIEW_STORE_MAX per app, the least recently kept out', async () => {
    for (let i = 0; i < PREVIEW_STORE_MAX + 2; i += 1)
      await putThisBrowserPreview('liveplanner', `p${i}`, drawing(1), 1_000 + i);
    await putThisBrowserPreview('livediagram', 'other', drawing(1), 1);
    const kept = await thisBrowserPreviewVersions('liveplanner');
    expect(kept.size).toBe(PREVIEW_STORE_MAX);
    expect(kept.has('p0')).toBe(false);
    expect(kept.has('p1')).toBe(false);
    expect(kept.has(`p${PREVIEW_STORE_MAX + 1}`)).toBe(true);
    expect(await readThisBrowserPreview('liveplanner', 'p0')).toBeNull();
    expect(await readThisBrowserPreview('livediagram', 'other')).not.toBeNull();
  });

  it('drops a drawing with its item, and tells this tab', async () => {
    const heard = vi.fn();
    const stop = subscribeThisBrowserPreviews('liveplanner', heard);
    await putThisBrowserPreview('liveplanner', 'a', drawing(5));
    await dropThisBrowserPreview('liveplanner', 'a');
    expect(await readThisBrowserPreview('liveplanner', 'a')).toBeNull();
    expect(heard.mock.calls).toEqual([['a'], ['a']]);
    stop();
    await putThisBrowserPreview('liveplanner', 'b', drawing(5));
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('only tells the app the change is for', async () => {
    const heard = vi.fn();
    const stop = subscribeThisBrowserPreviews('livediagram', heard);
    await putThisBrowserPreview('liveplanner', 'a', drawing(5));
    expect(heard).not.toHaveBeenCalled();
    stop();
  });

  it('reads as none kept where there is no IndexedDB', async () => {
    __resetThisBrowserPreviews();
    vi.stubGlobal('indexedDB', undefined);
    expect(await putThisBrowserPreview('liveplanner', 'a', drawing(5))).toBe(false);
    expect(await readThisBrowserPreview('liveplanner', 'a')).toBeNull();
    expect((await thisBrowserPreviewVersions('liveplanner')).size).toBe(0);
    await expect(dropThisBrowserPreview('liveplanner', 'a')).resolves.toBeUndefined();
  });

  it('reads as none kept where the database will not open', async () => {
    __resetThisBrowserPreviews();
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new Error('blocked');
      },
    });
    expect(await readThisBrowserPreview('liveplanner', 'a')).toBeNull();
  });
});
