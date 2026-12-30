// What every screen says when a trip to Google or GitHub comes back refused (liveworkspace/docs/specs/003-accounts/
// sign-in.md "When signing in fails on a page", accounts.md "Sign-in Methods", onboarding.md "Connect"; Work Tracker
// 1776 and 2046): the welcome's Connect step, Settings' Sign-in Methods, the sign-in page and the accounts Worker's own
// error page all word Better Auth's OAuth error codes (`?error=<code>`) the same way. Signing in with Google or GitHub
// needs the account with the same email address as the liveworkspace account (on GitHub, its verified primary
// address); Google Drive, its own consent, can use any Google account.

/** The providers a person can sign in with besides an emailed code. */
export type SignInProvider = 'google' | 'github';

export const SIGN_IN_PROVIDERS: readonly SignInProvider[] = ['google', 'github'];

export const isSignInProvider = (value: unknown): value is SignInProvider =>
  SIGN_IN_PROVIDERS.includes(value as SignInProvider);

/** Each provider's name, as its button and its row say it. */
export const PROVIDER_NAMES: Record<SignInProvider, string> = {
  google: 'Google',
  github: 'GitHub',
};

/** The line every screen that offers Google sign-in or linking shows. */
export const GOOGLE_SAME_EMAIL =
  'Signing in with Google needs the Google account with the same email address as your liveworkspace account. Google Drive can use any Google account.';

/** The line every screen that offers GitHub sign-in or linking shows. */
export const GITHUB_SAME_EMAIL =
  'Signing in with GitHub needs the GitHub account whose verified primary email is the same address as your liveworkspace account.';

/** The sign-in page's one line under its buttons: the rule for each provider it offers, or null for none. */
export function sameEmailLine({
  google,
  github,
}: {
  google: boolean;
  github: boolean;
}): string | null {
  if (google && github) {
    return 'Signing in with Google or GitHub needs the account with the same email address as your liveworkspace account (on GitHub, its verified primary email). Google Drive can use any Google account.';
  }
  return google ? GOOGLE_SAME_EMAIL : github ? GITHUB_SAME_EMAIL : null;
}

/** Where the refusal is said: linking a provider to a signed-in account, or signing in with it. */
export type RefusalFlow = 'link' | 'sign-in';

export type SignInRefusal = {
  /** A short title, for the accounts Worker's own page. */
  title: string;
  /** The line itself, for an inline message or the page's body. */
  body: string;
};

type Words = (provider: SignInProvider) => SignInRefusal;

const DIFFERENT_EMAIL: Words = (p) =>
  p === 'google'
    ? {
        title: 'That Google Account Uses Another Email',
        body: 'That Google account uses a different email address. To sign in with Google, choose the Google account with the same email as your liveworkspace account. Google Drive can use any Google account.',
      }
    : {
        title: 'That GitHub Account Uses Another Email',
        body: 'That GitHub account’s primary email is a different address. To sign in with GitHub, use the GitHub account whose verified primary email is the same as your liveworkspace account’s.',
      };

const ON_ANOTHER_ACCOUNT: Words = (p) => ({
  title: `That ${PROVIDER_NAMES[p]} Account Is Already in Use`,
  body: `That ${PROVIDER_NAMES[p]} account already signs in to another liveworkspace account. Choose another ${PROVIDER_NAMES[p]} account, or sign in to that account instead.`,
});

const NOT_VERIFIED: Words = (p) =>
  p === 'google'
    ? {
        title: 'Google Hasn’t Verified That Email',
        body: 'Google hasn’t verified that Google account’s email address, so it can’t sign in here. Use your email code, or choose another Google account.',
      }
    : {
        title: 'GitHub Hasn’t Verified That Email',
        body: 'GitHub hasn’t verified that account’s primary email, so it can’t sign in here. Verify it in your GitHub email settings and try again, or use your email code.',
      };

const NO_EMAIL: Words = (p) =>
  p === 'google'
    ? {
        title: 'Google Didn’t Share an Email',
        body: 'Google didn’t share an email address for that account, so it can’t sign in here. Choose another Google account, or use your email code.',
      }
    : {
        title: 'GitHub Has No Verified Email',
        body: 'That GitHub account has no verified primary email, so it can’t sign in here. Verify your primary email in your GitHub email settings and try again, or use your email code.',
      };

