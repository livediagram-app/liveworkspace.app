import { describeApiTabs } from '@liveworkspace/editor-suites/api-tabs-suite';
import { vi } from 'vitest';
import { SAVE_TIMEOUT_BASE_MS, saveTimeoutMs } from './core';
import { apiLoadTabRevisioned, apiSaveTab, flushDocumentSavesBeacon } from './tabs';
import { resetKeepaliveBudget } from './unload-requests';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../offline/offline-store', async (original) =>
  (await suite()).offlineStoreMock(original, 'document'),
);
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiTabs({
  noun: 'document',
  apiLoadTabRevisioned,
  apiSaveTab,
  flushItemSavesBeacon: flushDocumentSavesBeacon,
  SAVE_TIMEOUT_BASE_MS,
  saveTimeoutMs,

  saysSaveChanges: true,
  resetKeepaliveBudget,
});
