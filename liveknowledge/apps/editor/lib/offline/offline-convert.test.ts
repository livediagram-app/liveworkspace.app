import {
  apiClient,
  describeOfflineConvert,
  store,
} from '@liveworkspace/editor-suites/offline-convert-suite';
import { describe, expect, it, vi } from 'vitest';
import { DOCUMENT_CONVERSION_HEADER } from '@liveknowledge/api-schema';

// Offline Mode conversions (docs/specs/006-document/offline-mode.md).

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-convert-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/api/core', async () => (await suite()).apiCoreMock());
vi.mock('./offline-images', async () => (await suite()).offlineImagesMock());
vi.mock('./offline-store', async () => (await suite()).offlineStoreMock('document'));

const convert = await import('./offline-convert');
const { takeCloudOffline } = convert;
const { OfflineSyncIncompleteError } = await import('./offline-sync');

describeOfflineConvert({
  conversionHeader: DOCUMENT_CONVERSION_HEADER,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck: true,
  images: true,
  library: false,
});

describe('a knowledgebase’s settings move with it', () => {
  it('keeps a chosen AI Editing on the offline record, under the default Review Period', async () => {
    apiClient.apiLoadItem.mockResolvedValueOnce({
      id: 'd1',
      name: 'Roadmap',
      tabs: [{ id: 't1' }],
      knowledgeSettings: { reviewEvery: 90, aiEditing: 'any', aiEditUnverifies: true },
    });
    await takeCloudOffline('d1', 'owner');
    expect(store.offlinePutRecord.mock.calls[0]![0]).toMatchObject({
      knowledgeSettings: { reviewEvery: 90, aiEditing: 'any', aiEditUnverifies: true },
    });
  });

  it('writes down no settings for a knowledgebase on the defaults', async () => {
    apiClient.apiLoadItem.mockResolvedValueOnce({
      id: 'd1',
      name: 'Roadmap',
      tabs: [{ id: 't1' }],
      knowledgeSettings: { reviewEvery: 90 },
    });
    await takeCloudOffline('d1', 'owner');
    expect(store.offlinePutRecord.mock.calls[0]![0]).not.toHaveProperty('knowledgeSettings');
  });
});
