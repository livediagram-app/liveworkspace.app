'use client';

import dynamic from 'next/dynamic';
import { createDeleteAccountRow } from '@liveworkspace/workbench/components/dialogs/settings/SettingsAccountRows';
import { SettingsIdentityRow as SharedSettingsIdentityRow } from '@liveworkspace/workbench/components/dialogs/settings/SettingsIdentityRow';
import { useOwnPicture } from '@liveworkspace/workbench/lib/own-picture';
import type { SettingsIdentityRowSpec } from './settings-catalogue';

// liveknowledge's account rows (docs/specs/014-identity/profile-and-email-notifications.md): the shared ones, with this editor's words
// and its own Delete Account dialog.
export {
  DELETE_ACCOUNT_GUEST,
  DELETE_ACCOUNT_SIGNED_IN,
  SettingsResetSettingsRow,
} from '@liveworkspace/workbench/components/dialogs/settings/SettingsAccountRows';

// Lazy: almost nobody deletes, so it only loads on first click.
export const SettingsDeleteAccountRow = createDeleteAccountRow(
  dynamic(
    () => import('@/components/dialogs/DeleteAccountDialog').then((m) => m.DeleteAccountDialog),
    { ssr: false },
  ),
);

// Identity: the shared card, its avatar your own Google picture from the own-picture store, as the header's account
// control draws it, whatever Show My Google Picture says.
export function SettingsIdentityRow({ row }: { row: SettingsIdentityRowSpec }) {
  const { picture } = useOwnPicture();
  return <SharedSettingsIdentityRow row={row} things="documents" picture={picture} />;
}
