'use client';

// What a person does to an item from the Explorer. Each change shows at once through the overlay (rename,
// hide from Recent, move, Trash, restore, dismiss) and is taken back, with a toast saying why, when
// the index refuses. A copy or an emptied Trash cannot be guessed, so those reload the lists instead. Every
// action is a stable function, so memoised rows keep their props.

import { useMemo } from 'react';
import {
  emptyWholeTrash,
  isApp,
  type App,
  type IndexClient,
  type Item,
} from '@liveworkspace/index-client';
import { fileOf, renamedFile } from '@liveworkspace/files';
import type { ItemOverlay, ItemPatch } from './overlay';
import { failureText } from './errors';
import type { ToastApi } from '../ui/Toasts';
import type { OrganiseTelemetry } from '../types';
import { isolated, quoted } from '../quoted';
import { daysUntilPurge, isTrashExpired, trashDaysWords } from '@liveworkspace/api-schema/trash';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { moveTrashCount, noteTrashCount, trashKeyOfItem } from './trash-count';
import { moveArchiveCount } from './archive-count';
import { moveFilesCount } from '../explorer/space-tabs/space';

/** The move-to-Trash toast: how long it waits there with Pro on (its space's tier, Work Tracker 1582), the plain line
 *  with Pro off or from an index that gave no date. */
export function trashedToast(name: string, purgeAt: number | undefined, now = Date.now()): string {
  if (purgeAt === undefined || !proOn()) return `Moved ${name} to the Trash.`;
  return `Moved ${name} to the Trash for ${trashDaysWords(daysUntilPurge(purgeAt, now))}.`;
}

// Whose Trash an item sits in, as Trash events report it.
const trashOf = (item: { teamId: string | null }) => (item.teamId ? 'Team' : 'Personal');

// The app an event counts for: none for a file, which no app made.
const appOf = (item: Item): App | undefined => (isApp(item.app) ? item.app : undefined);

export type ItemActions = {
  rename: (item: Item, title: string) => Promise<boolean>;
  /** Hide from Recent / Show in Recent: the person's own Recent and Home's Most Used. */
  setHiddenFromRecent: (item: Item, hidden: boolean) => Promise<boolean>;
  /** Moves an item and says where it went with an Undo; `quiet` takes the words instead of the toast (a drop, which
   *  the person watched land: drag.tsx, one-explorer.md "A drop moves quietly"). A refusal is a toast either way. */
  move: (
    item: Item,
    to: { folderId: string | null; teamId: string | null },
    options?: { quiet?: (said: MoveSaid) => void },
  ) => Promise<boolean>;
  /** Move to Archived: out of every list but its space's Archive and Search, closed until brought back. */
  archive: (item: Item) => Promise<boolean>;
  /** Bring Back: an archived file to the top of its own space's Files, open again. */
  bringBack: (item: Item) => Promise<boolean>;
  trash: (item: Item) => Promise<boolean>;
  restore: (item: Item) => Promise<boolean>;
  purge: (item: Item) => Promise<boolean>;
  duplicate: (item: Item, title: string) => Promise<Item | null>;
  dismissShared: (item: Item) => Promise<boolean>;
  /** Empties one Trash: the person's own or a team's, of one app or (`app` null) every app's. */
  emptyTrash: (where: { teamId: string | null }) => Promise<boolean>;
};

/** What a quiet move hands its caller in place of the toast: the item's name and the place's, each isolated, and
 *  whether it can be undone (one moved out of Archived cannot, as its toast offers no Undo). */
export type MoveSaid = { name: string; place: string; undoable: boolean };

// The host's own Trash for an item it handles itself (the plan open in the editor, which must stop saving before it
// goes): its promise settles the action. null lets the Explorer trash it.
export type HostTrash = (item: Item) => Promise<boolean> | null;

// The host's word that an item just went to Archived (an account's, or one kept Offline): true when it took it,
// the item open in its editor, and leaves for the Explorer, which says so on arrival; false keeps the toast here.
export type HostArchived = (item: { id: string; title: string | null }) => boolean;

