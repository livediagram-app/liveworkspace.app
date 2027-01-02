import { describeUserPreferences } from '@liveworkspace/editor-suites/user-preferences-suite';
import { vi } from 'vitest';

// docs/specs/007-editor/user-preferences.md, over this editor's own store.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/user-preferences-suite'));
vi.mock('./api-client', async () => (await suite()).apiClientMock());

import { __resetPreferencesSync, PREFERENCES_SERVER_KEY } from './preferences-sync';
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
  key: 'alignmentGuides',
  cached: 'homeBanner',
  newer: { autoRebindArrows: false, quickAddOnHover: true, futureFlag: 'yes' },
  sending: 'at-once',
  workbench: null,
});
