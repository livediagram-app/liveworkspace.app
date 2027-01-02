// @vitest-environment jsdom
import { describeAccountsBridge } from '@liveworkspace/editor-suites/accounts-bridge-suite';
import { vi, describe, expect, it } from 'vitest';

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
  hintCookie: 'lp_signed_in',
  alsoForgets: [],
  blankNames: { givenName: null, familyName: null },
});

describe('namesOf', () => {
  const base = {
    id: 'u',
    email: 'grace.hopper@example.com',
    givenName: null,
    familyName: null,
  };
  it('uses the first and last name the accounts site asked for', () => {
    expect(
      namesOf({ ...base, givenName: 'Grace', familyName: 'Brewster Hopper', name: 'ignored' }),
    ).toEqual({
      firstName: 'Grace',
      lastName: 'Brewster Hopper',
      fullName: 'Grace Brewster Hopper',
    });
    expect(namesOf({ ...base, givenName: ' ', familyName: 'Hopper', name: null })).toEqual({
      firstName: 'Hopper',
      lastName: null,
      fullName: 'Hopper',
    });
  });

  it("splits the account's whole name at its first space when it has no first and last", () => {
    expect(namesOf({ ...base, name: 'Grace Brewster Hopper' })).toEqual({
      firstName: 'Grace',
      lastName: 'Brewster Hopper',
      fullName: 'Grace Brewster Hopper',
    });
    expect(namesOf({ ...base, name: ' Grace ' })).toEqual({
      firstName: 'Grace',
      lastName: null,
      fullName: 'Grace',
    });
  });
});
