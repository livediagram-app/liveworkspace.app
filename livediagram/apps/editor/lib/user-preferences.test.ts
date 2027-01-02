import { describeUserPreferences } from '@liveworkspace/editor-suites/user-preferences-suite';
import { vi, describe, expect, it } from 'vitest';

// docs/specs/007-editor/user-preferences.md, over this editor's own store.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/user-preferences-suite'));
vi.mock('./api-client', async () => (await suite()).apiClientMock());

import { apiGetPreferences } from './api-client';
import { setWorkbenchConfinement } from './api/workbench-confinement';
import { __resetPreferencesSync, PREFERENCES_SERVER_KEY } from './preferences-sync';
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
  sending: 'at-once',
  workbench: {
    setWorkbenchConfinement,
    confinement: { scope: 'document', documentId: 'doc-1', ownerId: 'user_1' },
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

// Automatically Open Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Opening on the Explorer"): every
// write and every server read mirrors the setting into this address's cookie, which the router reads on the homepage.
describe('the Open Explorer cookie', () => {
  // A window whose storage holds the writes, and no more: each case reads the cookie alone.
  function mockBrowser(): void {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
      dispatchEvent: () => true,
    });
  }

  function mockCookies(initial = ''): string[] {
    const writes: string[] = [];
    vi.stubGlobal('document', {
      location: { protocol: 'https:' },
      get cookie() {
        return writes.length > 0 ? writes[writes.length - 1]!.split(';')[0]! : initial;
      },
      set cookie(value: string) {
        writes.push(value);
      },
    });
    return writes;
  }

  it('sets it when the setting is written on, and clears it when written off', () => {
    mockBrowser();
    const writes = mockCookies();
    writeUserPreferences({ autoOpenExplorer: true }, 'owner-1');
    expect(writes.at(-1)).toMatch(
      /^lw_open_explorer=1; Max-Age=\d+; Path=\/; SameSite=Lax; Secure$/,
    );
    writeUserPreferences({ autoOpenExplorer: false }, 'owner-1');
    expect(writes.at(-1)).toMatch(/^lw_open_explorer=; Max-Age=0;/);
  });

  it('follows the server on load, a change made in another app or device', async () => {
    mockBrowser();
    const writes = mockCookies();
    vi.mocked(apiGetPreferences).mockResolvedValueOnce({ autoOpenExplorer: true });
    await fetchUserPreferences('owner-1');
    expect(writes.at(-1)).toMatch(/^lw_open_explorer=1;/);
  });

  it('leaves it alone for the editor in a workbench', () => {
    mockBrowser();
    const writes = mockCookies();
    setWorkbenchConfinement({ scope: 'document', documentId: 'doc-1', ownerId: 'user_1' });
    try {
      writeUserPreferences({ autoOpenExplorer: true }, 'user_1');
    } finally {
      setWorkbenchConfinement(null);
    }
    expect(writes).toEqual([]);
  });
});
