'use client';

// Where a synced Offline item goes, and putting it there (liveworkspace/docs/specs/004-index/one-explorer.md "Sync keeps
// its place"): the editor's panel (SyncLocalDialog.tsx) and the apps' action page (@liveworkspace/workbench's
// OfflineActionPage) both sync through these, so the two can't drift. The action page loads this alone: nothing here may
// import the Explorer's screens.

import { useEffect, useState } from 'react';
import type { Folder, IndexClient, Item } from '@liveworkspace/index-client';
import { LIST_LIMIT_MAX } from '@liveworkspace/index-client/constants';
import { isOwnSpace, spacesHere } from '@liveworkspace/ui/own-space';

/** How long a Sync waits for the account's folders before it offers the top of the person's own space instead. */
export const FOLDERS_WAIT_MS = 8_000;

/** Where a synced item goes: a folder (null: the space's top) of a space (null: the person's own). */
export type SyncPlace = { folderId: string | null; teamId: string | null };

/** The account's folders as they load. */
export type FoldersRead = { folders: readonly Folder[]; loading: boolean; error: boolean };

/** A place offered. `folder`: the folder found by its name. `unread`: the folders couldn't be read, so its own may be
 *  there after all. */
export type OfferedPlace = { place: SyncPlace; folder: Folder | null; unread: boolean };

// Folders past this many pages are not loaded (100,000 folders); a guard, not a limit anyone meets.
const MAX_PAGES = 500;

/** Every folder the index lists for `team` (`personal`: the person's own space; none: every space of theirs). */
export async function listAllFolders(
  client: Pick<IndexClient, 'listFolders'>,
  signal: AbortSignal,
  team?: string,
): Promise<Folder[]> {
  const all: Folder[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await client.listFolders(
      { limit: LIST_LIMIT_MAX, cursor, ...(team ? { team } : {}) },
      { signal },
    );
    all.push(...res.folders);
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }
  return all;
}

/** The folder of the same name in the person's own space, ignoring case: the shallowest, then the first by name. The
 *  index answers their own space's folders with no space, or with its id where their token is older than the space. */
export function sameNameFolder(
  folders: readonly Folder[],
  name: string | null | undefined,
): Folder | null {
  const wanted = name?.trim().toLocaleLowerCase();
  if (!wanted) return null;
  const here = spacesHere();
  const mine = folders.filter((f) => isOwnSpace(here, f.teamId));
  const byId = new Map(mine.map((f) => [f.id, f]));
  const depth = (f: Folder) => {
    let d = 0;
    const seen = new Set<string>();
    for (let at = f.parentId; at && !seen.has(at); at = byId.get(at)?.parentId ?? null) {
      seen.add(at);
      d += 1;
    }
    return d;
  };
  const found = mine
    .filter((f) => f.name.trim().toLocaleLowerCase() === wanted)
    .sort((a, b) => depth(a) - depth(b) || a.name.localeCompare(b.name));
  return found[0] ?? null;
}

/** Where the item goes: null while the folders are still coming. Once it has been offered it never changes under the
 *  person, whatever loads later. `to` is a place the person chose, or the item's local folder, by its name. */
export function useOfferedPlace(
  to: SyncPlace | { named: string },
  folders: FoldersRead,
): OfferedPlace | null {
  const [offered, setOffered] = useState<OfferedPlace | null>(
    'named' in to ? null : { place: to, folder: null, unread: false },
  );
  const [waited, setWaited] = useState(false);
  const waiting = offered === null;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaited(true), FOLDERS_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  if (offered === null && 'named' in to && (!folders.loading || waited)) {
    const folder = sameNameFolder(folders.folders, to.named);
    const found = {
      place: { teamId: null, folderId: folder?.id ?? null },
      folder,
      unread: !folder && (folders.loading || folders.error),
    };
    setOffered(found);
    return found;
  }
  return offered;
}

export type PlaceCalls = {
  getItem: (id: string) => Promise<{ item: Item }>;
  /** Moves it; false, or a throw, when it couldn't. */
  move: (item: Item, to: SyncPlace) => Promise<boolean>;
};

/** Puts an item that is in the account where it was offered: read back from the index, and moved only when it isn't
 *  there already. False when it couldn't be, the item then wherever the sync left it, in the person's own space. */
export async function putInPlace(
  id: string,
  place: SyncPlace,
  { getItem, move }: PlaceCalls,
): Promise<boolean> {
  try {
    const { item } = await getItem(id);
    const here = spacesHere();
    // The own space goes by no space and by its id: a move within it names neither.
    const stays =
      item.teamId === place.teamId ||
      (isOwnSpace(here, item.teamId) && isOwnSpace(here, place.teamId));
    if (stays && item.folderId === place.folderId) return true;
    return await move(item, stays ? { ...place, teamId: item.teamId } : place);
  } catch {
    return false;
  }
}

/** Syncs an item, then puts it where it was offered. Rejects when the sync did, nothing moved; false when it synced
 *  but couldn't be put there (`putInPlace` alone tries that again: the sync is done). */
export async function syncIntoPlace(
  sync: () => Promise<unknown> | void,
  id: string,
  place: SyncPlace,
  calls: PlaceCalls,
): Promise<boolean> {
  await sync();
  return putInPlace(id, place, calls);
}
