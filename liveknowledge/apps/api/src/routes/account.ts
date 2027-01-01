// /api/account: deleting an account, and the code emailed to confirm it: @liveworkspace/api-core's routes
// (routes/account.ts), bound to what this app holds of a person and to its emails.

import { createAccountRoutes, wipeOwnItems } from '@liveworkspace/api-core/routes/account';
import { deleteAccount } from '../db';
import { emailEnabled, sendEmail } from '../email/client';
import { accountDeletedEmail } from '../email/templates';
import { INDEX_APP, indexFor } from '../index-service';
import { json, missingAuth, notFound } from '../responses';
import { configured, signedOutCookies } from './auth';
import type { RouteContext } from './context';

export const handleAccount = createAccountRoutes<RouteContext>({
  json,
  missingAuth,
  notFound,
  credentialsOf: configured,
  wipe: wipeOwnItems({
    app: INDEX_APP,
    collection: 'documents',
    indexFor,
    deleteAccount: (...args) => deleteAccount(...args),
  }),
  farewell: (env, email) =>
    emailEnabled(env) ? sendEmail(env, { to: email, ...accountDeletedEmail(env) }) : null,
  signedOutCookies,
});
