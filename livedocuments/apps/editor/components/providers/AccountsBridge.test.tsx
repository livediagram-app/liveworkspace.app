// @vitest-environment jsdom
import { describeAccountsBridge } from '@liveworkspace/editor-suites/accounts-bridge-suite';
import { vi } from 'vitest';

// The signed-in session (docs/specs/014-identity/auth-and-guest-access.md "Signing in"), over this editor's bridge.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/accounts-bridge-suite'));
vi.mock('@liveworkspace/auth-client/silent', async () => (await suite()).silentSignInMock());
vi.mock('@/lib/recent-diagrams-snapshot', async () =>
  (await suite()).recentItemsMock('forgetRecentDiagrams'),
);
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());

const { AccountsBridge, namesOf, resetAccountsSessionForTests } = await import('./AccountsBridge');

describeAccountsBridge({
  AccountsBridge,
  namesOf,
  resetAccountsSessionForTests,
  hintCookie: 'ldoc_signed_in',
  alsoForgets: [],
  blankNames: {},
});
