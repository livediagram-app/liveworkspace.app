'use client';

import type {
  AccountSecurity,
  AccountSession,
  SignInMethodState,
} from '@liveworkspace/settings-ui';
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

// How the way back names the provider that isn't Google (`?method=github`), so Sign-in Methods says its refusal under
// its row (@liveworkspace/settings-ui SIGN_IN_METHOD_PARAM).
const METHOD_PARAM = 'method';

type Provider = 'google' | 'github';

/** Where Settings' Connect comes back to, refused or not: this page with Settings open on the Profile
 *  (`?settings=profile`) when it is the Explorer, which opens Settings from its address, else the Explorer so. */
export function settingsLinkReturn(href: string, provider: Provider = 'google'): string {
  const url = new URL(href);
  const page = url.pathname.startsWith('/explorer') ? url : new URL('/explorer', url.origin);
  // As the bearer door's signInReturnUrl (@liveworkspace/settings-ui), without its package in the welcome's bundle.
  page.searchParams.delete('section');
  page.searchParams.delete('error');
  page.searchParams.delete(METHOD_PARAM);
  page.searchParams.set('settings', PROFILE_SETTINGS);
  if (provider !== 'google') page.searchParams.set(METHOD_PARAM, provider);
  return pathOf(page);
}

/**
 * Starts linking Google (or GitHub) through Better Auth's `/link-social` on this origin, the browser leaving for the
 * provider. It comes back to `back` (a path here) either way: linked, or refused with `?error=<code>`
 * (`email_does_not_match` for an account of another address), never Better Auth's error page (accounts.md "Sign-in
 * Methods").
 */
export async function linkSignInMethod(
  back: string,
  provider: Provider = 'google',
): Promise<boolean> {
  const result = await call('/link-social', {
    provider,
    callbackURL: back,
    errorCallbackURL: back,
  });
  const url = typeof result.data.url === 'string' ? result.data.url : null;
  if (!result.ok || !url) return false;
  window.location.assign(url);
  return true;
}

/** The welcome's Connect step: back to the step itself, as it was (onboarding.md "Connect"). */
export const connectGoogleToWelcome = () => linkSignInMethod(withoutRefusal(window.location.href));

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
    const list = accounts.data as Record<string, unknown>[];
    const linked = (provider: Provider) =>
      list.some((a) => a.providerId === provider || a.provider === provider);
    const state = (provider: Provider): SignInMethodState =>
      linked(provider) ? 'connected' : options.data[provider] === true ? 'available' : 'off';
    return { google: state('google'), github: state('github') };
  },
  connectGoogle: () => linkSignInMethod(settingsLinkReturn(window.location.href)),
  connectGitHub: () =>
    linkSignInMethod(settingsLinkReturn(window.location.href, 'github'), 'github'),
};
