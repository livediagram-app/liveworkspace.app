import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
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
import { tabFiles } from './tab-files';

const tab = (photos?: string[]) =>
  ({ id: 't1', name: 'T', elements: [], photos }) as unknown as Tab;

beforeEach(() => {
  blobs.put.mockClear();
  blobs.held = new Set(['old', 'new']);
});

describe('a tab’s files as the page goes', () => {
  it('are held when every one it newly names is here', async () => {
    expect(await tabFiles.held(tab(['old', 'new']), tab(['old']))).toBe(true);
    expect(await tabFiles.held(tab(['lost']), tab(['old']))).toBe(false);
    // One the stored tab already lacks is no reason to refuse the edit.
    expect(await tabFiles.held(tab(['lost', 'new']), tab(['lost']))).toBe(true);
    expect(await tabFiles.held(tab(), undefined)).toBe(true);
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
