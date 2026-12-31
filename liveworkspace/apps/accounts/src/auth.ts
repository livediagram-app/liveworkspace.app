import { betterAuth } from 'better-auth';
import { authOptions } from './auth-options.ts';
import { watchedD1 } from './d1-outage.ts';
import { cookieDomain } from './cookie-scope.ts';
import { sendCodeEmail } from './email.ts';
import type { Env } from './env.ts';
import { guestMergeConfig, mergeGuestOfRequest } from './guests.ts';
import { ACCOUNTS_ON_APP_PATH } from '@liveworkspace/sites/workspace-proxy';
import {
  REGISTERED_APP_SITES,
  appOfOrigin,
  appOrigins,
  type AppEnvironment,
  type AppSiteId,
} from '@liveworkspace/sites';
import { appOriginOfProxy } from './handoff.ts';
import { startNewAccount } from './new-account.ts';
import { RESOURCES } from './resources.ts';
import { readProfileLook, storeAccountPicture, clearGuestProfileName } from './profiles.ts';
import { nameOwnSpaceStatements } from './teams/own-space.ts';
import { reportSignInMethod } from './sign-in-report.ts';
import { teamsClaim } from './teams.ts';

function build(env: Env, googleRedirectURI?: string) {
  // Better Auth answers a database failure itself; this handle lets the request still answer an outage as 503
  // (d1-outage.ts).
  const db = watchedD1(env.AUTH_DB);
  return betterAuth(
    authOptions(
      {
        baseUrl: env.BASE_URL,
        secret: env.BETTER_AUTH_SECRET,
        resources: RESOURCES[env.ENVIRONMENT],
        turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
        adminToken: env.ADMIN_TOKEN,
        google:
          env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
            ? {
                clientId: env.GOOGLE_CLIENT_ID,
                clientSecret: env.GOOGLE_CLIENT_SECRET,
                redirectURI: googleRedirectURI,
              }
            : null,
        github:
          env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
            ? { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }
            : null,
        appOrigins: allAppOrigins(env.ENVIRONMENT),
        cookieDomain: cookieDomain(env.ENVIRONMENT),
        handoff: {
          environment: env.ENVIRONMENT,
          db,
          mergeGuest: (request, userId) =>
            mergeGuestOfRequest(
              { ...guestMergeConfig(env), secret: env.BETTER_AUTH_SECRET },
              request,
              userId,
            ),
        },
        // Through an app's address (its router's proxy, handoff.ts), the code wears that app's brand.
        sendCode: (email, code, request) => {
          const origin = request ? appOriginOfProxy(request, env.ENVIRONMENT) : null;
          return sendCodeEmail(
            env,
            email,
            code,
            origin ? appOfOrigin(origin, env.ENVIRONMENT) : null,
          );
        },
        teamsFor: (userId) => teamsClaim(db, userId),
        lookFor: (userId) => readProfileLook(db, userId),
        storePicture: (userId, picture) => storeAccountPicture(db, userId, picture),
        onFirstNamed: (userId) => clearGuestProfileName(db, userId),
        onNameWritten: async (userId) => {
          await db.batch(nameOwnSpaceStatements(db, userId, Date.now()));
        },
        guestMerge: guestMergeConfig(env),
        onSignIn: (what) => reportSignInMethod(env, db, what),
        // Its email series, its welcome and its first-run setup (new-account.ts).
        onUserCreated: (user, { clientId }) => startNewAccount(db, user, clientId),
      },
      db,
    ),
  );
}

export type Auth = ReturnType<typeof build>;

// The instances an isolate keeps (liveworkspace/docs/specs/003-accounts/accounts.md "The sign-in instance in each
// isolate"). Better Auth starts its setup (its plugins, and the token resources it seeds in D1) the moment it is
// built, as one promise every later call awaits. The Workers runtime ties that setup's I/O to the request that built
// it, so a setup whose request ended first can never settle, and every request that awaited it failed with "This
// promise was created by a request that has since ended" until the isolate was recycled (Work Tracker 2037). So an
// instance is kept only once its setup has settled, and a request that finds none builds its own and settles it
// itself. `env` is the same object for the life of an isolate, so the instance is built once per isolate rather than
// once per request.
let settled: { env: Env; auth: Auth } | null = null;

