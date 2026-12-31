// The account API's door for the signed-in person on liveworkspace.app (account-api.ts).

import { storageOutageOf } from '@liveworkspace/api-kit/request-failure';
import { sameSiteOrigin } from '@liveworkspace/sites/www';
import { guestOfRequest } from '../guests.ts';
import type { Auth } from '../auth.ts';
import { brandKitRoutes } from '../brand-kit.ts';
import type { Env } from '../env.ts';
import { signupAppOf } from '../lifecycle.ts';
import { resetSettings } from '../settings.ts';
import {
  type Actor,
  previewInviteLink,
  readDeclineToken,
  declineByToken,
  joinByInviteLink,
  myWorkRefusal,
  spaceLimitOf,
} from '../teams.ts';
import { pushDeviceRoutes } from '../push/routes.ts';
import { reportServerEvent } from '../telemetry.ts';
import { handleDataExport } from '../data-export/routes.ts';
import { aiKeyRoutes } from '../ai-keys/routes.ts';
import { answer, error, json, type WaitUntil } from './http.ts';
import { deleteAccountConfig, deletionCodeConfig } from '../closing-config.ts';
import { closeAccount } from '../delete-account.ts';
import { sendDeletionCodeTo } from '../deletion-code.ts';
import { sendAccountClosedEmail } from '../email.ts';
import { cookieSessionRoutes } from './session-routes.ts';
import { overLinkLimit, patchSharedSettings, peopleNames, tellAdmins } from './shared.ts';
import {
  appSettings,
  profileRoute,
  sharedSettings,
  teamRoutes,
  tokenRoutes,
} from './both-doors.ts';

// --- The signed-in person, on liveworkspace.app ---

export async function sessionActor(
  request: Request,
  auth: Auth,
): Promise<(Actor & { name: string }) | null> {
  // No session is someone signed out; the database itself down is no answer at all, so it goes on to the request-failure
  // guard (a 503) rather than read as signed out.
  const session = await auth.api.getSession({ headers: request.headers }).catch((err: unknown) => {
    if (storageOutageOf(err)) throw err;
    return null;
  });
  if (!session) return null;
  const { user } = session;
  return {
    id: user.id,
    name: user.name,
    email: user.emailVerified ? user.email.toLowerCase() : null,
  };
}

// The session cookie is SameSite=Lax, which already keeps it off another site's requests; a write
// must also come from the site itself, on either of its hosts while the move to www. lasts.
function sameOrigin(request: Request, env: Env): boolean {
  return sameSiteOrigin(request.headers.get('origin') ?? '', env.BASE_URL);
}

// The doors that need no session, each limited per network (TEAM_LINK_LIMITER; absent, allowed): a
// join link's preview, so someone signed out sees what they'd join before signing in; and an
// invitation email's Decline link, which reads and declines that one invitation and nothing else.
async function handleOpen(
  request: Request,
  env: Env,
  auth: Auth,
  parts: string[],
): Promise<Response | null> {
  const { method } = request;
  const [section, id, sub, token] = parts;
  const db = env.AUTH_DB;

  // Other people's names for a guest on liveworkspace.app, whose Explorer names owners and who did what as it does
  // for an account: the browser's own guest (its signed cookie) may read them, limited per network. Anyone with
  // neither a session nor a guest is signed out. A session's read goes on to the signed-in door.
  if (section === 'people' && !id && method === 'GET') {
    if (await sessionActor(request, auth)) return null;
    if (!(await guestOfRequest(request, env.BETTER_AUTH_SECRET))) return error(401, 'signed_out');
    if (await overLinkLimit(request, env, 'people')) return error(429, 'rate_limited');
    return peopleNames(request, db, { pictures: false });
  }

  if (section === 'join' && id && !sub && method === 'GET') {
    if (await overLinkLimit(request, env)) return error(429, 'rate_limited');
    const actor = await sessionActor(request, auth);
    const preview = await previewInviteLink(db, id, actor?.id ?? null);
    return preview
      ? json({ ...preview, signedIn: Boolean(actor) })
      : error(404, 'invite_not_found');
  }

  if (section === 'invitations' && id === 'decline' && sub && !token) {
    if (method !== 'GET' && method !== 'POST') return null;
    if (await overLinkLimit(request, env)) return error(429, 'rate_limited');
    if (method === 'GET') {
      const found = await readDeclineToken(db, sub);
      return found ? json(found) : error(404, 'invite_not_found');
    }
    const result = await declineByToken(db, sub);
    if (result.ok && result.value.declined && result.value.inviterApp) {
      // No account need be behind an email's Decline: counted under the inviter's app.
      reportServerEvent(env, 'Team', 'Declined', 'Email', result.value.inviterApp);
    }
    if (result.ok && result.value.declined) {
      await tellAdmins(env, result.value.teamId, {
        teamName: result.value.teamName,
        responder: result.value.email,
        accepted: false,
        app: result.value.inviterApp,
      });
    }
    return result.ok
      ? json({ teamName: result.value.teamName, status: result.value.status })
      : error(result.status, result.error);
  }

  return null;
}

