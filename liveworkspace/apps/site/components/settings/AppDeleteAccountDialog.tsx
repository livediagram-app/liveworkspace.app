'use client';

// Delete Account from the Explorer's Settings on an app's own address (liveworkspace/docs/specs/010-site/site.md
// "Settings", "Your Account"; Work Tracker 1228): the app's own dialog, the one its editor opens
// (@liveworkspace/workbench DeleteAccountDialog), unchanged. The typed email, then the code emailed to the account, both
// asked of the app's own api on this address with the app's token: it checks the code, deletes the app's data and
// closes the account. Then the app's session ends and the page goes to liveworkspace.app's Sorry to See You Go page
// (Work Tracker 1759).

import {
  accountDeletionOf,
  deletionCodeSentOf,
  type AccountDeletion,
  type DeletionCodeSent,
} from '@liveworkspace/workbench/lib/account-deletion';
import { APP_ITEMS, goodbyeUrlFor, type AppName } from '@liveworkspace/sites';
import { appAccount, appSignOut } from '@/lib/explorer/app-session';
import { trackAppEvent } from '@/lib/explorer/telemetry';
import { HostedDeleteAccountDialog } from './HostedDeleteAccountDialog';

/** The app's own `POST /api/account/deletion-code`, with the app's token. */
export async function sendAppDeletionCode(): Promise<DeletionCodeSent> {
  const account = await appAccount();
  if (!account) return 'failed';
  const res = await fetch('/api/account/deletion-code', {
    method: 'POST',
    headers: { authorization: `Bearer ${account.token}` },
  });
  return deletionCodeSentOf(res);
}

/** The app's own `DELETE /api/account { code }`, with the app's token. */
export async function deleteAppAccount(code: string): Promise<AccountDeletion> {
  const account = await appAccount();
  if (!account) return 'failed';
  const res = await fetch('/api/account', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${account.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return accountDeletionOf(res);
}

/** Ends the app's session once its data is gone, staying on the page; the dialog says "Sign out to finish" on a
 *  refusal. The account is closed, so no app is left signed in: no "Signed out of this app only" notice. */
export async function endAppSession(): Promise<void> {
  const left = await appSignOut(() => {}, { noteHereOnly: false });
  if (!left) throw new Error('the app did not sign out');
}

export default function AppDeleteAccountDialog({
  app,
  account,
  onClose,
}: {
  app: AppName;
  // The app account: its address is what the dialog asks for typed, as the editor's does.
  account: { id: string; email: string | null };
  onClose: () => void;
}) {
  return (
    <HostedDeleteAccountDialog
      account={account}
      endSession={endAppSession}
      onClose={onClose}
      // liveworkspace.app's Sorry to See You Go page, staging's from a staging app (Work Tracker 1759).
      onDeleted={() => location.assign(goodbyeUrlFor(location.host))}
      appName={app}
      localItems={APP_ITEMS[app].nouns}
      sendCode={sendAppDeletionCode}
      deleteAccount={deleteAppAccount}
      // The account-lifecycle counter, in the app's name, as its editor counts it.
      onDataDeleted={() => trackAppEvent('Session', 'Deleted', 'Account')}
    />
  );
}
