import 'fake-indexeddb/auto';
import { baseIsAnotherSave, saveIsStale } from '@liveworkspace/api-schema/tab-delta';
import { describeClosingSave } from '@liveworkspace/editor-suites/closing-save-suite';
import { vi } from 'vitest';
import {
  apiLoadTabRevisioned,
  apiSaveTab,
  apiTakeDraftReplay,
  flushDocumentSavesBeacon,
  onTabDraft,
} from './tabs';
import { resetKeepaliveBudget } from './unload-requests';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeClosingSave({
  noun: 'document',
  saveIsStale,
  baseIsAnotherSave,
  apiLoadTabRevisioned,
  apiSaveTab,
  apiTakeDraftReplay,
  onTabDraft,
  flushItemSavesBeacon: flushDocumentSavesBeacon,
  resetKeepaliveBudget,
});
