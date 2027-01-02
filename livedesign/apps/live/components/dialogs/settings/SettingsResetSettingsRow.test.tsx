// @vitest-environment jsdom
import { describeResetSettingsRow } from '@liveworkspace/editor-suites/settings-reset-row-suite';
import { vi } from 'vitest';
import { SETTINGS_CATEGORIES } from './settings-catalogue';

// Settings > Account > Danger Zone: Reset All Settings (docs/specs/007-editor/user-preferences.md), over this editor's row.
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ authLoaded: true, isSignedIn: false, user: null, signOut: vi.fn() }),
}));
vi.mock('@liveworkspace/workbench/lib/auth-config', () => ({ e2eAuthEnabled: false }));
// The Sign In link reads its hrefs from the workbench's auth routes.
vi.mock('@liveworkspace/workbench/components/chrome/auth-routes', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuthHrefs: () => ({ signInHref: '/sign-in/' }),
}));

const { SettingsResetSettingsRow } = await import('./SettingsAccountRows');

// `tourSeen` is another app's key: a stored blob may hold keys this editor does not name.
const STORED = { telemetryEnabled: false, tourSeen: true, showMinimap: false, uiScale: 1.25 };

describeResetSettingsRow({
  SETTINGS_CATEGORIES,
  SettingsResetSettingsRow,
  stored: STORED,
});