/** A setup that rejected: the request answers 503 `auth_not_ready` (index.ts) before Better Auth read anything it
 *  carries, and nothing is kept. */
export class AuthSetupError extends Error {
  constructor(cause: unknown) {
    super('Better Auth setup failed', { cause });
    this.name = 'AuthSetupError';
  }
}

function checkSecret(env: Env): void {
  // Without a secret Better Auth falls back to its public default (its isProduction is false on Workers) and
  // encrypts the first JWKS key with it; once the real secret is set, every signJWT throws.
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error('BETTER_AUTH_SECRET is missing or shorter than 32 characters');
  }
}

// Builds an instance and waits for its setup inside the request that asked.
async function settledBuild(make: () => Auth): Promise<Auth> {
  const auth = make();
  try {
    await auth.$context;
  } catch (err) {
    throw new AuthSetupError(err);
  }
  return auth;
}

/** The instance whose setup has settled, built and settled inside this request when the isolate has none yet. Every
 *  request that needs Better Auth awaits this first (index.ts serve). */
export async function settleAuth(env: Env): Promise<Auth> {
  checkSecret(env);
  if (settled?.env === env) return settled.auth;
  const auth = await settledBuild(() => build(env));
  // Two requests that started together each settled one; the first kept stays.
  if (settled?.env !== env) settled = { env, auth };
  return settled.auth;
}

/** The settled instance, for code a request reaches after `settleAuth`. With none settled (a test, or code outside a
 *  request), an instance of its own that is never kept, so no other request awaits its setup. */
export function getAuth(env: Env): Auth {
  checkSecret(env);
  return settled?.env === env ? settled.auth : build(env);
}

// The runtime's own words for a request that awaited a promise, or used I/O, another request made.
export const CROSS_REQUEST_ERROR =
  /created by a request that has since ended|on behalf of a different request/i;

function isCrossRequestError(err: unknown): boolean {
  for (let current = err, depth = 0; current instanceof Error && depth < 5; depth++) {
    if (CROSS_REQUEST_ERROR.test(current.message)) return true;
    current = current.cause;
  }
  return false;
}

/** A request that failed the cross-request way: every kept instance goes, and the next request builds afresh. */
export function forgetAuthAfter(err: unknown): void {
  if (!isCrossRequestError(err)) return;
  console.warn('[accounts] cross-request failure; rebuilding Better Auth');
  settled = null;
  googleSettled = null;
}

/** Every app's origins in this environment, a held app's too: where the sign-in pages may call from (handoff.ts). */
export function allAppOrigins(environment: AppEnvironment): string[] {
  return REGISTERED_APP_SITES.flatMap((site) => appOrigins(site.id as AppSiteId, environment));
}

// Google on an app's address (GOOGLE_ON_APP_ORIGINS): the same instance but for where Google sends the browser back,
// the app's own /api/workspace/auth/callback/google, which its router brings here. One per app origin, at most a dozen,
// each kept once its setup settled, as `settleAuth` keeps its own.
let googleSettled: { env: Env; byOrigin: Map<string, Auth> } | null = null;

export async function settleGoogleAuth(env: Env, appOrigin: string): Promise<Auth> {
  checkSecret(env);
  const kept = googleSettled?.env === env ? googleSettled.byOrigin.get(appOrigin) : undefined;
  if (kept) return kept;
  const auth = await settledBuild(() =>
    build(env, `${appOrigin}${ACCOUNTS_ON_APP_PATH}/callback/google`),
  );
  if (googleSettled?.env !== env) googleSettled = { env, byOrigin: new Map() };
  const first = googleSettled.byOrigin.get(appOrigin);
  if (first) return first;
  googleSettled.byOrigin.set(appOrigin, auth);
  return auth;
}
