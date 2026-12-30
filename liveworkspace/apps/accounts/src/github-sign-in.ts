// Continue with GitHub (liveworkspace/docs/specs/003-accounts/sign-in.md "Continue with GitHub"): who a GitHub sign-in
// is, read from GitHub's API with the access token its token endpoint has just handed over.
//
// Only an address GitHub says is verified is ever trusted, and only the account's primary one: Better Auth's own
// GitHub reader takes the profile's public address, or else the primary, whether verified or not, and an unverified
// address would make an account a later code sign-in of its real owner walks into. So with no verified primary address
// (a private one is listed too, with the user:email scope) the sign-in carries no address at all: Better Auth then
// refuses it as `email_not_found` (signing in) or `unable_to_link_account` (connecting), and nothing is made or linked.
//
// This is the accounts Worker's own GitHub OAuth app (GITHUB_CLIENT_ID), a sign-in method only. liveplanner's GitHub
// connection for pull requests is a GitHub App of liveplanner's own Worker, and never signs anyone in.
import type { OAuth2Tokens } from 'better-auth/oauth2';
import type { GithubProfile } from 'better-auth/social-providers';

const API = 'https://api.github.com';
// GitHub refuses a request with no User-Agent.
const HEADERS = { accept: 'application/vnd.github+json', 'user-agent': 'liveworkspace-accounts' };
// The one scope asked for: the account's addresses, private ones included, with whether GitHub verified each. Its
// public profile (id, login, name) needs none.
export const GITHUB_SCOPES = ['user:email'];

type GithubEmail = { email?: unknown; primary?: unknown; verified?: unknown };

/** The account's primary address when GitHub has verified it, lower-cased; null for anything else. */
export function verifiedPrimaryEmail(emails: unknown): string | null {
  if (!Array.isArray(emails)) return null;
  const primary = (emails as GithubEmail[]).find((e) => e?.primary === true);
  if (!primary || primary.verified !== true || typeof primary.email !== 'string') return null;
  const email = primary.email.trim().toLowerCase();
  return email.includes('@') ? email : null;
}

/** GitHub's one display name as first and last: the last word is the last name. No name, the login alone. */
export function githubNames(
  name: unknown,
  login: unknown,
): { givenName: string; familyName: string; name: string } {
  const whole = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  const handle = typeof login === 'string' ? login.trim() : '';
  if (!whole) return { givenName: handle, familyName: '', name: handle };
  const space = whole.lastIndexOf(' ');
  return space > 0
    ? { givenName: whole.slice(0, space), familyName: whole.slice(space + 1), name: whole }
    : { givenName: whole, familyName: '', name: whole };
}

// The token must never follow a redirect to another address. `manual` hands the redirect back unfollowed, and as it is
// never `ok` it is a failure here. Not `redirect: 'error'`: Workers refuse that value and throw before sending anything
// (test/workerd-github/github.workerd.test.ts runs this in their runtime; Node, where the other tests run, takes it).
async function read(path: string, accessToken: string): Promise<unknown> {
  const response = await fetch(`${API}${path}`, {
    headers: { ...HEADERS, authorization: `Bearer ${accessToken}` },
    redirect: 'manual',
  });
  if (!response.ok) throw new Error(`GitHub ${path} answered ${response.status}`);
  return response.json();
}

/**
 * Who the token is, for Better Auth (the provider's `getUserInfo`). Null when GitHub can't say (Better Auth then
 * refuses the trip as `unable_to_get_user_info`). The picture is left behind: an account's picture is Google's or none
 * (accounts.md "Profile pictures"), so a GitHub sign-in never touches a Google picture or its switch.
 */
export async function githubUserInfo(tokens: OAuth2Tokens) {
  const accessToken = tokens.accessToken;
  if (!accessToken) return null;
  // Both at once: the trip back from GitHub waits on them.
  const [profile, emails] = await Promise.all([
    read('/user', accessToken).catch((error: unknown) => {
      console.warn('[github] profile read failed', error instanceof Error ? error.message : error);
      return null;
    }) as Promise<GithubProfile | null>,
    read('/user/emails', accessToken).catch((error: unknown) => {
      console.warn('[github] email read failed', error instanceof Error ? error.message : error);
      return null;
    }),
  ]);
  if (!profile || (typeof profile.id !== 'number' && typeof profile.id !== 'string')) return null;
  const email = verifiedPrimaryEmail(emails);
  const names = githubNames(profile.name, profile.login);
  return {
    // GitHub's own id stays in `data`: Better Auth keys the link on it (the provider's `accountSubject`).
    user: {
      name: names.name,
      givenName: names.givenName,
      familyName: names.familyName,
      // Empty, Better Auth refuses the trip: nothing unverified is ever kept or matched.
      email: email ?? '',
      emailVerified: email !== null,
      image: undefined,
    },
    data: profile,
  };
}
