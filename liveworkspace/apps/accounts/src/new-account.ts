// What a new account starts (liveworkspace/docs/specs/003-accounts/accounts.md "Onboarding emails", onboarding.md):
// its email series, with the app the sign-up came through (its OAuth client's, or liveworkspace.app's for the site's
// own), the welcome once the sign-up's response has gone (index.ts takeWelcomes), and the first-run setup's seed.
// The Better Auth hook (auth.ts) calls it; a failure is logged there and never fails the sign-up.
import { clientApp } from './clients.ts';
import { queueWelcome, startLifecycle } from './lifecycle.ts';
import { seedOnboarding } from './settings.ts';
import { makeSignUpSpace } from './teams/own-space.ts';

export async function startNewAccount(
  db: D1Database,
  user: { id: string; email: string },
  clientId: string | null,
  now = Date.now(),
): Promise<void> {
  // Their space, before any token names one. Its own failure never stops the sign-up: the cron makes it
  // (teams/own-space.ts makeMissedSpaces), and until then their work is as every account's was before.
  await makeSignUpSpace(db, user.id, now).catch((error: unknown) =>
    console.error('[own-space] not made at sign-up', error),
  );
  const app = clientId ? await clientApp(db, clientId) : 'liveworkspace.app';
  // Not a new series (the client registrar's `.invalid` address, a row already there): nothing more.
  if (!(await startLifecycle(db, user, now, app))) return;
  queueWelcome(user.id);
  // Only an account made from now on is shown the setup. Its own failure never stops the welcome.
  await seedOnboarding(db, user.id, now).catch((error: unknown) =>
    console.error('[onboarding] seed failed', error),
  );
}
