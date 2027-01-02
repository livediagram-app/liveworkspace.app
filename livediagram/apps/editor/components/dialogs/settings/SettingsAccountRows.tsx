'use client';

import dynamic from 'next/dynamic';
import { createDeleteAccountRow } from '@liveworkspace/workbench/components/dialogs/settings/SettingsAccountRows';
import { SettingsIdentityRow as SharedSettingsIdentityRow } from '@liveworkspace/workbench/components/dialogs/settings/SettingsIdentityRow';
import type { SettingsIdentityRowSpec } from './settings-catalogue';

// The account rows (docs/specs/014-identity/profile-and-email-notifications.md): the shared ones, with this editor's words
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

// Identity: the shared card, its avatar the session's own Google picture, as the header's account control draws it.
export function SettingsIdentityRow({ row }: { row: SettingsIdentityRowSpec }) {
  return <SharedSettingsIdentityRow row={row} things="canvases" />;
}
