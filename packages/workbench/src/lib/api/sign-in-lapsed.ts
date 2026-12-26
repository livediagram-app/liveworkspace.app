// Which failed requests mean the caller could not be told, not that the change was judged and refused
// (liveworkspace/docs/specs/003-accounts/accounts.md "A session that ended under an open page"): no session token to
// send, a 401, or the api's `400 auth_required`, which answers a Bearer it could not verify (lapsed by the server's
// clock, or the accounts site's keys out of reach). The change behind one is kept and sent again. A page that never had
// a Bearer to send (an Embed's visitor) is refused outright: no wait brings it one. A link's password asked for again
// (also a 401) is no sign-in at all.
import { ApiError } from './api-error';
import { isPasswordRefusal, sentCaller, SessionTokenUnavailableError } from './core';

export function isSignInLapsedError(err: unknown): boolean {
  if (err instanceof SessionTokenUnavailableError) return true;
  if (!(err instanceof ApiError)) return false;
  if (isPasswordRefusal(err.code)) return false;
  return err.status === 401 || (err.code === 'auth_required' && sentCaller());
}
