import { describeApiTabs } from '@liveworkspace/editor-suites/api-tabs-suite';
import { vi } from 'vitest';
import { SAVE_TIMEOUT_BASE_MS, saveTimeoutMs } from './core';
import { apiLoadTabRevisioned, apiSaveTab, flushSiteSavesBeacon } from './tabs';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../offline/offline-store', async (original) =>
  (await suite()).offlineStoreMock(original, 'site'),
);
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiTabs({
  noun: 'site',
  apiLoadTabRevisioned,
  apiSaveTab,
  flushItemSavesBeacon: flushSiteSavesBeacon,
  SAVE_TIMEOUT_BASE_MS,
  saveTimeoutMs,

  saysSaveChanges: true,
});
