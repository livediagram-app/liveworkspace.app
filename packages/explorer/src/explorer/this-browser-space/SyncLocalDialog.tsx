'use client';

// Sync for one Offline item that lands in a place (liveworkspace/docs/specs/004-index/one-explorer.md "Sync keeps its
// place"): it names where the item will go, then syncs it and moves it there, or notes the place for after the editor
// has synced it. The place is one the person chose, or the account folder named like the item's local one. That folder
// is looked for once the account's folders are in, so a quick press on a slow connection still finds it.
import { ConfirmDialog } from '@liveworkspace/ui';
import { showsATeam, teamWillSee } from '../../dialogs/shows-a-team';
import { quoted } from '../../quoted';
import { syncIntoPlace, useOfferedPlace, type SyncPlace } from '../../sync-into-place';
import { noteSyncPlace, setThisBrowserArchived } from '../../this-browser';
import { useExplorer, type DialogTarget } from '../context';
import { useHostExtras } from '../host';

type SyncTarget = Extract<DialogTarget, { kind: 'sync-local' }>;

export function SyncLocalDialog({ dialog }: { dialog: SyncTarget }) {
  const ctx = useExplorer();
  const { thisBrowser } = useHostExtras();
  const { item, to } = dialog;
  const offered = useOfferedPlace(to, ctx.folders);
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
    // A person's file is told who will read it there.
    const shown = showsATeam({ app: ctx.app, teamId: null }, { teamId: place.teamId ?? null })
      ? ` ${teamWillSee(item.title || 'Untitled', name, null)}`
      : '';
    const said = unread
      ? `${kept} Your folders couldn’t be loaded, so it can’t be matched to one.`
      : kept;
    if (sync)
      return `${said} To go into ${name} it moves to your account first, and then it’s on every device you sign in on.${shown}`;
    return place.folderId || place.teamId
      ? `${said} To go into ${name} it moves to your account first: it opens in the editor to sync, and it goes into ${name} the next time you’re here.${shown}`
      : `${said} It opens in the editor to sync, and goes into ${name} in your account.${shown}`;
  };

  const go = (place: SyncPlace) => {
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
    void syncIntoPlace(() => sync(item), item.id, place, {
      getItem: ctx.client.getItem,
      move: ctx.actions.move,
    })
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