const CANCELLED: Words = (p) => ({
  title: `${PROVIDER_NAMES[p]} Was Cancelled`,
  body: `Nothing changed: ${PROVIDER_NAMES[p]} was cancelled before it finished. Try again whenever you’re ready.`,
});

const STALE: Words = (p) => ({
  title: `This Trip to ${PROVIDER_NAMES[p]} Went Stale`,
  body: 'It took too long, or started in another tab. Start again from here. Nothing you made was lost.',
});

const COULD_NOT_LINK: Words = (p) => ({
  title: `${PROVIDER_NAMES[p]} Couldn’t Be Connected`,
  body: `${PROVIDER_NAMES[p]} couldn’t be connected just now. Try again in a moment.`,
});

// Connecting GitHub is refused this way when GitHub has no verified primary address to compare (the accounts
// Worker's github-sign-in.ts gives Better Auth none), so its words say what to check.
const GITHUB_COULD_NOT_LINK: SignInRefusal = {
  title: 'GitHub Couldn’t Be Connected',
  body: 'GitHub couldn’t be connected. It needs your GitHub account’s primary email to be verified and the same as this account’s. Check your GitHub email settings, then try again.',
};

const OUR_SIDE: Words = () => ({
  title: 'Signing In Hit a Problem',
  body: 'Something went wrong on our side. Nothing you made was lost. Try again in a moment.',
});

const OFF: Words = (p) => ({
  title: `${PROVIDER_NAMES[p]} Sign-In Isn’t Offered Here`,
  body: `${PROVIDER_NAMES[p]} sign-in isn’t offered here just now.`,
});

// Better Auth's codes (`OAUTH_CALLBACK_ERROR_CODES`, its state errors, its sign-in's spaced errors joined with `_`),
// the providers' own (`access_denied`) and the accounts Worker's link hop's (`link-social.ts`).
const KNOWN: Record<string, Words> = {
  email_does_not_match: DIFFERENT_EMAIL,
  account_already_linked_to_different_user: ON_ANOTHER_ACCOUNT,
  email_not_verified: NOT_VERIFIED,
  account_not_linked: NOT_VERIFIED,
  email_not_found: NO_EMAIL,
  access_denied: CANCELLED,
  state_mismatch: STALE,
  state_not_found: STALE,
  state_invalid: STALE,
  please_restart_the_process: STALE,
  invalid_code: STALE,
  no_code: STALE,
  unable_to_link_account: (p) => (p === 'github' ? GITHUB_COULD_NOT_LINK : COULD_NOT_LINK(p)),
  link_failed: COULD_NOT_LINK,
  unable_to_get_user_info: COULD_NOT_LINK,
  internal_server_error: OUR_SIDE,
  unable_to_create_user: OUR_SIDE,
  unable_to_create_session: OUR_SIDE,
  google_off: () => OFF('google'),
  github_off: () => OFF('github'),
  already_connected: (p) => ({
    title: `${PROVIDER_NAMES[p]} Is Already Connected`,
    body: `${PROVIDER_NAMES[p]} is already connected to this account.`,
  }),
  session_ended: (p) => ({
    title: 'Your Session Ended',
    body: `Your session ended before ${PROVIDER_NAMES[p]} answered. Sign in again, then connect ${PROVIDER_NAMES[p]}.`,
  }),
};

/** Whether the code is one this module words for what it is. */
export function isKnownRefusal(code: string | null | undefined): boolean {
  return typeof code === 'string' && Object.hasOwn(KNOWN, code);
}

/** The words for a refusal the provider's way back named; an unknown or missing code gets the flow's general line.
 *  Without a provider named (the accounts Worker's own error page, which can't tell), Google's. */
export function signInRefusal(
  code: string | null | undefined,
  flow: RefusalFlow,
  provider: SignInProvider = 'google',
): SignInRefusal {
  if (isKnownRefusal(code)) return KNOWN[code as string]!(provider);
  return flow === 'link'
    ? COULD_NOT_LINK(provider)
    : {
        title: `Signing In With ${PROVIDER_NAMES[provider]} Didn’t Finish`,
        body: `Signing in with ${PROVIDER_NAMES[provider]} didn’t finish. Try again, or use your email.`,
      };
}
