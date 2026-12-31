import {
  calls,
  describeOfflineConvert,
  store,
} from '@liveworkspace/editor-suites/offline-convert-suite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DESIGN_CONVERSION_HEADER } from '@livedesign/api-schema';

// Offline Mode conversions (docs/specs/006-design/offline-mode.md).

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-convert-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('design'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/api/core', async () => (await suite()).apiCoreMock());
vi.mock('./offline-images', async () => (await suite()).offlineImagesMock());
vi.mock('@/lib/api/components', async () => (await suite()).componentsApiMock());
vi.mock('./offline-store', async () => (await suite()).offlineStoreMock('design'));
vi.mock('./offline-blob-moves', () => ({
  downloadTabBlobs: vi.fn(async () => []),
  uploadTabBlobs: vi.fn(async () => {}),
}));
vi.mock('../photo-editor/offline-blobs', () => ({
  offlinePutBlobs: vi.fn(async () => {}),
}));

const blobMoves = await import('./offline-blob-moves');
const offlineBlobs = await import('../photo-editor/offline-blobs');
const convert = await import('./offline-convert');
const { saveOfflineToCloud, takeCloudOffline } = convert;
const { OfflineSyncIncompleteError } = await import('./offline-sync');

describeOfflineConvert({
  conversionHeader: DESIGN_CONVERSION_HEADER,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck: false,
  images: true,
  library: true,
});

describe('photo and model blobs move with the design', () => {
  // docs/specs/031-photo/photo-store.md "Offline Mode designs": Sync Design uploads every blob its photos name
  // before the local copy goes; Take Offline downloads them before the server copy goes. Either refuses when a
  // blob cannot be moved.
  beforeEach(() => {
    vi.mocked(blobMoves.uploadTabBlobs).mockImplementation(async () => {
      calls.push('uploadTabBlobs');
    });
    vi.mocked(blobMoves.downloadTabBlobs).mockImplementation(async () => {
      calls.push('downloadTabBlobs');
      return [];
    });
    vi.mocked(offlineBlobs.offlinePutBlobs).mockImplementation(async () => {
      calls.push('offlinePutBlobs');
    });
  });

  it('uploads the blobs to the cloud copy before the local one goes', async () => {
    await saveOfflineToCloud('d1', 'owner');
    expect(calls).toEqual(['apiCreateItem', 'uploadTabBlobs', 'offlineDeleteItem']);
  });

  it('takes the cloud copy back, keeping the local one, when a blob fails to go up', async () => {
    vi.mocked(blobMoves.uploadTabBlobs).mockRejectedValueOnce(new Error('blob upload'));
    await expect(saveOfflineToCloud('d1', 'owner')).rejects.toThrow('blob upload');
    expect(calls).toEqual(['apiCreateItem', 'apiDelete']);
    expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
  });

  it('keeps the blobs in this browser before the server copy goes', async () => {
    await takeCloudOffline('d1', 'owner');
    expect(calls).toEqual(['downloadTabBlobs', 'offlinePutBlobs', 'offlinePutRecord', 'apiDelete']);
  });

  it('leaves the server copy alone when a blob fails to come down', async () => {
    vi.mocked(blobMoves.downloadTabBlobs).mockRejectedValueOnce(new Error('blob download'));
    await expect(takeCloudOffline('d1', 'owner')).rejects.toThrow('blob download');
    expect(calls).not.toContain('offlinePutRecord');
    expect(calls).not.toContain('apiDelete');
  });
});
