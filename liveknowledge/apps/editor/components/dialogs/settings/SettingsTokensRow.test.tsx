// @vitest-environment jsdom
import { describeTokensRow } from '@liveworkspace/editor-suites/settings-tokens-row-suite';
import { vi } from 'vitest';

// The API Tokens category (docs/specs/015-api/public-api-and-tokens.md), over this editor's row.
const suite = vi.hoisted(
  () => () => import('@liveworkspace/editor-suites/settings-tokens-row-suite'),
);
vi.mock('@/hooks/persistence/useAccountBootstrap', async () =>
  (await suite()).accountBootstrapMock(),
);
vi.mock('@liveworkspace/workbench/lib/auth-config', () => ({
  manageTokensUrl: 'https://liveworkspace.app/account/tokens',
}));
// The Sign In link reads its hrefs from the workbench's auth routes.
vi.mock('@liveworkspace/workbench/components/chrome/auth-routes', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuthHrefs: () => ({ signInHref: '/sign-in/?redirect_url=%2Fexplorer' }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock());

import { SETTINGS_CATEGORIES } from './settings-catalogue';
import { SettingsTokensRow } from './SettingsTokensRow';

describeTokensRow({
  SETTINGS_CATEGORIES,
  SettingsTokensRow,
  paired: { scope: 'document', reach: 'One document at a time', stops: 'diagrams' },
});
