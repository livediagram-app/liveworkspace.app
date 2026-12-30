// The ways to sign in, for counting them (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in").
// One list: the accounts Worker finds the method of a new session in it, each app's api sends its token, and the
// dashboard draws a row for it. Another way to sign in is one more entry here.
//
// `provider` is Better Auth's id for it (`email-otp` for the emailed code). `token` is all that is ever sent.
export const SIGN_IN_METHODS = [
  { provider: 'email-otp', token: 'Email', title: 'Email' },
  { provider: 'google', token: 'Google', title: 'Google' },
  { provider: 'github', token: 'GitHub', title: 'GitHub' },
] as const;

type Method = (typeof SIGN_IN_METHODS)[number]['token'];

// Not a method: someone already signed in to liveworkspace opened this app, so no method was used.
export const ALREADY_SIGNED_IN = 'AlreadySignedIn';
// Not a method either: a sign-in whose method couldn't be read.
export const METHOD_NOT_KNOWN = 'Unknown';

export type SignInMethodToken = Method | typeof ALREADY_SIGNED_IN | typeof METHOD_NOT_KNOWN;

/** Every token a sign-up or a sign-in is counted under, in the order the dashboard lists them. */
export const SIGN_IN_METHOD_TOKENS: readonly SignInMethodToken[] = [
  ...SIGN_IN_METHODS.map((m) => m.token),
  ALREADY_SIGNED_IN,
  METHOD_NOT_KNOWN,
];

export const SIGN_IN_METHOD_TITLES = {
  ...(Object.fromEntries(SIGN_IN_METHODS.map((m) => [m.token, m.title])) as Record<Method, string>),
  [ALREADY_SIGNED_IN]: 'Already Signed In',
  [METHOD_NOT_KNOWN]: 'Not Known',
} satisfies Record<SignInMethodToken, string>;

/** The token when it is one of the list's, else Not Known: nothing else is ever passed on. */
export function signInMethodToken(value: unknown): SignInMethodToken {
  return SIGN_IN_METHOD_TOKENS.find((token) => token === value) ?? METHOD_NOT_KNOWN;
}

/** The method Better Auth's provider id stands for, Not Known for one the list doesn't have. */
export function methodOfProvider(provider: unknown): SignInMethodToken {
  return SIGN_IN_METHODS.find((m) => m.provider === provider)?.token ?? METHOD_NOT_KNOWN;
}
