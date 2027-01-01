import { describeApiTabs } from '@liveworkspace/editor-suites/api-tabs-suite';
import { vi } from 'vitest';
import { SAVE_TIMEOUT_BASE_MS, saveTimeoutMs } from './core';
import { apiLoadTabRevisioned, apiSaveTab, flushDesignSavesBeacon } from './tabs';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../offline/offline-store', async (original) =>
  (await suite()).offlineStoreMock(original, 'design'),
);
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiTabs({
  noun: 'design',
  apiLoadTabRevisioned,
  apiSaveTab,
  flushItemSavesBeacon: flushDesignSavesBeacon,
  SAVE_TIMEOUT_BASE_MS,
  saveTimeoutMs,

  saysSaveChanges: true,
});
