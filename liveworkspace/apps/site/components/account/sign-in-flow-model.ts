// Sign-in's plain helpers (SignInFlow.tsx): the Google or GitHub return-trip mark in this tab's storage, the
// day's-codes refusal message, and a form field's trimmed value.
import type { SignInProvider } from '@liveworkspace/sites/sign-in-refusals';

export type Step = 'email' | 'code' | 'name';
export interface Names {
  givenName: string;
  familyName: string;
}

// Google and GitHub: the page leaves for the provider and comes back to itself, or straight to the app when the
// OAuth provider can finish the sign-in on the way. A mark in this tab's storage says which visit is the return trip,
// and from which provider (`google`, `github`; `1`, from before GitHub, is Google). Its key is the one it always had,
// so a trip in flight across a deploy still finishes.
export const SOCIAL_MARK = 'liveworkspace:google';

/** The provider a return-trip mark names, or null for no mark. */
export function markedProvider(mark: string | null): SignInProvider | null {
  if (mark === null) return null;
  return mark === 'github' ? 'github' : 'google';
}

/** The providers the page offers, named as a line says them: "Google", "GitHub", "Google or GitHub", or null. */
export function socialNames({
  google,
  github,
}: {
  google: boolean;
  github: boolean;
}): string | null {
  if (google && github) return 'Google or GitHub';
  return google ? 'Google' : github ? 'GitHub' : null;
}

export function storage<T>(action: (s: Storage) => T): T | null {
  try {
    return action(sessionStorage);
  } catch {
    return null;
  }
}

// The accounts Worker's refusal once an address has had its day's codes (liveworkspace/docs/specs/003-accounts/sign-in.md
// "A day's codes per address"). Google and GitHub still work, and so does a code already sent.
const TOO_MANY_CODES = 'TOO_MANY_CODES';

/** What the page says for that refusal, or null for any other answer. `social`: the providers offered (socialNames). */
export function codeDayMessage(code: unknown, social: string | null): string | null {
  if (code !== TOO_MANY_CODES) return null;
  const then = social ? `Continue with ${social}, or try again tomorrow.` : 'Try again tomorrow.';
  return `Too many codes sent to this address today. ${then}`;
}

// A text field's trimmed value.
export function field(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value.trim() : '';
}
