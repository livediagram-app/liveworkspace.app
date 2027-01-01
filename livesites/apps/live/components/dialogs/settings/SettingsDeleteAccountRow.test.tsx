// @vitest-environment jsdom
import { describeDeleteAccountRow } from '@liveworkspace/editor-suites/settings-delete-account-suite';
import { vi } from 'vitest';
import { SETTINGS_CATEGORIES } from './settings-catalogue';

// Settings > Account > Danger Zone: Delete Account, over this editor's row.
const suite = vi.hoisted(
  () => () => import('@liveworkspace/editor-suites/settings-delete-account-suite'),
);
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', async () =>
  (await suite()).deferredAuthMock(),
);
// The Sign In link reads its hrefs from the workbench's auth routes.
vi.mock('@liveworkspace/workbench/components/chrome/auth-routes', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuthHrefs: () => ({ signInHref: '/sign-in/?redirect_url=%2Fexplorer' }),
}));
vi.mock('@liveworkspace/workbench/lib/auth-config', () => ({ e2eAuthEnabled: false }));
vi.mock('@/components/dialogs/DeleteAccountDialog', async () =>
  (await suite()).deleteAccountDialogMock(),
);

const rows = await import('./SettingsAccountRows');

describeDeleteAccountRow({ SETTINGS_CATEGORIES, ...rows });
