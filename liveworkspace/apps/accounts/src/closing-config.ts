// What closing an account needs, built once for both doors that ask (liveworkspace/docs/specs/003-accounts/accounts.md
// "Closing an account"): an app's server (index.ts, `/api/auth/delete-account…`) and the signed-in person on
// liveworkspace.app (account-api/signed-in.ts, `/api/account/deletion-code` and `/api/account/close`; Work Tracker
// 1758). The same limits, the same email and the same steps after the close, whichever door it was.

import { getAuth, type Auth } from './auth.ts';
import { pokeBilling } from './billing-poke.ts';
import { removePersonalExport } from './data-export/routes.ts';
import type { DeleteAccountConfig } from './delete-account.ts';
import { returnTeamsWork } from './deleted-team-work.ts';
import type { DeletionCodeConfig } from './deletion-code.ts';
import { sendDeletionCodeEmail } from './email.ts';
import type { Env } from './env.ts';
import { indexPurgeConfig } from './index-purge.ts';
import { callOwnSpace } from './own-spaces/services.ts';
import { readyToClose } from './own-spaces/settle.ts';
import { endingsSettled } from './teams/ending.ts';
import { leavingSteps, stopBeforeLeaving } from './teams/leaving.ts';
import { closeAccountWorkbench } from './workbench/revoke.ts';

type WaitUntil = (promise: Promise<unknown>) => void;

// The deletion code's doors: sending shares the sign-in send's per-address bucket, checking is per account.
export function deletionCodeConfig(env: Env, auth: Auth = getAuth(env)): DeletionCodeConfig {
  return {
    auth,
    emailLimiter: env.CODE_EMAIL_LIMITER,
    checkLimiter: env.CODE_IP_LIMITER,
    send: (to, code, app) => sendDeletionCodeEmail(env, to, code, app),
    // Nothing of an app's is deleted either until files of theirs on their way to another space have got there.
    readyToClose: async (userId) =>
      (await endingsSettled(env, userId)) &&
      (await readyToClose(env.AUTH_DB, callOwnSpace(env), userId)),
  };
}

// The close: the code's per-account limit, what stops first, the index's purge, then the workbench and the personal
// export, the last after the answer.
export function deleteAccountConfig(
  env: Env,
  waitUntil: WaitUntil,
  auth: Auth = getAuth(env),
): DeleteAccountConfig {
  return {
    auth,
    checkLimiter: env.CODE_IP_LIMITER,
    index: indexPurgeConfig(env),
    returnTeamsWork: (teamIds) => returnTeamsWork(env, teamIds, waitUntil),
    closeWorkbench: (userId) => closeAccountWorkbench(env, userId, waitUntil),
    // Before anything ends: whatever of theirs runs in a space (a Google Drive sync), confirmed stopped.
    stopBefore: stopBeforeLeaving(leavingSteps(env)),
    // What they and the teams that closed with them paid for ends, after the answer (billing-poke.ts).
    endBilling: (userId, teams) => pokeBilling(env, waitUntil, { person: userId, teams }),
    // Their Download Your Data zip goes too (data-export/routes.ts), after the answer.
    removeExport: (userId) => waitUntil(removePersonalExport(env, userId)),
  };
}
