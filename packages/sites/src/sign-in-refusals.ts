// What every screen says when a trip to Google comes back refused (liveworkspace/docs/specs/003-accounts/sign-in.md
// "When signing in fails on a page", accounts.md "Sign-in Methods", onboarding.md "Connect"; Work Tracker 1776): the
// welcome's Connect step, Settings' Sign-in Methods, the sign-in page and the accounts Worker's own error page all
// word Better Auth's OAuth error codes (`?error=<code>`) the same way. Signing in with Google needs the Google account
// with the same email address as the liveworkspace account; Google Drive, its own consent, can use any.

/** The line every screen that offers Google sign-in or linking shows. */
export const GOOGLE_SAME_EMAIL =
  'Signing in with Google needs the Google account with the same email address as your liveworkspace account. Google Drive can use any Google account.';

/** Where the refusal is said: linking Google to a signed-in account, or signing in with it. */
export type GoogleFlow = 'link' | 'sign-in';

export type GoogleRefusal = {
  /** A short title, for the accounts Worker's own page. */
  title: string;
  /** The line itself, for an inline message or the page's body. */
  body: string;
};

const DIFFERENT_EMAIL: GoogleRefusal = {
  title: 'That Google Account Uses Another Email',
  body: 'That Google account uses a different email address. To sign in with Google, choose the Google account with the same email as your liveworkspace account. Google Drive can use any Google account.',
};

const ON_ANOTHER_ACCOUNT: GoogleRefusal = {
  title: 'That Google Account Is Already in Use',
  body: 'That Google account already signs in to another liveworkspace account. Choose another Google account, or sign in to that account instead.',
};

const NOT_VERIFIED: GoogleRefusal = {
  title: 'Google Hasn’t Verified That Email',
  body: 'Google hasn’t verified that Google account’s email address, so it can’t sign in here. Use your email code, or choose another Google account.',
};

const NO_EMAIL: GoogleRefusal = {
  title: 'Google Didn’t Share an Email',
  body: 'Google didn’t share an email address for that account, so it can’t sign in here. Choose another Google account, or use your email code.',
};

const CANCELLED: GoogleRefusal = {
  title: 'Google Was Cancelled',
  body: 'Nothing changed: Google was cancelled before it finished. Try again whenever you’re ready.',
};

const STALE: GoogleRefusal = {
  title: 'This Trip to Google Went Stale',
  body: 'It took too long, or started in another tab. Start again from here. Nothing you made was lost.',
};

const COULD_NOT_LINK: GoogleRefusal = {
  title: 'Google Couldn’t Be Connected',
  body: 'Google couldn’t be connected just now. Try again in a moment.',
};

const OUR_SIDE: GoogleRefusal = {
  title: 'Signing In Hit a Problem',
  body: 'Something went wrong on our side. Nothing you made was lost. Try again in a moment.',
};

// Better Auth's codes (`OAUTH_CALLBACK_ERROR_CODES`, its state errors, its sign-in's spaced errors joined with `_`),
// Google's own (`access_denied`) and the accounts Worker's link hop's (`link-google.ts`).
const KNOWN: Record<string, GoogleRefusal> = {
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
  unable_to_link_account: COULD_NOT_LINK,
  link_failed: COULD_NOT_LINK,
  unable_to_get_user_info: COULD_NOT_LINK,
  internal_server_error: OUR_SIDE,
  unable_to_create_user: OUR_SIDE,
  unable_to_create_session: OUR_SIDE,
  google_off: {
    title: 'Google Sign-In Isn’t Offered Here',
    body: 'Google sign-in isn’t offered here just now.',
  },
  already_connected: {
    title: 'Google Is Already Connected',
    body: 'Google is already connected to this account.',
  },
  session_ended: {
    title: 'Your Session Ended',
    body: 'Your session ended before Google answered. Sign in again, then connect Google.',
  },
};

/** Whether the code is one this module words for what it is. */
export function isKnownGoogleRefusal(code: string | null | undefined): boolean {
  return typeof code === 'string' && Object.hasOwn(KNOWN, code);
}

/** The words for a refusal Google's way back named; an unknown or missing code gets the flow's general line. */
export function googleRefusal(code: string | null | undefined, flow: GoogleFlow): GoogleRefusal {
  if (isKnownGoogleRefusal(code)) return KNOWN[code as string]!;
  return flow === 'link'
    ? COULD_NOT_LINK
    : {
        title: 'Signing In With Google Didn’t Finish',
        body: 'Signing in with Google didn’t finish. Try again, or use your email.',
      };
}
