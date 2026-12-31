// How people sign in, counted (liveworkspace/docs/specs/003-accounts/sign-in.md "Counting how people sign in"): each new
// liveworkspace account once and each sign-in to one that already existed once, by the method used (Email, Google or
// GitHub), wherever it was made. Every account and session is made in this Worker, so this is where both are counted;
// an app opened from a session already here makes neither, and counts nothing.
//
// Better Auth's hooks call this while the account or session is made. It only adds to the list telemetry.ts holds in
// memory (sign-in-report.ts, apart from here because it reads clients.ts, which imports the options these hooks are
// in): finding the app and sending happen after the response, and no failure here reaches the sign-in. Nothing but
// the method's token and the app's name leaves.
import {
  METHOD_NOT_KNOWN,
  methodOfProvider,
  type SignInMethodToken,
} from '@liveworkspace/auth-client/sign-in-methods';

/** What was counted: a new account or a sign-in, how, and the OAuth client it was for (null on liveworkspace.app). */
export type SignInCount = {
  action: 'AccountCreated' | 'AccountSignedIn';
  method: SignInMethodToken;
  clientId: string | null;
};

/** The parts of Better Auth's endpoint context that say which route made an account or a session. */
export type SignInRoute = { path?: string; params?: unknown; body?: unknown } | null | undefined;

const field = (value: unknown, name: string): unknown =>
  value && typeof value === 'object' ? (value as Record<string, unknown>)[name] : undefined;

/**
 * The method of the route that made an account or a session, Not Known for a way in the list doesn't have. Null with no
 * route at all: made outside a request to Better Auth, which only the client registrar is (clients.ts). Connecting a
 * provider makes neither, so it never gets here.
 */
export function methodOfRoute(ctx: SignInRoute): SignInMethodToken | null {
  if (!ctx) return null;
  switch (ctx.path) {
    case '/sign-in/email-otp':
      return methodOfProvider('email-otp');
    case '/callback/:id':
      return methodOfProvider(field(ctx.params, 'id'));
    case '/sign-in/social':
      return methodOfProvider(field(ctx.body, 'provider'));
    default:
      return METHOD_NOT_KNOWN;
  }
}

// The account each request made, by Better Auth's context for the request, so its session isn't a sign-in as well.
const madeBy = new WeakMap<object, string>();

type Counting = {
  count?: (what: SignInCount) => void;
  // The OAuth client the sign-in is for, read from the request in hand.
  clientId: () => Promise<string | null>;
};

/** A new account, counted. Never throws. */
export async function countNewAccount(
  { count, clientId }: Counting,
  user: { id: string },
  ctx: SignInRoute,
): Promise<void> {
  const method = methodOfRoute(ctx);
  if (!count || !ctx || !method) return;
  madeBy.set(ctx, user.id);
  await counted(count, 'AccountCreated', method, clientId);
}

/** A new session, counted as a sign-in unless this request has just made its account. Never throws. */
export async function countSignIn(
  { count, clientId }: Counting,
  session: { userId: string },
  ctx: SignInRoute,
): Promise<void> {
  const method = methodOfRoute(ctx);
  if (!count || !ctx || !method || madeBy.get(ctx) === session.userId) return;
  await counted(count, 'AccountSignedIn', method, clientId);
}

async function counted(
  count: (what: SignInCount) => void,
  action: SignInCount['action'],
  method: SignInMethodToken,
  clientId: Counting['clientId'],
): Promise<void> {
  try {
    count({ action, method, clientId: await clientId().catch(() => null) });
  } catch {
    // Names nobody.
    console.warn('[sign-in-method] not counted');
  }
}
