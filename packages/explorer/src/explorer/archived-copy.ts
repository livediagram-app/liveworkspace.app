// What an archived document says when someone tries to open it (one-explorer.md "Archived"): the Explorer's dialog,
// for an account's document and one kept only in this browser alike.

import { quoted } from '../quoted';

export function archivedCopy(
  title: string,
  kind: string,
  // One kept in this browser alone goes back by Change Folder: Offline, or a place in the account.
  local = false,
): { title: string; message: string; confirmLabel: string; cancelLabel: string } {
  return {
    title: `${quoted(title || 'Untitled')} is archived`,
    message: local
      ? `An archived ${kind} can't be opened or edited. Move it out of Archived with Change Folder to work on it again.`
      : `An archived ${kind} can't be opened or edited. Bring it back to its space's Files to work on it again.`,
    confirmLabel: local ? 'Change Folder' : 'Bring Back',
    cancelLabel: 'Cancel',
  };
}
