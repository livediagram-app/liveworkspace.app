import { describeOfflineConvert } from '@liveworkspace/editor-suites/offline-convert-suite';
import { vi } from 'vitest';
import { SITE_CONVERSION_HEADER } from '@livesites/api-schema';

// Offline Mode conversions (docs/specs/006-site/offline-mode.md).

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-convert-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('site'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/api/core', async () => (await suite()).apiCoreMock());
vi.mock('./offline-images', async () => (await suite()).offlineImagesMock());
vi.mock('@/lib/api/components', async () => (await suite()).componentsApiMock());
vi.mock('./offline-store', async () => (await suite()).offlineStoreMock('site'));

const convert = await import('./offline-convert');
const { OfflineSyncIncompleteError } = await import('./offline-sync');

describeOfflineConvert({
  conversionHeader: SITE_CONVERSION_HEADER,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck: false,
  images: true,
  library: true,
});
