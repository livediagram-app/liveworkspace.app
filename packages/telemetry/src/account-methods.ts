// New liveworkspace accounts and sign-ins to one, by the method used (liveworkspace/docs/specs/008-telemetry/telemetry.md
// "How people sign in"). The accounts Worker sends them, in the name of the app the sign-in was for or in
// liveworkspace.app's, so they are one list here and not part of any app's vocabulary. Only a Worker may send them.
import { SIGN_IN_METHOD_TOKENS } from '@liveworkspace/auth-client/sign-in-methods';
import type { TelemetryWireEvent } from './wire';

export const ACCOUNT_METHOD_EVENTS = {
  // An account was made.
  'Session·AccountCreated': SIGN_IN_METHOD_TOKENS,
  // Someone signed in to an account they already had.
  'Session·AccountSignedIn': SIGN_IN_METHOD_TOKENS,
} as const satisfies Record<string, readonly string[]>;

type AccountMethodPair = keyof typeof ACCOUNT_METHOD_EVENTS;

/** Whether a category and action are one of the two events', whatever the type. */
export function isAccountMethodPair(category: string, action: string): boolean {
  return Object.hasOwn(ACCOUNT_METHOD_EVENTS, `${category}·${action}`);
}

/** Whether a value is one of the two events, with a method of the list. Anything else about it is ignored. */
export function isAccountMethodEvent(value: unknown): value is TelemetryWireEvent {
  if (typeof value !== 'object' || value === null) return false;
  const { category, action, type } = value as Record<string, unknown>;
  if (typeof category !== 'string' || typeof action !== 'string') return false;
  if (!isAccountMethodPair(category, action)) return false;
  const types: readonly unknown[] =
    ACCOUNT_METHOD_EVENTS[`${category}·${action}` as AccountMethodPair];
  return types.includes(type);
}
