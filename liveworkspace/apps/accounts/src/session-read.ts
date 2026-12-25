// Reading who a request's session cookie names, where "nobody" and "couldn't be read" lead to different answers
// (liveworkspace/docs/specs/003-accounts/accounts.md "liveworkspace.app's own token", "Signing out").
import type { Auth } from './auth.ts';

/** The request's session, or null when there is none: no cookie, an expired one, or one that ended while it was being
 *  read (Better Auth's 401). Anything else it throws, a database that failed above all, is thrown on: it says nothing
 *  about whether anyone is signed in. */
export async function readSession(request: Request, auth: Auth) {
  try {
    return await auth.api.getSession({ headers: request.headers });
  } catch (error) {
    if ((error as { statusCode?: unknown } | null)?.statusCode === 401) return null;
    throw error;
  }
}
