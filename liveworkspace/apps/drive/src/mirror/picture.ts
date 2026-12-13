// The person's picture as a pass reads it (liveworkspace/docs/specs/005-drive/drive.md "Cadence", "The picture"): the
// last one read is kept in the object's SQLite, and most passes read only what changed since (the live items whose
// updatedAt moved, every folder, the whole Trash) and merge it over the kept one. A move leaves an item's updatedAt
// alone, and an item deleted straight from the live list leaves no trace, so the index's signal names those items
// (the store's rechecks) and the read takes each in on its own, as it does an item out of the Trash. A whole read
// still comes at least every DRIVE_PICTURE_FULL_MS (a save whose push came late), and at once whenever the kept
// picture can't be trusted: none kept, Check now or a fresh root (`full`), the mirror's own write to the index or a
// signal asking for one (stale), a folder gone from under a kept item, or too many items out of the Trash or named
// to read one by one. A whole read goes page by page, at most drivePicturePagesPerPass pages a pass,
// each page staged in the store as it lands, so a library too large for one pass finishes over several ("A whole
// read over several passes"); a half-read picture is never used.

import {
  DRIVE_PASS_SUBREQUEST_BUDGET,
  type MirrorItem,
  type MirrorTrashed,
} from '@liveworkspace/drive';
import { PICTURE_LISTS, type Picture, type PersonIndex } from '../index-api';
import { BudgetSpent } from './meter';
import type { KeptPicture, MirrorStore, PictureRead, PictureRecheck, PictureState } from './store';

const MINUTE = 60_000;
/** The longest a pass goes on reading only what changed before it reads the whole picture again. */
export const DRIVE_PICTURE_FULL_MS = 10 * MINUTE;
/** How far before the last read a read of what changed looks: a summary push that arrives a little late. */
export const DRIVE_PICTURE_SLACK_MS = 5 * MINUTE;
/** Items read on their own in one read (out of the Trash since the last, or named by a signal); more is a whole read. */
export const DRIVE_PICTURE_RECHECKS_MAX = 10;
/** The most pages of a whole read one pass reads: a quarter of its subrequest budget (200 of 800), the rest left for
 *  the gate, inbound and outbound once the read is in. */
export const drivePicturePagesPerPass = (budget: number = DRIVE_PASS_SUBREQUEST_BUDGET): number =>
  Math.max(1, Math.floor(budget / 4));

/** `index` with `picture()` reading what changed when it can, and every write marking the kept picture stale. */
export function pictureIndex(
  index: PersonIndex,
  store: MirrorStore,
  now: () => number,
  pagesPerPass: number = drivePicturePagesPerPass(),
): PersonIndex {
  // What is left of this pass's pages for whole reads (one pictureIndex per pass or call to the object).
  const allowance = { left: pagesPerPass };
  // Any write the mirror makes to the index: the next read is whole, as a write may be a move it cannot see. Marked
  // once until the next read (a pass applying hundreds of Drive-side changes writes the mark once).
  let marked = false;
  const stale =
    <A extends unknown[], R>(write: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      if (!marked) store.stalePicture();
      marked = true;
      return write(...args);
    };
  return {
    ...index,
    picture: async (options) => {
      const picture = await readPicture(index, store, now, options?.full === true, allowance);
      marked = false;
      return picture;
    },
    renameItem: stale(index.renameItem),
    moveItem: stale(index.moveItem),
    trashItem: stale(index.trashItem),
    restoreItem: stale(index.restoreItem),
    purgeItem: stale(index.purgeItem),
    createFolder: stale(index.createFolder),
    renameFolder: stale(index.renameFolder),
    moveFolder: stale(index.moveFolder),
    deleteFolder: stale(index.deleteFolder),
  };
}

