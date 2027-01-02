import 'fake-indexeddb/auto';
import { baseIsAnotherSave, saveIsStale } from '@liveworkspace/api-schema/tab-delta';
import { describeClosingSave } from '@liveworkspace/editor-suites/closing-save-suite';
import { vi } from 'vitest';
import {
  apiLoadTabRevisioned,
  apiSaveTab,
  apiTakeDraftReplay,
  flushProjectSavesBeacon,
  onTabDraft,
} from './tabs';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeClosingSave({
  noun: 'project',
  saveIsStale,
  baseIsAnotherSave,
  apiLoadTabRevisioned,
  apiSaveTab,
  apiTakeDraftReplay,
  onTabDraft,
  flushItemSavesBeacon: flushProjectSavesBeacon,
});
