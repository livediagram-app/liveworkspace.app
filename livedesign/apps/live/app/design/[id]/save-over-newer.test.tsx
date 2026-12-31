// @vitest-environment jsdom
import { describeSaveOverNewer } from '@liveworkspace/editor-suites/save-over-newer-suite';
import { vi } from 'vitest';

// docs/specs/006-design/delta-saves.md "A save over a newer copy".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/save-over-newer-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('design'));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/lib/timing', async () => (await suite()).timingMock());

import { applyRoomOpToTabs } from './room-op-apply';
import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { keepUnsavedEdits } from './rebase-local-edits';
import { useAutosave } from './useAutosave';
import { useRoomResync } from './useRoomResync';
import { useDesignHistory } from '@/hooks/canvas/useDesignHistory';

describeSaveOverNewer({
  noun: 'design',
  useAutosave,
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  applyRoomOpToTabs,
  keepUnsavedEdits,
  useItemHistory: useDesignHistory,
});
