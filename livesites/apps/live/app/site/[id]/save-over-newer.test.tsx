// @vitest-environment jsdom
import { describeSaveOverNewer } from '@liveworkspace/editor-suites/save-over-newer-suite';
import { vi } from 'vitest';

// docs/specs/006-site/delta-saves.md "A save over a newer copy".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/save-over-newer-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('site'));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/lib/timing', async () => (await suite()).timingMock());

import { applyRoomOpToTabs } from './room-op-apply';
import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { keepUnsavedEdits } from './rebase-local-edits';
import { useAutosave } from './useAutosave';
import { useRoomResync } from './useRoomResync';
import { useSiteHistory } from '@/hooks/canvas/useSiteHistory';

describeSaveOverNewer({
  noun: 'site',
  useAutosave,
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  applyRoomOpToTabs,
  keepUnsavedEdits,
  useItemHistory: useSiteHistory,
});
