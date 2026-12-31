'use client';

// Sync for one Offline item that lands in a place (liveworkspace/docs/specs/004-index/one-explorer.md "Sync keeps its
// place"): it names where the item will go, then syncs it and moves it there, or notes the place for after the editor
// has synced it. The place is one the person chose, or the account folder named like the item's local one. That folder
// is looked for once the account's folders are in, so a quick press on a slow connection still finds it.
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@liveworkspace/ui';
import { quoted } from '../../quoted';
import { noteSyncPlace, setThisBrowserArchived } from '../../this-browser';
import { useExplorer, type DialogTarget } from '../context';
import { useHostExtras } from '../host';
import { sameNameFolder } from './space';

/** How long the dialog waits for the account's folders before it offers the top of My Work instead. */
export const FOLDERS_WAIT_MS = 8_000;

type SyncTarget = Extract<DialogTarget, { kind: 'sync-local' }>;
type Place = { folderId: string | null; teamId: string | null };

/** Where the item goes: null while the folders are still coming. Once it has been offered it never changes under the person, whatever
 *  loads later. `unread`: the folders couldn't be read, so its own may be there after all. */
function useOffered(to: SyncTarget['to']): { place: Place; unread: boolean } | null {
  const { folders } = useExplorer();
  const [offered, setOffered] = useState<{ place: Place; unread: boolean } | null>(
    'named' in to ? null : { place: to, unread: false },
  );
  const [waited, setWaited] = useState(false);
  const waiting = offered === null;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaited(true), FOLDERS_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  if (offered === null && 'named' in to && (!folders.loading || waited)) {
    const match = sameNameFolder(folders.folders, to.named);
    const found = {
      place: { teamId: null, folderId: match?.id ?? null },
      unread: !match && (folders.loading || folders.error),
    };
    setOffered(found);
    return found;
  }
  return offered;
}

export function SyncLocalDialog({ dialog }: { dialog: SyncTarget }) {
  const ctx = useExplorer();
  const { thisBrowser } = useHostExtras();
  const { item, to } = dialog;
  const offered = useOffered(to);
  const sync = thisBrowser?.sync;
  const syncHref = thisBrowser?.syncHref?.(item);
  if (!sync && !syncHref) return null;
  const close = () => ctx.openDialog(null);

  const message = () => {
    const kept = 'It’s kept only in this browser.';
    if (!offered)
      return `${kept} Finding ${'named' in to ? to.named : 'its folder'} in your account…`;
    const { place, unread } = offered;
    const name = place.folderId
      ? (ctx.folders.byId.get(place.folderId)?.name ?? 'the folder')
      : place.teamId
        ? (ctx.teamName(place.teamId) ?? 'the team')
        : ctx.spaceName(null);
    const said = unread
      ? `${kept} Your folders couldn’t be loaded, so it can’t go into its own there.`
      : kept;
    if (sync)
      return `${said} To go into ${name} it moves to your account first, and then it’s on every device you sign in on.`;
    return place.folderId || place.teamId
      ? `${said} To go into ${name} it moves to your account first: it opens in the editor to sync, and it goes into ${name} the next time you’re here.`
      : `${said} It opens in the editor to sync, and goes into ${name} in your account.`;
  };

  const go = (place: Place) => {
    close();
    // Out of Archived first: the editor opens it to sync, and it opens no archived one.
    if (dialog.archived) setThisBrowserArchived(ctx.app, item.id, null);
    if (!sync) {
      // Where it should land, for the next Explorer here to move it once the index has it (useSyncPlaces).
      noteSyncPlace(ctx.app, item.id, place);
      window.location.assign(syncHref!);
      return;
    }
    // In place (the editor's panel): once it's in the account, under the same id, it moves where it was dropped.
    void Promise.resolve(sync(item))
      .then(() => ctx.client.getItem(item.id))
      .then(({ item: synced }) =>
        synced.folderId === place.folderId && synced.teamId === place.teamId
          ? true
          : ctx.actions.move(synced, place),
      )
      .catch(() => false)
      .finally(ctx.reloadLists);
  };

  return (
    <ConfirmDialog
      open
      title={`Sync ${quoted(item.title || 'Untitled')} to your account?`}
      message={message()}
      confirmLabel={sync ? 'Sync and Move' : `Sync ${ctx.kind.one}`}
      busy={!offered}
      other={
        offered?.unread
          ? {
              label: 'Choose Folder',
              onSelect: () => ctx.openDialog({ kind: 'move-local-item', item }),
            }
          : undefined
      }
      onCancel={close}
      onConfirm={() => offered && go(offered.place)}
    />
  );
}
