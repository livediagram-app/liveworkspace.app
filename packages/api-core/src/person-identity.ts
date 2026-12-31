import { bearerTokenOf } from '@liveworkspace/api-kit/request-auth';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { audiencesFor, createPersonVerifier, type TeamClaim } from '@liveworkspace/auth-client';

// Checks the token a browser sends, minted by the liveworkspace accounts Worker (liveworkspace.app,
// docs/specs/014-identity/auth-and-guest-access.md): a signed-in person's access token, or a guest's token
// (liveworkspace/docs/specs/003-accounts/accounts.md "Guests"), the same `guest_…` in every app. The check is local: a signature
// against the accounts Worker's published key set, plus its issuer and this API's own audience, so a token
// minted for another app is refused here. No call to the accounts Worker per request.

// The issuer is the accounts Worker's Better Auth base path, which is also where its keys live.
export function accountsIssuer(env: { ACCOUNTS_URL?: string }): string | null {
  return env.ACCOUNTS_URL ? `${withoutTrailingSlashes(env.ACCOUNTS_URL)}/api/auth` : null;
}

// The identity a verified access token asserts. `email` is only ever the token's own claim, and only
// once the accounts Worker has verified it (signing in by code is what verifies it): it is the ONLY
// email the worker trusts, because Teams invites match on it (docs/specs/013-workspace/teams.md).
type AccountIdentity = {
  kind: 'account';
  userId: string;
  email: string | null;
  // The account's teams as liveworkspace saw them when it minted the token (null from an older
  // token): what GET /api/teams lists. Access is the index's, through grants.
  teams: TeamClaim[] | null;
};

// A guest: no account, an id liveworkspace minted, carried in a signed guest token.
export type GuestIdentity = { kind: 'guest'; guestId: string };

type PersonIdentity = AccountIdentity | GuestIdentity;

/** What the check reads of a Worker's bindings. */
export type PersonIdentityEnv = {
  ACCOUNTS_URL?: string;
  API_RESOURCE?: string;
  ACCOUNTS?: Fetcher;
};

export type PersonIdentityConfig = {
  /** The product's items as its api's paths name them (`sites` in `/api/sites/<id>/tabs`). */
  items: string;
  /** The bearers this check never verifies, as another path of the product resolves them: its API tokens and, where it
   *  has them, its workbench sessions. */
  resolvedElsewhere: (token: string) => boolean;
};

type Verify = ReturnType<typeof createPersonVerifier>;

// One verifier per issuer + audience for the life of the isolate: `createVerifier` caches the key
// set, so building one per request would refetch it every time.
// The key set comes through the ACCOUNTS binding, the public route only when it is missing or throws. Kept with
// the binding it was built over, so an env with another binding (a test's) builds its own.
const verifiers = new Map<string, { via: Fetcher | undefined; verify: Verify }>();

function verifierFor(
  issuer: string,
  audience: string | string[],
  via: Fetcher | undefined,
): Verify {
  const key = `${issuer} ${[audience].flat().join(' ')}`;
  const held = verifiers.get(key);
  if (held && held.via === via) return held.verify;
  const verify = createPersonVerifier({ issuer, audience, keysFrom: via });
  verifiers.set(key, { via, verify });
  return verify;
}

// The caller from `Authorization: Bearer <token>`: an account or a guest, or null when:
//   - sign-in isn't configured (ACCOUNTS_URL or API_RESOURCE unset),
//   - no Bearer was sent (a link visitor with no identity yet),
//   - the bearer is resolved by another path (`resolvedElsewhere`),
//   - the token failed verification (expired, forged, or minted for another app).
export function createPersonIdentity(config: PersonIdentityConfig) {
  return async function getPersonIdentity(
    env: PersonIdentityEnv,
    request: Request,
  ): Promise<PersonIdentity | null> {
    const issuer = accountsIssuer(env);
    if (!issuer || !env.API_RESOURCE) return null;

    const token = bearerTokenOf(request.headers.get('Authorization'));
    if (!token) return null;
    if (config.resolvedElsewhere(token)) return null;

    // The Explorer's tabs read takes any app's token (@liveworkspace/auth-client explorer-reads.ts): on
    // another app's address it asks as that app.
    const audience = audiencesFor(request, env.API_RESOURCE, config.items);
    const claims = await verifierFor(issuer, audience, env.ACCOUNTS)(token);
    if (!claims) {
      console.warn('[auth] access_token_rejected');
      return null;
    }
    if (claims.kind === 'guest') return { kind: 'guest', guestId: claims.guestId };
    const email =
      claims.emailVerified && claims.email ? claims.email.trim().toLowerCase() || null : null;
    return { kind: 'account', userId: claims.userId, email, teams: claims.teams };
  };
}
