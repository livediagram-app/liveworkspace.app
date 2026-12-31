// Holding a new account or a sign-in, by its method, for telemetry.ts to send after the response
// (liveworkspace/docs/specs/003-accounts/sign-in.md "Counting how people sign in"). What is counted is sign-in-method.ts's.
import { clientApp } from './clients.ts';
import type { Env } from './env.ts';
import type { SignInCount } from './sign-in-method.ts';
import { reportServerEvent } from './telemetry.ts';

/** Holds one count for after the response, in the name of the app the sign-in was for, or liveworkspace.app's. */
export function reportSignInMethod(
  env: Env,
  db: D1Database,
  { action, method, clientId }: SignInCount,
): void {
  const app = async () =>
    (clientId ? await clientApp(db, clientId).catch(() => null) : null) ?? 'liveworkspace.app';
  if (action === 'AccountCreated') {
    reportServerEvent(env, 'Session', 'AccountCreated', method, app);
  } else {
    reportServerEvent(env, 'Session', 'AccountSignedIn', method, app);
  }
}
