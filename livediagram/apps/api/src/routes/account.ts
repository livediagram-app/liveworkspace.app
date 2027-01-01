// /api/account: deleting an account, and the code emailed to confirm it: @liveworkspace/api-core's routes
// (routes/account.ts), bound to what livediagram holds of a person and to its emails.

import { createAccountRoutes } from '@liveworkspace/api-core/routes/account';
import { deleteAccount } from '../db';
import { emailEnabled, sendEmail } from '../email/client';
import { accountDeletedEmail } from '../email/templates';
import { json, missingAuth, notFound } from '../responses';
import { configured, signedOutCookies } from './auth';
import type { RouteContext } from './context';

export const handleAccount = createAccountRoutes<RouteContext>({
  json,
  missingAuth,
  notFound,
  credentialsOf: configured,
  // What this app keeps of the person itself (db/account.ts); it purges none of their items here.
  wipe: async (ctx, personId) => ({ deleted: await deleteAccount(ctx.env, personId) }),
  farewell: (env, email) =>
    emailEnabled(env) ? sendEmail(env, { to: email, ...accountDeletedEmail(env) }) : null,
  signedOutCookies,
});
