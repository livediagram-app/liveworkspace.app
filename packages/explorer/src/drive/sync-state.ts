// Where the work in each of the person's spaces stands with Google Drive, as the Explorer draws it
// (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync", "The Explorer's sync indicator"):
// one state, read by every item's mark, the bottom bar's sync icon and each space's Sync Enabled pill. Pure, so each
// rule is tested on its own; useDriveMarks.ts reads the service into it.
//
// The service answers, for each space with a sync, whose Drive it copies to and whether it is paused, and, where the
// person runs the space, what it knows: a mark per row it holds, what its next pass will write as of the last picture it
// read, and when that pass is due. The Explorer adds what only it can know yet: an item it holds that the service
// has no mark for (just made), or whose updatedAt is past the one its mark says was last uploaded (saved since). Those
// are "seen" here (DriveSeen) as their marks draw, so the sync icon's list holds them too, without a request per item.

import { spacesHere } from '@liveworkspace/ui/own-space';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { Item } from '@liveworkspace/index-client';
import type {
  DriveMarkState,
  DrivePendingChange,
  DrivePendingItem,
  DriveSpaceMarks,
  DriveSpaceSync,
  DriveStatus,
  DriveTeamPauseReason,
} from '@liveworkspace/drive';

export type DriveMark = DriveSpaceMarks['marks'][number];

/** What an admin of a space knows of its sync. */
export type DriveSpaceRun = {
  status: DriveStatus;
  // Why it is paused, while it is.
  reason: DriveTeamPauseReason | null;
  // By item or folder id.
  byId: ReadonlyMap<string, DriveMark>;
  syncing: boolean;
  nextPassAt: number | null;
  lastSyncedAt: number | null;
  // What the service's next pass will write (at most DRIVE_PENDING_LISTED_MAX), and how many in all.
  pending: readonly DrivePendingItem[];
  pendingTotal: number;
};

/** One space with a sync: whose Drive it copies to, for everyone in it, and `run` for its admins. */
export type DriveSpaceState = {
  space: string;
  connectedBy: { name: string; you: boolean };
  paused: boolean;
  run: DriveSpaceRun | null;
};

/** The Explorer's whole view: the person's spaces that have a sync, by their id (none, for nobody or not yet known). */
export type DriveSyncState = { spaces: ReadonlyMap<string, DriveSpaceState> };

export const DRIVE_OFF: DriveSyncState = { spaces: new Map() };

/** The service's answer as the Explorer keeps it. */
export function driveStateOf(answer: readonly DriveSpaceSync[]): DriveSyncState {
  if (answer.length === 0) return DRIVE_OFF;
  return {
    spaces: new Map(
      answer.map(({ space, connectedBy, paused, admin }) => [
        space,
        {
          space,
          connectedBy,
          paused,
          run: admin
            ? {
                status: admin.status,
                reason: admin.reason,
                byId: new Map(admin.marks.map((m) => [m.id, m])),
                syncing: admin.syncing,
                nextPassAt: admin.nextPassAt,
                lastSyncedAt: admin.lastSyncedAt,
                pending: admin.pending,
                pendingTotal: admin.pendingTotal,
              }
            : null,
        },
      ]),
    ),
  };
}

/** The space an item is in: the one it names, else the reader's own, whoever in it made the item; an item of somebody's
 *  My Work that isn't an ordinary space is in its owner's. */
export const spaceOfItem = (item: Pick<Item, 'teamId' | 'ownerId'>): string => {
  const { own } = spacesHere();
  return item.teamId ?? (own?.converted ? own.id : myWorkId(item.ownerId));
};

/** The syncs of the spaces the person runs, in the service's order. */
export function* runsOf(sync: DriveSyncState): Generator<DriveSpaceState & { run: DriveSpaceRun }> {
  for (const space of sync.spaces.values())
    if (space.run) yield space as DriveSpaceState & { run: DriveSpaceRun };
}

/** The space whose sync the person connected and Google now refuses, which only they can put right, or null. */
export function toReconnect(sync: DriveSyncState): string | null {
  for (const { space, connectedBy, run } of runsOf(sync))
    if (connectedBy.you && run.reason === 'revoked') return space;
  return null;
}

/** An item the Explorer saw on its way to Drive before the service listed it. */
export type DriveSeenItem = DrivePendingItem & { space: string; updatedAt: number; seenAt: number };
/** What a mark knows of a seen item; the store stamps when. */
export type DriveSeenNote = Omit<DriveSeenItem, 'seenAt'>;

