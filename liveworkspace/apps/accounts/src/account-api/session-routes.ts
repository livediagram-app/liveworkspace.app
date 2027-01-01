// Where You're Signed In, on both of the account API's doors (liveworkspace/docs/specs/003-accounts/accounts.md "Where
// You're Signed In"): an app's bearer (bearer-door.ts) and liveworkspace.app's session cookie (signed-in.ts). Both
// read and end only the caller's own sessions, by id, through own-sessions.ts.
import type { Auth } from '../auth.ts';
import { endOtherSessions, endOwnSession, listOwnSessions } from '../own-sessions.ts';
import { readSession } from '../session-read.ts';
import { error, json } from './http.ts';

type Door = 'bearer' | 'cookie';
type Route = 'list' | 'end' | 'end-others' | 'unknown';

function routeOf(method: string, [, id, sub]: string[]): Route {
  if (!id) return method === 'GET' ? 'list' : 'unknown';
  if (sub) return 'unknown';
  if (method === 'DELETE') return 'end';
  return id === 'revoke-others' && method === 'POST' ? 'end-others' : 'unknown';
}

// Logged by route, status and code: never an id, a token or a cookie. A database that failed is thrown on, and the
// request guard logs it (index.ts).
function refuse(door: Door, route: Route, status: number, code: string): Response {
  console.warn('[own-sessions] refused', { door, route, status, error: code });
  return error(status, code);
}

/** `/sessions` for `userId`, whose own session `current` is (null when the caller's token names none). */
export async function sessionRoutes(
  method: string,
  db: D1Database,
  door: Door,
  { userId, current }: { userId: string; current: string | null },
  parts: string[],
): Promise<Response> {
  const route = routeOf(method, parts);
  if (route === 'list') {
    return json({ sessions: await listOwnSessions(db, userId, current) });
  }
  if (route === 'end-others') {
    if (!current) return refuse(door, route, 409, 'no_current_session');
    return json({ ended: await endOtherSessions(db, userId, current) });
  }
  if (route === 'end') {
    const id = parts[1]!;
    if (await endOwnSession(db, userId, id)) return json({ id });
  }
  return refuse(door, route, 404, 'not_found');
}

/** The same for liveworkspace.app's session cookie. Not Better Auth's own `/list-sessions`, which refuses a session over
 *  a day old (its `freshAge`) and answers every session's token. A write has passed the door's same-origin check. */
export async function cookieSessionRoutes(
  request: Request,
  db: D1Database,
  auth: Auth,
  parts: string[],
): Promise<Response> {
  const { method } = request;
  const found = await readSession(request, auth);
  if (!found) return refuse('cookie', routeOf(method, parts), 401, 'signed_out');
  const { id, userId } = found.session;
  return sessionRoutes(method, db, 'cookie', { userId, current: id }, parts);
}
