// The Explorer opened from an app in a browser whose `lw_guest` cookie is gone (liveworkspace/docs/specs/003-accounts/
// accounts.md "Opening the Explorer without the cookie"). The app's own page (@liveworkspace/auth-client
// appGuestPage) posts the guest token it holds here, taken exactly as a renewal's is (guests.ts takeProof), and the
// GET it leads to makes that guest this browser's again. Nobody new is made here, no token is handed out, and the way
// back is always this deployment's own Explorer.
import { readCookie } from '@liveworkspace/auth-client/silent';
import { appOfAnyOrigin, appOfSite, explorerUrl } from '@liveworkspace/sites';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { GUEST_PROOF_COOKIE, guestProofCookie, readGuestProof } from './guest-proof.ts';
import { noteGuestSeen } from './guest-sweep.ts';
import {
  browserGuestCookies,
  checkClient,
  guestOfRequest,
  locationFrom,
  takeProof,
} from './guests.ts';
import { readSession } from './session-read.ts';

export const GUEST_EXPLORER_PATH = '/guest/explorer';

/** POST /api/auth/guest/explorer?client_id=&redirect_uri=[&resource=], body `guest_token=` (empty when the app has none). */
export async function guestToExplorerProof(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const checked = await checkClient(request, env);
  return checked instanceof Response ? checked : takeProof(request, env, auth, checked);
}

/** GET of the same address: the proven guest becomes this browser's when nobody else is, and on to the Explorer. */
export async function guestToExplorer(request: Request, env: Env, auth: Auth): Promise<Response> {
  const checked = await checkClient(request, env);
  if (checked instanceof Response) return checked;
  const site = appOfAnyOrigin(new URL(checked.redirectUri).origin);
  const headers = new Headers({
    location: locationFrom(
      request,
      explorerUrl(site ? appOfSite(site) : null, '', '', '', env.BASE_URL),
    ),
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
  });
  const proof = readCookie(request.headers.get('cookie'), GUEST_PROOF_COOKIE);
  if (proof !== null) {
    headers.append('set-cookie', guestProofCookie('', 0, env.ENVIRONMENT !== 'development'));
    try {
      const guestId = await guestToRestore(request, env, auth, proof, checked.resource);
      if (guestId) {
        for (const cookie of await browserGuestCookies(env, guestId))
          headers.append('set-cookie', cookie);
        await noteGuestSeen(env.AUTH_DB, guestId).catch((error: unknown) =>
          console.error('Guest seen stamp failed:', error),
        );
      }
    } catch (error) {
      console.error('Guest for the Explorer failed:', error);
    }
  }
  return new Response(null, { status: 302, headers });
}

// The proof's guest, or null when the browser already is someone (its cookie's guest, or an account) or proves nobody.
async function guestToRestore(
  request: Request,
  env: Env,
  auth: Auth,
  proof: string,
  resource: string,
): Promise<string | null> {
  if (await guestOfRequest(request, env.BETTER_AUTH_SECRET)) return null;
  if ((await readSession(request, auth))?.user) return null;
  return (await readGuestProof(proof, env, auth, resource))?.guestId ?? null;
}
