'use client';

// Delete Account from liveworkspace.app's own Settings (liveworkspace/docs/specs/010-site/site.md "Settings", "Your
// Account"; Work Tracker 1758): the dialog every editor opens, unchanged, naming no app (liveworkspace.app is none, and
// keeps nothing Offline). The typed email, then the code emailed to the account, both asked of the account API over
// this site's session: `POST /api/account/deletion-code`, then `POST /api/account/close { code }`, which checks the
// code and closes the account as an app's server would (liveworkspace/docs/specs/003-accounts/accounts.md "Closing an
// account"). Then the site's session ends and the page goes to the Sorry to See You Go page (Work Tracker 1759).

import { GOODBYE_PATH } from '@liveworkspace/sites';
import {
  accountDeletionOf,
  deletionCodeSentOf,
  type AccountDeletion,
  type DeletionCodeSent,
} from '@liveworkspace/workbench/lib/account-deletion';
import { accountApi } from '@/lib/account-api';
import { tellExtension } from '@liveworkspace/auth-client/extension-sign-out';
import { signOut } from '@/lib/session';
import { HostedDeleteAccountDialog } from './HostedDeleteAccountDialog';

type Answer = Awaited<ReturnType<typeof accountApi>>;

// The account API's answer as the apps' api would give it, so the dialog reads both the same way (the workbench's
// readers). Offline (status 0) is no answer at all.
const responseOf = (answer: Answer): Response =>
  answer.ok
    ? new Response('{}', { status: 200 })
    : new Response(JSON.stringify({ error: answer.error }), {
        status: answer.status >= 200 && answer.status <= 599 ? answer.status : 503,
      });

/** The code, emailed to the session's account. */
export async function sendSiteDeletionCode(): Promise<DeletionCodeSent> {
  return deletionCodeSentOf(responseOf(await accountApi('/deletion-code', 'POST')));
}

/** The account closed with the code. */
export async function deleteSiteAccount(code: string): Promise<AccountDeletion> {
  return accountDeletionOf(responseOf(await accountApi('/close', 'POST', { code })));
}

/** Ends the site's session once the account is closed. The close already ended it on the server, so a sign-out that
 *  fails only leaves a cookie that reads as signed out: never a reason to stop on the dialog. */
export async function endSiteSession(): Promise<void> {
  // A sign-out that went through told the browser extension; the account is closed either way, so it always hears.
  if (!(await signOut().catch(() => false))) await tellExtension();
}

export default function SiteDeleteAccountDialog({
  account,
  onClose,
}: {
  // The session's account: its address is what the dialog asks for typed.
  account: { id: string; email: string | null };
  onClose: () => void;
}) {
  return (
    <HostedDeleteAccountDialog
      account={account}
      endSession={endSiteSession}
      onClose={onClose}
      // Replacing this page, so Back never reopens Settings over an account that is gone.
      onDeleted={() => location.replace(GOODBYE_PATH)}
      sendCode={sendSiteDeletionCode}
      deleteAccount={deleteSiteAccount}
    />
  );
}
