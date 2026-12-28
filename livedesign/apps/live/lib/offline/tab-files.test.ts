import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page, Tab } from '@livedesign/design';
import type { PhotoBlobEntry } from '@livedesign/api-schema';

// docs/specs/006-design/offline-mode.md "The last edits as the page goes": a tab never names pixels this browser does
// not hold.
vi.mock('@livedesign/photo-engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@livedesign/photo-engine')>()),
  photoBlobIdsOf: (tab: { photos?: string[] }) => new Set(tab.photos ?? []),
}));
const blobs = vi.hoisted(() => ({ put: vi.fn(async () => {}), held: new Set<string>() }));
vi.mock('../photo-editor/offline-blobs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../photo-editor/offline-blobs')>()),
  offlinePutBlobs: blobs.put,
  offlineBlobsHeld: vi.fn(async (ids: string[]) => new Set(ids.filter((id) => blobs.held.has(id)))),
}));

import { photoUploads } from '../photo-editor/upload-queue';
import { tabFiles, withPicturesAsStored } from './tab-files';

const tab = (photos?: string[]) =>
  ({ id: 't1', name: 'T', elements: [], photos }) as unknown as Tab;

beforeEach(() => {
  blobs.put.mockClear();
  blobs.held = new Set(['old', 'new']);
});

describe('a tab’s files as the page goes', () => {
  it('are missing when one it newly names is not here', async () => {
    expect(await tabFiles.missing(tab(['old', 'new']), tab(['old']))).toBeNull();
    expect(await tabFiles.missing(tab(['lost']), tab(['old']))).toBe(withPicturesAsStored);
    // One the stored tab already lacks is no reason to refuse the edit.
    expect(await tabFiles.missing(tab(['lost', 'new']), tab(['lost']))).toBeNull();
    expect(await tabFiles.missing(tab(), undefined)).toBeNull();
  });

  describe('that never came', () => {
    const page = (id: string, over: Partial<Page> = {}): Page => ({
      id,
      orientation: 'landscape',
      size: 'photo',
      kind: 'photo',
      fit: { width: 400, height: 300 },
      ...over,
    });
    const el = (id: string, x = 0) =>
      ({ id, type: 'shape', x }) as unknown as Tab['elements'][number];
    const stored = {
      id: 't1',
      name: 'T',
      elements: [el('a'), el('b')],
      pages: [page('p1'), { id: 'p2', orientation: 'portrait' }],
      photos: { p1: { width: 400, height: 300, layers: [] } },
    } as Tab;
    const now = (over: Partial<Tab> = {}): Tab => ({
      ...stored,
      photos: { p1: { width: 400, height: 300, layers: [], rev: 2 } },
      models: {},
      ...over,
    });

    it('leave the pictures as they stood, and every other edit goes in', () => {
      const edited = now({ name: 'Renamed', elements: [el('a', 9), el('b'), el('c')] });
      const { models: _none, ...rest } = edited;
      expect(withPicturesAsStored(edited, stored)).toEqual({ ...rest, photos: stored.photos });
      expect(withPicturesAsStored(now(), stored)).toEqual(stored);
      // Another page made or named is no part of a picture.
      const named = now({ pages: [page('p1', { name: 'Cover' }), page('p3', { kind: 'logo' })] });
      expect(withPicturesAsStored(named, stored)?.pages).toBe(named.pages);
    });

    it.each<[string, Partial<Tab>]>([
      ['a photo page made with it', { pages: [...stored.pages!, page('p3')] }],
      ['a photo page deleted', { pages: [stored.pages![1]!] }],
      [
        'a photo cropped, which moves what is on the pages after it',
        { pages: [page('p1', { fit: { width: 100, height: 300 } }), stored.pages![1]!] },
      ],
      ['an element gone, perhaps into a layer', { elements: [el('a')] }],
    ])('leave the whole tab as it stood with %s', (_, over) => {
      expect(withPicturesAsStored(now(over), stored)).toBeNull();
    });

    it('leave out a tab this browser never stored', () => {
      expect(withPicturesAsStored(now(), undefined)).toBeNull();
    });
  });

  it('are sent to the store at once while they wait their turn', () => {
    expect(tabFiles.onTheWay(tab(['new']))).toBe(false);
    const entry: PhotoBlobEntry = { id: 'new', type: 'image/png', bytes: new Uint8Array([1]) };
    photoUploads.enqueue('t1', [entry]);
    expect(tabFiles.onTheWay(tab(['new']))).toBe(true);
    expect(blobs.put).toHaveBeenCalledWith([entry]);
    // A tab with no photo waits for nothing.
    expect(tabFiles.onTheWay(tab())).toBe(false);
  });
});
