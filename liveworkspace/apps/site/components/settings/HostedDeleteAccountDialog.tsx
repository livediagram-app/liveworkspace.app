'use client';

// The editors' Delete Account dialog (@liveworkspace/workbench DeleteAccountDialog), unchanged, over a page of this
// site: the person it reads from the `DeferredAuthContext` an editor's auth bridge would publish, here the account
// the Settings panel was opened for. Its two hosts bind the rest (liveworkspace/docs/specs/010-site/site.md
// "Settings", "Your Account"): an app's address, asking the app's api with the app's token (AppDeleteAccountDialog,
// Work Tracker 1228), and liveworkspace.app itself, asking the account API over the site's session
// (SiteDeleteAccountDialog, Work Tracker 1758).

import { useMemo } from 'react';
import {
  DeleteAccountDialog,
  type DeleteAccountDialogProps,
} from '@liveworkspace/workbench/components/dialogs/DeleteAccountDialog';
import {
  DEFERRED_AUTH_DEFAULT,
  DeferredAuthContext,
  type DeferredAuthState,
} from '@liveworkspace/workbench/components/providers/deferred-auth';

export interface HostedDeleteAccountDialogProps extends Omit<DeleteAccountDialogProps, 'open'> {
  // The account: its address is what the dialog asks for typed, as the editor's does.
  account: { id: string; email: string | null };
  // Ends the page's session once the account is gone; throwing has the dialog say "Sign out to finish".
  endSession: () => Promise<void>;
}

export function HostedDeleteAccountDialog({
  account,
  endSession,
  ...dialog
}: HostedDeleteAccountDialogProps) {
  const auth = useMemo<DeferredAuthState>(
    () => ({
      ...DEFERRED_AUTH_DEFAULT,
      authLoaded: true,
      isSignedIn: true,
      userId: account.id,
      user: {
        id: account.id,
        firstName: null,
        lastName: null,
        fullName: null,
        username: null,
        email: account.email,
        createdAt: null,
      },
      deleteAccount: endSession,
    }),
    [account.id, account.email, endSession],
  );
  return (
    <DeferredAuthContext.Provider value={auth}>
      <DeleteAccountDialog open {...dialog} />
    </DeferredAuthContext.Provider>
  );
}
