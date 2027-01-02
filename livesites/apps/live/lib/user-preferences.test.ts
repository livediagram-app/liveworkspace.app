import { describeUserPreferences } from '@liveworkspace/editor-suites/user-preferences-suite';
import { vi } from 'vitest';

// docs/specs/007-editor/user-preferences.md, over this editor's own store.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/user-preferences-suite'));
vi.mock('./api-client', async () => (await suite()).apiClientMock());

import { setWorkbenchConfinement } from './api/workbench-confinement';
import {
  __resetPreferencesSync,
  PREFERENCES_SERVER_KEY,
  PREFERENCES_SAVE_DEBOUNCE_MS,
} from './preferences-sync';
import {
  fetchUserPreferences,
  PREFERENCES_CHANGED_EVENT,
  readUserPreferences,
  STORAGE_KEY,
  writeUserPreferences,
} from './user-preferences';

describeUserPreferences({
  fetchUserPreferences,
  readUserPreferences,
  writeUserPreferences,
  PREFERENCES_CHANGED_EVENT,
  STORAGE_KEY,
  PREFERENCES_SERVER_KEY,
  __resetPreferencesSync,
  key: 'homeBanner',
  cached: 'middleMousePan',
  newer: { homeBanner: false, futureFlag: 'yes' },
  sending: {
    prepare: () => vi.useFakeTimers(),
    now: () => vi.advanceTimersByTimeAsync(PREFERENCES_SAVE_DEBOUNCE_MS),
  },
  workbench: {
    setWorkbenchConfinement,
    confinement: { scope: 'site', siteId: 'doc-1', ownerId: 'user_1' },
  },
});
