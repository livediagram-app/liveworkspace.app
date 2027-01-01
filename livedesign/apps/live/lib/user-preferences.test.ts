import { describeUserPreferences } from '@liveworkspace/editor-suites/user-preferences-suite';
import { vi, describe, expect, it } from 'vitest';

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
  autoRebindArrowsEnabled,
} from './user-preferences';

describeUserPreferences({
  fetchUserPreferences,
  readUserPreferences,
  writeUserPreferences,
  PREFERENCES_CHANGED_EVENT,
  STORAGE_KEY,
  PREFERENCES_SERVER_KEY,
  __resetPreferencesSync,
  key: 'autoRebindArrows',
  cached: 'showMinimap',
  newer: { autoRebindArrows: false, futureFlag: 'yes' },
  sending: {
    prepare: () => vi.useFakeTimers(),
    now: () => vi.advanceTimersByTimeAsync(PREFERENCES_SAVE_DEBOUNCE_MS),
  },
  workbench: {
    setWorkbenchConfinement,
    confinement: { scope: 'design', designId: 'doc-1', ownerId: 'user_1' },
  },
});

// "Auto-Attach Arrows" is on by default (docs/specs/007-editor/user-preferences.md): a fresh profile
// (missing key) must read as ON, and only an explicit false turns the
// on-move rebind off. This helper is the single home for that default; the
// palette settings popover and useEditorPreferences both consume it,
// so pinning it here pins the shipped behaviour everywhere.
describe('autoRebindArrowsEnabled', () => {
  it('defaults to on for a fresh profile (missing key)', () => {
    expect(autoRebindArrowsEnabled({})).toBe(true);
  });
  it('is off only when explicitly disabled', () => {
    expect(autoRebindArrowsEnabled({ autoRebindArrows: true })).toBe(true);
    expect(autoRebindArrowsEnabled({ autoRebindArrows: false })).toBe(false);
  });
});