/** Whether a space's sync takes this item: live, reached as one in the space (not through a link), and not archived. The
 *  service holds the last word; this only decides what the Explorer may add before it speaks. */
export function mirrorsItem(item: Item): boolean {
  return item.trashedAt === null && !item.sharedVia && !item.archivedAt;
}

// The service reads the space's whole work at least every 10 minutes (DRIVE_PICTURE_FULL_MS), so a pass this long
// after an item's last change has seen it.
export const DRIVE_UNMARKED_GRACE_MS = 10 * 60_000;

export type ItemDriveState = {
  state: DriveMarkState;
  // Set when the Explorer, not the service, knows the item is on its way (new, or saved since its last upload).
  seen: DriveSeenNote | null;
};

/** An item's mark, or null for none: its space has no sync, or the person doesn't run it, or Drive doesn't take the item. */
export function itemDriveState(item: Item, sync: DriveSyncState): ItemDriveState | null {
  const space = spaceOfItem(item);
  const at = sync.spaces.get(space);
  // Paused: nothing is on its way, and a check could be out of date, so no item is marked.
  if (!at?.run || at.paused || item.sharedVia) return null;
  const { run } = at;
  const mark = run.byId.get(item.id);
  const onItsWay: DriveMarkState = run.syncing ? 'syncing' : 'waiting';
  const seen = (change: DrivePendingChange): ItemDriveState => ({
    state: onItsWay,
    seen: {
      id: item.id,
      app: item.app,
      name: item.title,
      change,
      space,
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
      mirrorsItem(item)
    )
      return seen('saved');
    return { state: mark.state, seen: null };
  }
  if (!mirrorsItem(item)) return null;
  // A whole pass has read the space since this item last changed and still marks nothing: not one the service
  // copies after all (it has the last word), so no cloud rather than one that waits for ever.
  if (run.lastSyncedAt !== null && run.lastSyncedAt > item.updatedAt + DRIVE_UNMARKED_GRACE_MS)
    return null;
  return seen('new');
}

/** Whether a seen item is still on its way: its space's sync runs, and the service still has no mark for it and no pass
 *  has finished since it was seen, or its mark's upload is older than what was seen. */
export function stillSeen(entry: DriveSeenItem, sync: DriveSyncState): boolean {
  const at = sync.spaces.get(entry.space);
  if (!at?.run || at.paused) return false;
  const { byId, lastSyncedAt } = at.run;
  const mark = byId.get(entry.id);
  if (!mark) return lastSyncedAt === null || lastSyncedAt < entry.seenAt;
  if (mark.state !== 'synced') return false;
  return typeof mark.uploadedAt === 'number' && entry.updatedAt > mark.uploadedAt;
}

// Every 5 s while a pass runs, as the space's card reads (teams/page/TeamDriveCard.tsx); every 30 s once a pass has run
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
 *  next pass that is due while anything is on its way, and every few seconds while one runs. Never while all is synced. */
export function nextReadIn(
  sync: DriveSyncState,
  seenWaiting: number,
  now: number,
  streak: { syncing: number; idle: number },
): number | null {
  const runs = [...runsOf(sync)].filter((s) => !s.paused).map((s) => s.run);
  if (runs.length === 0) return null;
  if (runs.some((r) => r.syncing))
    return streak.syncing >= DRIVE_SYNCING_PATIENCE
      ? DRIVE_SYNCING_SLOW_READ_MS
      : DRIVE_SYNCING_READ_MS;
  const waiting = runs.filter(
    (r) =>
      r.pendingTotal > 0 ||
      r.pending.length > 0 ||
      [...r.byId.values()].some((m) => m.state === 'waiting' || m.state === 'failed'),
  );
  if ((waiting.length === 0 && seenWaiting === 0) || streak.idle >= DRIVE_IDLE_READS_MAX)
    return null;
  // What was just seen may be in any of them; what waits is in its own.
  const due = (seenWaiting > 0 ? runs : waiting)
    .map((r) => r.nextPassAt)
    .filter((at): at is number => at !== null && at > now);
  return due.length > 0 ? Math.min(...due) - now + DRIVE_AFTER_PASS_MS : DRIVE_AFTER_SIGNAL_MS;
}
