'use client';

import { Button } from '@liveworkspace/ui';
import { resetSettingsBlob, type SettingsBlob } from '@liveworkspace/settings';
import {
  resetAccountSettings,
  resetBrowserSettings,
  ResetSettingsRow,
  SettingsRowShell,
  type SettingsRequest,
} from '@liveworkspace/settings-ui';
import { goodbyeUrlFor } from '@liveworkspace/sites';
import { useState, type ComponentProps, type ComponentType } from 'react';
import { useDeferredAuth } from '../../providers/deferred-auth';
import { SettingsSignInLink } from './SettingsSignInLink';

// The account rows, moved here from the Explorer's /explorer/profile page
// (each product's docs/specs/014-identity/profile-and-email-notifications.md) when that page was retired: everything it
// held now lives in Settings, so a second account home was a second place to look. Each editor's SettingsAccountRows.tsx
// binds its own dialog, which it loads on first click: almost nobody deletes.

type RowShell = ComponentProps<typeof SettingsRowShell>['row'];
type DeleteAccountDialogComponent = ComponentType<{
  open: boolean;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}>;

// Reset All Settings, directly above Delete Account (each product's docs/specs/007-editor/user-preferences.md; the row is the shared
// one, @liveworkspace/settings-ui ResetSettingsRow). With an account, one request resets every app's settings on it
// (liveworkspace/docs/specs/003-accounts/accounts.md "Resetting every setting"); either way this editor's own copy then
// goes back to its defaults through the same change every row makes: no stored value is what a default means, so the
// change is the keys dropped (all but RESET_KEEPS), written and synced as any change is.
export function SettingsResetSettingsRow<P extends object>({
  row,
  settings,
  onChange,
  accountRequest,
}: {
  row: RowShell;
  settings: P;
  onChange: (next: P) => void;
  accountRequest: SettingsRequest | null;
}) {
  const reset = () => {
    const apply = () =>
      // Fewer of the same keys: still this editor's preferences, every one of which may be unset.
      onChange(resetSettingsBlob(settings as SettingsBlob) as P);
    return accountRequest
      ? resetAccountSettings(accountRequest, apply)
      : resetBrowserSettings(apply);
  };
  return (
    <ResetSettingsRow row={row} reach={accountRequest ? 'account' : 'browser'} reset={reset} />
  );
}

// Delete account. Signed-in only, and not because of the UI: the api's
// DELETE /api/account is signed-in only by design (each product's docs/specs/014-identity/profile-and-email-notifications.md), since the whole
// point is wiping data bound to a VERIFIED identity. A guest's owner id is an
// unverified header, so honouring it would let anyone wipe anyone's items.
// The row still renders for guests, saying why, rather than vanishing, so the
// answer to "can I delete my data?" is in the panel either way.
export const DELETE_ACCOUNT_SIGNED_IN =
  'Permanently deletes your liveworkspace account and everything that is only yours. A space with other people in it carries on without you.';
export const DELETE_ACCOUNT_GUEST =
  'Available once you sign in: a guest browser has no verified account to delete.';

export function createDeleteAccountRow(DeleteAccountDialog: DeleteAccountDialogComponent) {
  return function SettingsDeleteAccountRow({ row }: { row: RowShell }) {
    const { authLoaded, isSignedIn, user, signOut } = useDeferredAuth();
    const signedIn = Boolean(authLoaded && isSignedIn && user);
    const [open, setOpen] = useState(false);

    // One row, the button beside the label and what it does under it.
    const described = {
      ...row,
      description: signedIn ? DELETE_ACCOUNT_SIGNED_IN : DELETE_ACCOUNT_GUEST,
    };

    return (
      <SettingsRowShell
        row={described}
        control={
          signedIn ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setOpen(true)}
              className="shrink-0"
            >
              Delete Account
            </Button>
          ) : (
            // A guest is offered the way in, beside the label.
            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
              <SettingsSignInLink />
            </span>
          )
        }
      >
        {open ? (
          <DeleteAccountDialog
            open={open}
            onClose={() => setOpen(false)}
            onDeleted={async () => {
              // The data delete already completed inside the dialog; sign out to clear client state and land on
              // liveworkspace.app's Sorry to See You Go page (Work Tracker 1759).
              await signOut({
                redirectUrl: goodbyeUrlFor(window.location.host),
                accountClosed: true,
              });
            }}
          />
        ) : null}
      </SettingsRowShell>
    );
  };
}