export function createItemActions({
  client,
  overlay,
  toast,
  reloadLists,
  hostTrash,
  hostArchived,
  onPlaced,
  onRenamed,
  placeName,
  onOrganise,
}: {
  client: IndexClient;
  overlay: ItemOverlay;
  toast: ToastApi;
  reloadLists: () => void;
  hostTrash?: HostTrash;
  hostArchived?: HostArchived;
  // After an item changed place (moved, to the Trash, back, gone): what folders hold has changed.
  onPlaced?: () => void;
  // After the index took a new title.
  onRenamed?: (item: Item, title: string) => void;
  // A place's name for "moved to" ("My Work", a folder's, a team's). Without it, a move says nothing.
  placeName?: (to: { folderId: string | null; teamId: string | null }) => string;
  // Trash and team-library events, once the index took the change (OrganiseTelemetry).
  onOrganise?: OrganiseTelemetry;
}): ItemActions {
  // Every toast names what it acted on.
  const named = (item: Item) => quoted(item.title || 'Untitled');
  // Patch, call, and on a refusal take the patch back and say why. `trash` moves the space's Trash count with it (+1 in,
  // -1 out), so its Trash tab shows or goes at once (data/trash-count.ts).
  async function optimistic(
    item: Item,
    patch: ItemPatch,
    call: () => Promise<unknown>,
    fallback: string,
    trash = 0,
    files = 0,
  ): Promise<boolean> {
    // One that was to go at the next clean-up leaves the Dashboard's count of those too.
    const due =
      item.trashedAt !== null && isTrashExpired(item.trashedAt, Date.now(), item.purgeAt)
        ? { app: item.app }
        : undefined;
    const unmove = trash ? moveTrashCount(client, trashKeyOfItem(item), trash, due) : null;
    // And its Files count the other way (space.ts `moveFilesCount`), so the Files tab's number never goes stale.
    const unfile = moveFilesCount(client, item, files);
    // And its Archive's, for an archived one that goes to the Trash, comes back from it, or leaves for good.
    const unshelve = moveArchiveCount(client, item.teamId, item.archivedAt ? files : 0);
    const undo = overlay.patch(item.id, patch);
    try {
      await call();
      // Taken: the next read of the index stands in for the patch from here on.
      undo.settle();
      if ('folderId' in patch || 'trashedAt' in patch || 'archivedAt' in patch || 'gone' in patch)
        onPlaced?.();
      return true;
    } catch (e) {
      undo();
      unmove?.();
      unfile();
      unshelve();
      toast.error(failureText(e, fallback, named(item)));
      return false;
    }
  }

  // A file's name is its own in its folder, so the index may keep it under another ("Plan (1).pdf"): that one shows.
  const noteNamed = (item: Item, shown: string, answer: { item?: Item } | undefined) => {
    const kept = answer?.item?.title;
    if (!fileOf(item) || !kept || kept === shown) return;
    overlay.patch(item.id, { title: kept }).settle();
  };

  const actions: ItemActions = {
    rename: async (item, title) => {
      const typed = title.trim();
      if (!typed) return true;
      // A file keeps its extension, whatever was typed (files.md "Names").
      const next = fileOf(item) ? renamedFile(typed, item.title) : typed;
      if (next === item.title) return true;
      const ok = await optimistic(
        item,
        { title: next },
        async () => noteNamed(item, next, await client.updateItem(item.id, { title: next })),
        `Couldn’t rename ${named(item)}. Try again.`,
      );
      if (ok) onRenamed?.(item, next);
      return ok;
    },
    setHiddenFromRecent: (item, hidden) =>
      optimistic(
        item,
        { hiddenFromRecent: hidden },
        () => (hidden ? client.hideFromRecent(item.id) : client.showInRecent(item.id)),
        hidden
          ? `Couldn’t hide ${named(item)} from Recent.`
          : `Couldn’t show ${named(item)} in Recent again.`,
      ),
    move: async (item, to, options = {}) => {
      // The index drops the folder when an item changes team; send the team only when it changes. Out of Archived,
      // naming the folder is the move out.
      const input =
        to.teamId === item.teamId
          ? { folderId: to.folderId }
          : { folderId: to.folderId, teamId: to.teamId };
      const from = { folderId: item.folderId, teamId: item.teamId };
      // The Files counts kept for both places move with it (space.ts `moveFilesCount`): out of the root it leaves, into
      // the root it joins, so a team's first file moved in never reads "Files 0".
      const unfrom = moveFilesCount(client, item, -1);
      const unto = moveFilesCount(client, { ...to, archivedAt: null }, 1);
      const unarchive = moveArchiveCount(client, item.teamId, item.archivedAt ? -1 : 0);
      const ok = await optimistic(
        item,
        item.archivedAt
          ? { folderId: to.folderId, teamId: to.teamId, archivedAt: null }
          : { folderId: to.folderId, teamId: to.teamId },
        async () => noteNamed(item, item.title, await client.updateItem(item.id, input)),
        `Couldn’t move ${named(item)}. Try again.`,
      );
      if (!ok) {
        unfrom();
        unto();
        unarchive();
      }
      // Into a team, within or between teams, or out of one to My Work.
      if (ok && (item.teamId || to.teamId)) {
        onOrganise?.(
          item.teamId === null ? 'Team·Added' : to.teamId === null ? 'Team·Removed' : 'Team·Moved',
          null,
          appOf(item),
        );
      }
      // Said with an Undo that moves it back, from Change Folder and the menus; out of Archived, no Undo (back in
      // Archived is Move to Archived again, which would delete nothing new but is the person's own call). A quiet
      // move (a drop) is said by its caller.
      if (ok && placeName && options.quiet) {
        options.quiet({
          name: named(item),
          place: isolated(placeName(to)),
          undoable: !item.archivedAt,
        });
      } else if (ok && placeName && item.archivedAt) {
        toast.show(`Moved ${named(item)} to ${isolated(placeName(to))}.`, { tone: 'success' });
      } else if (ok && placeName) {
        toast.show(`Moved ${named(item)} to ${isolated(placeName(to))}.`, {
          tone: 'success',
          action: {
            label: 'Undo',
            run: () => void actions.move({ ...item, ...to }, from),
          },
        });
      }
      return ok;
    },
    // The top of its own space, by the same move Change Folder makes there.
    bringBack: (item) => actions.move(item, { folderId: null, teamId: item.teamId }),
    archive: async (item) => {
      const unarchive = moveArchiveCount(client, item.teamId, 1);
      const ok = await optimistic(
        item,
        // Archiving deletes everyone's Recent and link rows (one-explorer-contracts.md "Archived").
        {
          archivedAt: Date.now(),
          // It stays in its space (one-explorer-contracts.md "Archived").
          folderId: null,
          hiddenFromRecent: false,
          lastOpenedAt: null,
          hasLinks: false,
        },
        () => client.archiveItem(item.id),
        `Couldn’t move ${named(item)} to Archived. Try again.`,
        0,
        // Out of its space's Files (an item at the root): the count kept for the Files tab follows, as a Trash does.
        -1,
      );
      if (!ok) unarchive();
      // The item open in the editor is closed now: the host leaves for the Explorer, which says it there.
      if (ok && !hostArchived?.(item))
        toast.show(`Moved ${named(item)} to Archived.`, { tone: 'success' });
      return ok;
    },
    trash: async (item) => {
      const hosted = hostTrash?.(item);
      if (hosted) {
        const unmove = moveTrashCount(client, trashKeyOfItem(item), 1);
        const unfile = moveFilesCount(client, item, -1);
        const done = await hosted;
        if (!done) {
          unmove();
          unfile();
          toast.error(`Couldn’t delete ${named(item)}. Try again.`);
        }
        return done;
      }
      let moved: { purgeAt: number } | undefined;
      const ok = await optimistic(
        item,
        { trashedAt: Date.now(), trashReason: 'deleted' },
        async () => {
          moved = await client.deleteItem(item.id);
        },
        `Couldn’t delete ${named(item)}. Try again.`,
        1,
        -1,
      );
      if (ok) {
        toast.show(trashedToast(named(item), moved?.purgeAt), {
          action: { label: 'Undo', run: () => void actions.restore(item) },
        });
      }
      return ok;
    },
    restore: async (item) => {
      const ok = await optimistic(
        item,
        { trashedAt: null, trashReason: null },
        async () => noteNamed(item, item.title, await client.restoreItem(item.id)),
        `Couldn’t restore ${named(item)}. It is still in the Trash.`,
        -1,
        1,
      );
      if (ok) onOrganise?.('Trash·Restored', trashOf(item), appOf(item));
      if (ok) toast.show(`${named(item)} restored.`, { tone: 'success' });
      return ok;
    },
    purge: async (item) => {
      const ok = await optimistic(
        item,
        { gone: true },
        () => client.deleteItem(item.id, { permanent: true }),
        `Couldn’t delete ${named(item)}. Try again.`,
        // Delete Forever from the Trash takes one out of it; from anywhere else (a live item) it was never in.
        item.trashedAt ? -1 : 0,
        // A live item deleted for good leaves Files; one in the Trash had left already.
        item.trashedAt ? 0 : -1,
      );
      if (ok) {
        onOrganise?.('Trash·Deleted', trashOf(item), appOf(item));
        toast.show(`${named(item)} deleted for good.`);
      }
      return ok;
    },
    duplicate: async (item, title) => {
      try {
        const { item: copy } = await client.copyItem(
          item.id,
          // A file's copy is numbered by the index ("Plan (1).pdf"), as a taken name is.
          fileOf(item) ? {} : { title },
          sharedAccess(item),
        );
        reloadLists();
        toast.show(`Made ${quoted(copy.title)}.`, { tone: 'success' });
        return copy;
      } catch (e) {
        toast.error(failureText(e, `Couldn’t duplicate ${named(item)}. Try again.`, named(item)));
        return null;
      }
    },
    dismissShared: async (item) => {
      const ok = await optimistic(
        item,
        { gone: true },
        () => client.removeShared(item.id),
        `Couldn’t remove ${named(item)} from Shared With Me.`,
      );
      // The Shared With Me row's count is a read of the Shared list (useSharedCount), taken again when the lists
      // reload: without it the row kept counting what was just dismissed.
      if (ok) reloadLists();
      return ok;
    },
    emptyTrash: async ({ teamId }) => {
      try {
        const query: { team?: string } = {};
        if (teamId) query.team = teamId;
        // The index purges a batch a call: asked again while one comes back full, so a big Trash empties too.
        const { purged } = await emptyWholeTrash(client.emptyTrash, query);
        noteTrashCount(client, teamId ?? '', 0);
        onOrganise?.('Trash·Cleared', teamId ? 'Team' : 'Personal');
        reloadLists();
        toast.show(purged === 1 ? 'Deleted 1 item for good.' : `Deleted ${purged} items for good.`);
        return true;
      } catch (e) {
        // A big Trash goes a batch a call: some may be gone, so the list and its count are read again.
        reloadLists();
        toast.error(failureText(e, 'Couldn’t empty the Trash. Try again.'));
        return false;
      }
    },
  };
  return actions;
}

function sharedAccess(item: Item) {
  return item.sharedVia ? { code: item.sharedVia } : null;
}

export function useItemActions(deps: Parameters<typeof createItemActions>[0]): ItemActions {
  const {
    client,
    overlay,
    toast,
    reloadLists,
    hostTrash,
    hostArchived,
    onPlaced,
    onRenamed,
    placeName,
    onOrganise,
  } = deps;
  return useMemo(
    () =>
      createItemActions({
        client,
        overlay,
        toast,
        reloadLists,
        hostTrash,
        hostArchived,
        onPlaced,
        onRenamed,
        placeName,
        onOrganise,
      }),
    [
      client,
      overlay,
      toast,
      reloadLists,
      hostTrash,
      hostArchived,
      onPlaced,
      onRenamed,
      placeName,
      onOrganise,
    ],
  );
}