async function readPicture(
  index: PersonIndex,
  store: MirrorStore,
  now: () => number,
  full: boolean,
  allowance: { left: number },
): Promise<Picture> {
  // The moment before the read: anything changed during it is at or after this, so the next read sees it.
  const at = now();
  const state = store.pictureState();
  // A whole read in progress goes on first: what changed can't be merged over a picture still being read.
  const reading = store.pictureRead();
  if (!reading && !full && state && state.fullAt > 0 && at - state.fullAt < DRIVE_PICTURE_FULL_MS) {
    const kept = store.keptPicture();
    const named = store.pictureRechecks();
    const merged = await readChanged(index, kept, state, named);
    if (merged) {
      store.keepPicture(merged, { readAt: at, fullAt: state.fullAt }, kept);
      store.dropPictureRechecks(named);
      return merged;
    }
  }
  const read = reading ?? store.startPictureRead(at);
  const picture = await readWhole(index, store, read, allowance);
  const began = read.startedAt;
  store.keepPicture(picture, { readAt: began, fullAt: began });
  store.endPictureRead();
  if (!reading) return picture;
  // Read over several passes, so not one moment's picture: brought up to what changed since it began. The lists page
  // by a key a move or a delete leaves alone, so an item that stayed was read; one made, saved, trashed or restored
  // meanwhile is in what changed, and one moved or deleted for good meanwhile was named since it began.
  const kept = store.keptPicture();
  const named = store.pictureRechecks();
  const merged = await readChanged(index, kept, { readAt: began, fullAt: began }, named);
  if (!merged) {
    // Can't be trusted (too many out of the Trash, a folder gone): read whole again, from the next pass.
    store.stalePicture();
    throw new BudgetSpent();
  }
  store.keepPicture(merged, { readAt: at, fullAt: began }, kept);
  store.dropPictureRechecks(named);
  return merged;
}

// Every page of the three lists from where `read` stands, a round of one page of each unfinished list at a time,
// each page staged as it lands. Throws BudgetSpent once this pass's pages are spent with pages still to read (the
// next pass goes on from the cursors), or when the read was dropped meanwhile (a write to the index: it starts again).
async function readWhole(
  index: PersonIndex,
  store: MirrorStore,
  read: PictureRead,
  allowance: { left: number },
): Promise<Picture> {
  for (;;) {
    const open = PICTURE_LISTS.filter((list) => !read.lists[list].done);
    if (open.length === 0) return store.stagedPicture();
    if (allowance.left <= 0) throw new BudgetSpent();
    const round = open.slice(0, allowance.left);
    allowance.left -= round.length;
    const pages = await Promise.all(
      round.map((list) => index.picturePage(list, read.lists[list].cursor)),
    );
    round.forEach((list, i) => {
      const { picture, nextCursor } = pages[i]!;
      if (!store.addPicturePage(read.startedAt, list, picture[list], nextCursor))
        throw new BudgetSpent();
      read.lists[list] = { cursor: nextCursor, done: nextCursor === null };
    });
  }
}

// The kept picture brought up to date from what changed and the items `named` (moved or deleted for good, which
// what changed can't show), or null when that can't be trusted (a whole read instead).
async function readChanged(
  index: PersonIndex,
  kept: KeptPicture,
  state: PictureState,
  named: readonly PictureRecheck[],
): Promise<Picture | null> {
  const changed = await index.changedSince(Math.max(0, state.readAt - DRIVE_PICTURE_SLACK_MS));
  const items = new Map<string, MirrorItem>(kept.items);
  for (const item of changed.items) items.set(item.id, item);
  const trash = new Map<string, MirrorTrashed>(changed.trash.map((t) => [t.id, t]));
  // In the Trash now: not live (a trash leaves updatedAt alone, so the Trash says so, not the changed items).
  for (const id of trash.keys()) items.delete(id);
  // Out of the Trash since: restored (live again, its updatedAt where it was) or deleted for good.
  const left = [...kept.trash.keys()].filter((id) => !trash.has(id) && !items.has(id));
  // Moved (between folders, into or out of a team) or deleted for good while live: read on their own, unless what
  // changed already brought them (saved or renamed too, or in the Trash now).
  const changedIds = new Set(changed.items.map((i) => i.id));
  const leftIds = new Set(left);
  const moved = named
    .map((n) => n.id)
    .filter((id) => !changedIds.has(id) && !trash.has(id) && !leftIds.has(id));
  if (left.length + moved.length > DRIVE_PICTURE_RECHECKS_MAX) return null;
  for (const id of [...left, ...moved]) {
    const item = await index.readItem(id);
    // Live and theirs: where it is now. Else gone from their own work (deleted for good, or a team's now).
    if (item) items.set(id, item);
    else items.delete(id);
  }
  // A folder deleted moves its items up without touching them: a kept item in a folder now gone needs a whole read.
  const folders = new Set(changed.folders.map((f) => f.id));
  for (const item of items.values()) {
    if (item.folderId !== null && !folders.has(item.folderId)) return null;
  }
  return { items: [...items.values()], folders: changed.folders, trash: changed.trash };
}
