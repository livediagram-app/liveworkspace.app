// Where the person's work stands with Google Drive, as the Explorer draws it (liveworkspace/docs/specs/005-drive/drive.md
// "The Explorer shows each item's sync", "The Explorer's sync indicator"): one state, read by every item's mark, the
// bottom bar's sync icon and My Work's Sync Enabled pill. Pure, so each rule is tested on its own; useDriveMarks.ts reads
// the service into it.
//
// The service answers what it knows: a mark per row it holds, what its next pass will write as of the last picture it
// read, and when that pass is due. The Explorer adds what only it can know yet: an own item it holds that the service
// has no mark for (just made), or whose updatedAt is past the one its mark says was last uploaded (saved since). Those
// are "seen" here (DriveSeen) as their marks draw, so the sync icon's list holds them too, without a request per item.

import type { Item } from '@liveworkspace/index-client';
import type {
  DriveMarkState,
  DriveMarksAnswer,
  DrivePendingChange,
  DrivePendingItem,
  DriveStatus,
} from '@liveworkspace/drive';

export type DriveMark = DriveMarksAnswer['marks'][number];

/** The Explorer's whole view of the person's mirror. */
export type DriveSyncState = {
  // Connected: marks, the bottom bar's sync icon and My Work's pill show. False for someone not connected (or not yet known).
  on: boolean;
  // By item or folder id.
  byId: ReadonlyMap<string, DriveMark>;
  // Google refused the stored grant: the banner offers Reconnect.
  needsReconnect: boolean;
  // Paused because My Work is on Free (drive.md "Pro"): nothing goes up until it is on Pro again.
  paused: boolean;
  status: DriveStatus | null;
  syncing: boolean;
  nextPassAt: number | null;
  lastSyncedAt: number | null;
  // What the service's next pass will write (at most DRIVE_PENDING_LISTED_MAX), and how many in all.
  pending: readonly DrivePendingItem[];
  pendingTotal: number;
};

export const DRIVE_OFF: DriveSyncState = {
  on: false,
  byId: new Map(),
  needsReconnect: false,
  paused: false,
  status: null,
  syncing: false,
  nextPassAt: null,
  lastSyncedAt: null,
  pending: [],
  pendingTotal: 0,
};

/** An own item the Explorer saw on its way to Drive before the service listed it. */
export type DriveSeenItem = DrivePendingItem & { updatedAt: number; seenAt: number };
/** What a mark knows of a seen item; the store stamps when. */
export type DriveSeenNote = Omit<DriveSeenItem, 'seenAt'>;

/** Whether the mirror takes this item: the person's own, live, in no team, reached as its owner (not through a link),
 *  and not archived. The service holds the last word; this only decides what the Explorer may add before it speaks. */
export function mirrorsItem(item: Item, viewerId: string | null): boolean {
  return (
    viewerId !== null &&
    item.ownerId === viewerId &&
    item.teamId === null &&
    item.trashedAt === null &&
    !item.sharedVia &&
    !item.archivedAt
  );
}

// The service reads the person's whole work at least every 10 minutes (DRIVE_PICTURE_FULL_MS), so a pass this long
// after an item's last change has seen it.
export const DRIVE_UNMARKED_GRACE_MS = 10 * 60_000;

export type ItemDriveState = {
  state: DriveMarkState;
  // Set when the Explorer, not the service, knows the item is on its way (new, or saved since its last upload).
  seen: DriveSeenNote | null;
};

/** An item's mark, or null for none (not connected, an item Drive doesn't mirror, or one with a notice). */
export function itemDriveState(
  item: Item,
  sync: DriveSyncState,
  viewerId: string | null,
): ItemDriveState | null {
  // Paused on Free: nothing is on its way, and a check could be out of date, so no item is marked.
  if (!sync.on || sync.paused) return null;
  const mark = sync.byId.get(item.id);
  if (mark?.notice) return null;
  const onItsWay: DriveMarkState = sync.syncing ? 'syncing' : 'waiting';
  const seen = (change: DrivePendingChange): ItemDriveState => ({
    state: onItsWay,
    seen: {
      id: item.id,
      app: item.app,
      name: item.title,
      change,
      updatedAt: item.updatedAt,
    },
  });
  if (mark) {
    // Saved (or renamed) since its contents were last written: on its way, whatever the last pass said.
    const uploadedAt = mark.uploadedAt;
    if (
      mark.state === 'synced' &&
      typeof uploadedAt === 'number' &&
      item.updatedAt > uploadedAt &&
      mirrorsItem(item, viewerId)
    )
      return seen('saved');
    return { state: mark.state, seen: null };
  }
  if (!mirrorsItem(item, viewerId)) return null;
  // A whole pass has read the person's work since this item last changed and still marks nothing: not one the service
  // mirrors after all (it has the last word), so no cloud rather than one that waits for ever.
  if (sync.lastSyncedAt !== null && sync.lastSyncedAt > item.updatedAt + DRIVE_UNMARKED_GRACE_MS)
    return null;
  return seen('new');
}

/** Whether a seen item is still on its way: the service still has no mark for it and no pass has finished since it was
 *  seen, or its mark's upload is older than what was seen. */
export function stillSeen(entry: DriveSeenItem, sync: DriveSyncState): boolean {
  const mark = sync.byId.get(entry.id);
  if (!mark) return sync.lastSyncedAt === null || sync.lastSyncedAt < entry.seenAt;
  if (mark.state !== 'synced') return false;
  return typeof mark.uploadedAt === 'number' && entry.updatedAt > mark.uploadedAt;
}

// Every 5 s while a pass runs, as Cloud Sync's row reads (settings-ui GoogleDriveRow); every 30 s once a pass has run
// for more than 5 minutes (DRIVE_SYNCING_PATIENCE reads), which only a stuck flag would.
export const DRIVE_SYNCING_READ_MS = 5_000;
export const DRIVE_SYNCING_SLOW_READ_MS = 30_000;
export const DRIVE_SYNCING_PATIENCE = 60;
// After a pass is due, a little later, so it has run (and usually finished) by the read.
export const DRIVE_AFTER_PASS_MS = 4_000;
// A change the service may not have heard of yet: its debounce (DRIVE_PASS_DEBOUNCE_MS, 30 s) and a pass's run.
export const DRIVE_AFTER_SIGNAL_MS = 40_000;
// Reads in a row that found nothing moved on (the same pending, the same last sync): past this, only a focus reads.
export const DRIVE_IDLE_READS_MAX = 5;

/** When to read the marks again, in ms from `now`, or null for not until the window's next focus: soon after the
 *  service's next pass while anything is on its way, and every few seconds while one runs. Never while all is synced. */
export function nextReadIn(
  sync: DriveSyncState,
  seenWaiting: number,
  now: number,
  streak: { syncing: number; idle: number },
): number | null {
  if (!sync.on || sync.needsReconnect || sync.paused) return null;
  if (sync.syncing)
    return streak.syncing >= DRIVE_SYNCING_PATIENCE
      ? DRIVE_SYNCING_SLOW_READ_MS
      : DRIVE_SYNCING_READ_MS;
  const waiting =
    sync.pendingTotal > 0 ||
    sync.pending.length > 0 ||
    seenWaiting > 0 ||
    [...sync.byId.values()].some((m) => m.state === 'waiting' || m.state === 'failed');
  if (!waiting || streak.idle >= DRIVE_IDLE_READS_MAX) return null;
  if (sync.nextPassAt !== null && sync.nextPassAt > now)
    return sync.nextPassAt - now + DRIVE_AFTER_PASS_MS;
  return DRIVE_AFTER_SIGNAL_MS;
}
