import { describeUserPreferences } from '@liveworkspace/editor-suites/user-preferences-suite';
import { vi, describe, expect, it } from 'vitest';

// docs/specs/007-editor/user-preferences.md, over this editor's own store.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/user-preferences-suite'));
vi.mock('./api-client', async () => (await suite()).apiClientMock());

import { setWorkbenchConfinement } from './api/workbench-confinement';
import {
  __resetPreferencesSync,
  PREFERENCES_SERVER_KEY,
  flushPreferences,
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
  cached: 'middleMousePan',
  newer: { autoRebindArrows: false, futureFlag: 'yes' },
  sending: { now: flushPreferences },
  workbench: {
    setWorkbenchConfinement,
    confinement: { scope: 'project', projectId: 'doc-1', ownerId: 'user_1' },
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

// The Map was removed (Work Item 662): a blob saved while it existed still reads, its keys untouched and unread.
it('reads a blob that still holds the removed Map keys without error', () => {
  const stored = JSON.stringify({
    showMinimap: false,
    mapSize: 'tall',
    mapDimOutside: false,
    uiScale: 1.25,
  });
  vi.stubGlobal('window', {
    localStorage: { getItem: (key: string) => (key === STORAGE_KEY ? stored : null) },
  });
  const prefs = readUserPreferences();
  expect(prefs.uiScale).toBe(1.25);
  expect(Object.keys(prefs)).toContain('showMinimap');
  vi.unstubAllGlobals();
});
