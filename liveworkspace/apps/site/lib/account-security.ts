'use client';

import type { AccountSecurity, AccountSession } from '@liveworkspace/settings-ui';
import { call } from './accounts';

// How the Explorer's `?settings=` names Account > Profile (lib/explorer/host.ts settingsOpening).
const PROFILE_SETTINGS = 'profile';

// Settings › Profile › Sign-in and Security on liveworkspace.app (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"):
// Better Auth's own session endpoints on this origin, with the session cookie. Each is asked only when its rows are
// first shown.

const text = (value: unknown) => (typeof value === 'string' ? value : '');

async function sessions(): Promise<AccountSession[] | null> {
  const [listed, mine] = await Promise.all([call('/list-sessions'), call('/get-session')]);
  if (!listed.ok || !Array.isArray(listed.data)) return null;
  const session = mine.data.session as Record<string, unknown> | undefined;
  const currentId = text(session?.id);
  return (listed.data as Record<string, unknown>[]).map((s) => ({
    id: text(s.id),
    token: text(s.token),
    current: text(s.id) === currentId,
    userAgent: typeof s.userAgent === 'string' ? s.userAgent : null,
    createdAt: text(s.createdAt),
    updatedAt: text(s.updatedAt) || text(s.createdAt),
  }));
}

const pathOf = (url: URL) => `${url.pathname}${url.search}${url.hash}`;

/** `href` as a path on this origin, with any refusal an earlier trip to Google brought back taken off. */
export function withoutRefusal(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('error');
  return pathOf(url);
}

/** Where Settings' Connect comes back to, refused or not: this page with Settings open on the Profile
 *  (`?settings=profile`) when it is the Explorer, which opens Settings from its address, else the Explorer so. */
export function settingsLinkReturn(href: string): string {
  const url = new URL(href);
  const page = url.pathname.startsWith('/explorer') ? url : new URL('/explorer', url.origin);
  // As the bearer door's signInReturnUrl (@liveworkspace/settings-ui), without its package in the welcome's bundle.
  page.searchParams.delete('section');
  page.searchParams.delete('error');
  page.searchParams.set('settings', PROFILE_SETTINGS);
  return pathOf(page);
}

/**
 * Starts linking Google through Better Auth's `/link-social` on this origin, the browser leaving for Google. Google
 * comes back to `back` (a path here) either way: linked, or refused with `?error=<code>` (`email_does_not_match` for
 * a Google account of another address), never Better Auth's error page (accounts.md "Sign-in Methods").
 */
export async function linkGoogle(back: string): Promise<boolean> {
  const result = await call('/link-social', {
    provider: 'google',
    callbackURL: back,
    errorCallbackURL: back,
  });
  const url = typeof result.data.url === 'string' ? result.data.url : null;
  if (!result.ok || !url) return false;
  window.location.assign(url);
  return true;
}

/** The welcome's Connect step: back to the step itself, as it was (onboarding.md "Connect"). */
export const connectGoogleToWelcome = () => linkGoogle(withoutRefusal(window.location.href));

export const accountSecurity: AccountSecurity = {
  sessions,
  revokeSession: async (token) => (await call('/revoke-session', { token })).ok,
  revokeOtherSessions: async () => (await call('/revoke-other-sessions', {})).ok,
  signInMethods: async () => {
    const [accounts, options] = await Promise.all([
      call('/list-accounts'),
      call('/sign-in-options'),
    ]);
    if (!accounts.ok || !Array.isArray(accounts.data)) return null;
    const linked = (accounts.data as Record<string, unknown>[]).some(
      (a) => a.providerId === 'google' || a.provider === 'google',
    );
    return { google: linked ? 'connected' : options.data.google === true ? 'available' : 'off' };
  },
  connectGoogle: () => linkGoogle(settingsLinkReturn(window.location.href)),
};
