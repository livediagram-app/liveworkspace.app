import { describeOfflineConvert } from '@liveworkspace/editor-suites/offline-convert-suite';
import { vi } from 'vitest';
import { DOCUMENT_CONVERSION_HEADER } from '@livedocuments/api-schema';

// Offline Mode conversions (docs/specs/006-document/offline-mode.md).

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-convert-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/api/core', async () => (await suite()).apiCoreMock());
vi.mock('./offline-images', async () => (await suite()).offlineImagesMock());
vi.mock('./offline-store', async () => (await suite()).offlineStoreMock('document'));

const convert = await import('./offline-convert');
const { OfflineSyncIncompleteError } = await import('./offline-sync');

describeOfflineConvert({
  conversionHeader: DOCUMENT_CONVERSION_HEADER,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck: true,
  images: true,
  library: false,
});
