import type { SettingsRequest } from '../request';
import type { SignInProvider } from '@liveworkspace/sites/sign-in-refusals';
import { SIGN_IN_METHOD_PARAM, type AccountSecurity, type SignInMethodState } from './SecurityRows';
import { sessionDoor } from './session-door';

// Settings › Profile › Sign-in Methods and Where You're Signed In over the accounts API's bearer door
// (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"): what an editor and an app's Explorer reach through
// the app's router (`/api/workspace/account`) with the person's token. liveworkspace.app has its own AccountSecurity,
// over its session cookie, with the same sessions (session-door.ts).

const METHOD_STATES: readonly SignInMethodState[] = ['connected', 'available', 'off'];

const stateOf = (value: unknown): SignInMethodState | undefined =>
  METHOD_STATES.find((state) => state === value);

/** Where the provider sends the person back, in full (the door refuses a relative one): this page, with Settings open
 *  on `settingsParam` (Account > Profile), and `?method=github` for GitHub. A refused link comes back with
 *  `?error=<code>`, which that provider's row then says. */
export function signInReturnUrl(
  href: string,
  settingsParam: string,
  provider: SignInProvider = 'google',
): string {
  const url = new URL(href);
  url.searchParams.delete('section');
  url.searchParams.delete('error');
  url.searchParams.delete(SIGN_IN_METHOD_PARAM);
  url.searchParams.set('settings', settingsParam);
  if (provider !== 'google') url.searchParams.set(SIGN_IN_METHOD_PARAM, provider);
  return url.toString();
}

/** Sign-in and devices over `request` (the bearer door). `settingsParam`: what `?settings=` names to reopen this
 *  page's Settings on the Profile once Google has answered (`account:account` in an editor). */
export function bearerAccountSecurity(
  request: SettingsRequest,
  { settingsParam }: { settingsParam: string },
): AccountSecurity {
  const connect = async (provider: SignInProvider) => {
    const result = await request<{ url?: unknown }>(`/sign-in-methods/${provider}`, 'POST', {
      callbackURL: signInReturnUrl(window.location.href, settingsParam, provider),
    });
    const url = result.ok && typeof result.data.url === 'string' ? result.data.url : null;
    if (!url) return false;
    window.location.assign(url);
    return true;
  };
  return {
    ...sessionDoor(request),
    signInMethods: async () => {
      const result = await request<{ google?: unknown; github?: unknown }>('/sign-in-methods');
      if (!result.ok) return null;
      const google = stateOf(result.data.google);
      // A door from before GitHub names none: GitHub is off there.
      const github = result.data.github === undefined ? 'off' : stateOf(result.data.github);
      return google && github ? { google, github } : null;
    },
    connectGoogle: () => connect('google'),
    connectGitHub: () => connect('github'),
  };
}