export async function handleSignedIn(
  request: Request,
  env: Env,
  auth: Auth,
  parts: string[],
  waitUntil: WaitUntil,
): Promise<Response> {
  const { method } = request;
  if (method !== 'GET' && !sameOrigin(request, env)) return error(403, 'cross_origin');
  const open = await handleOpen(request, env, auth, parts);
  if (open) return open;
  // Where You're Signed In reads the session itself, not only whose it is (session-routes.ts).
  if (parts[0] === 'sessions') return cookieSessionRoutes(request, env.AUTH_DB, auth, parts);
  const actor = await sessionActor(request, auth);
  if (!actor) return error(401, 'signed_out');
  const db = env.AUTH_DB;
  const [section, id, sub] = parts;
  // Join and token events are counted under the app the actor signed up through, found when the batch
  // goes (telemetry.ts).
  const home = () => signupAppOf(db, actor.id);

  // Closing their account from liveworkspace.app's own Settings (Work Tracker 1758): the code emailed first, then the
  // close with it, the same send and close an app's server asks for (closing-config.ts). Both are writes, so both have
  // passed the same-origin check above; the session alone closes nothing without the code from the inbox.
  if (section === 'deletion-code' && !id && method === 'POST') {
    return sendDeletionCodeTo(db, actor.id, async () => null, deletionCodeConfig(env, auth));
  }
  if (section === 'close' && !id && method === 'POST') {
    return closeOwnAccount(request, env, auth, actor.id, waitUntil);
  }

  // What a My Work can't have, before any route reads it (teams/my-work.ts).
  const refused = await myWorkRefusal(db, actor.id, method, parts);
  if (refused) return answer(refused);

  // Their AI key and their teams' (ai-keys/routes.ts); a write has passed the same-origin check above.
  const ai = await aiKeyRoutes(request, env, actor, parts, waitUntil);
  if (ai) return ai;

  // Their brand kit and their teams' (brand-kit.ts).
  const brand = await brandKitRoutes(request, db, actor.id, parts);
  if (brand) return brand;

  const teams = await teamRoutes(request, env, actor, parts, waitUntil);
  if (teams) return teams;

  // Joining through a team's join link. Its preview (GET) is open: handleOpen.
  if (section === 'join' && id && !sub && method === 'POST') {
    if (await overLinkLimit(request, env)) return error(429, 'rate_limited');
    const result = await joinByInviteLink(db, actor, id, Date.now(), spaceLimitOf(env));
    if (result.ok && !result.value.alreadyMember)
      reportServerEvent(env, 'Team', 'Joined', null, home);
    return answer(result);
  }

  const tokens = await tokenRoutes(request, env, actor.id, parts, waitUntil);
  if (tokens) return tokens;

  // Other people's display names and pictures, by id (the Explorer's Owner column, its Inbox and History).
  if (section === 'people' && !id && method === 'GET') {
    return peopleNames(request, db, { pictures: true });
  }

  // The devices they get phone notifications on (push/routes.ts).
  const push = await pushDeviceRoutes(request, env, actor.id, parts);
  if (push) return push;

  // Their display name and colour, the ones collaborators see in every app.
  if (section === 'profile' && !id) {
    const answered = await profileRoute(request, db, actor.id);
    if (answered) return answered;
  }

  // Download Your Data: theirs, and each team's they administer (data-export/routes.ts).
  if (section === 'data-export' && !id) return handleDataExport(request, env, actor);

  // The settings every app shows; each app's own are its server's to read and write.
  if (section === 'settings' && !id) {
    if (method === 'GET') return sharedSettings(db, actor);
    if (method === 'PATCH') return patchSharedSettings(request, db, actor);
    // Reset All Settings: every scope of the person's own, back to its defaults.
    if (method === 'DELETE') return json(await resetSettings(db, actor.id));
  }

  // One app's own settings, for its dialog on the settings page: GET answers both scopes (the app's
  // rows can depend on a shared switch), PATCH `{ app }` changes only the app's. Always the signed-in
  // person's own rows.
  if (section === 'settings' && id && !sub) {
    const answered = await appSettings(request, db, actor, id);
    if (answered) return answered;
  }

  return error(404, 'not_found');
}

// `POST /api/account/close { code }`: the account closed with its code, then, once it is, the deletion counted and the
// confirmation sent to the address it had (both read first: the close deletes them), after the answer and best effort.
async function closeOwnAccount(
  request: Request,
  env: Env,
  auth: Auth,
  userId: string,
  waitUntil: WaitUntil,
): Promise<Response> {
  const db = env.AUTH_DB;
  const body: unknown = await request.json().catch(() => null);
  const code = body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined;
  const email = await db
    .prepare('SELECT email FROM "user" WHERE id = ?')
    .bind(userId)
    .first<string>('email');
  // The app they signed up through, read before the close deletes it: the Account Activity chart counts the deletion
  // there, as each editor counts its own (`Session·Deleted·Account`), and as this door's team and token events are.
  const app = await signupAppOf(db, userId);
  const closed = await closeAccount(db, userId, code, deleteAccountConfig(env, waitUntil, auth));
  if (closed.ok && app) reportServerEvent(env, 'Session', 'Deleted', 'Account', app);
  if (closed.ok && email) {
    waitUntil(
      sendAccountClosedEmail(env, email).catch((err: unknown) =>
        console.warn(
          '[accounts] account closed email failed',
          err instanceof Error ? err.message : 'unknown',
        ),
      ),
    );
  }
  return closed;
}
