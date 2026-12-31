// The bottom bar's sync icon's sums (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator"): what
// its panel lists, its phase, its count and the times, over the syncs of every space the person runs. Apart from
// sync-state.ts, so only the icon's own chunk carries them.

import type { DrivePendingItem } from '@liveworkspace/drive';
import {
  runsOf,
  stillSeen,
  type DriveSeenItem,
  type DriveSpaceState,
  type DriveSyncState,
} from './sync-state';

// The syncs that run: nothing of a paused one is on its way.
const running = (sync: DriveSyncState) => [...runsOf(sync)].filter((s) => !s.paused);

export type DrivePendingRow = DrivePendingItem & { failed: boolean };

/** What the sync icon's panel lists: the service's pending lists (failed items first), then what the Explorer saw on its
 *  way that the service doesn't list yet. One row per item: one moving between two synced spaces is pending in both, as
 *  arriving in one and binned in the other, and shows as arriving. */
export function pendingRows(
  sync: DriveSyncState,
  seen: readonly DriveSeenItem[],
): DrivePendingRow[] {
  const byId = new Map<string, DrivePendingRow>();
  for (const { run } of running(sync))
    for (const p of run.pending) {
      const had = byId.get(p.id);
      if (!had || had.change === 'trashed')
        byId.set(p.id, { ...p, failed: run.byId.get(p.id)?.state === 'failed' });
    }
  const rows = [...byId.values()];
  rows.sort((a, b) => Number(b.failed) - Number(a.failed));
  const listed = new Set(rows.map((r) => r.id));
  for (const s of seen) {
    if (listed.has(s.id) || !stillSeen(s, sync)) continue;
    rows.push({ id: s.id, app: s.app, name: s.name, change: s.change, failed: false });
    listed.add(s.id);
  }
  return rows;
}

/** What stands in a space's way: Google refused the grant, whoever connected it runs the space no more, the space is on
 *  Free, an admin paused it, Drive can't be reached, or an item failed. Null while nothing does. */
export type DriveTrouble = 'revoked' | 'admin_left' | 'plan' | 'admin' | 'error' | 'failed';

export function troubleOf(space: DriveSpaceState): DriveTrouble | null {
  const { run } = space;
  if (!run) return null;
  if (run.reason) return run.reason;
  if (run.status === 'needs_reconnect') return 'revoked';
  if (run.status === 'error') return 'error';
  for (const mark of run.byId.values()) if (mark.state === 'failed') return 'failed';
  return null;
}

// Which space speaks first: one an admin must act on, then one that goes on trying by itself.
const URGENCY: readonly DriveTrouble[] = ['revoked', 'admin_left', 'plan', 'error', 'failed'];

/** The space that needs an admin most and why, or null while none does. One an admin paused needs nobody. */
export function needsAdmin(
  sync: DriveSyncState,
): { space: DriveSpaceState; trouble: DriveTrouble } | null {
  let first: { space: DriveSpaceState; trouble: DriveTrouble } | null = null;
  for (const space of runsOf(sync)) {
    const trouble = troubleOf(space);
    if (!trouble || trouble === 'admin') continue;
    if (!first || URGENCY.indexOf(trouble) < URGENCY.indexOf(first.trouble))
      first = { space, trouble };
  }
  return first;
}

export type DriveSyncPhase = 'synced' | 'waiting' | 'syncing' | 'paused' | 'attention';

/** The sync icon's phase: `paused` when an admin has paused every sync the person runs. */
export function syncPhase(sync: DriveSyncState, pendingCount: number): DriveSyncPhase {
  if (needsAdmin(sync)) return 'attention';
  const runs = running(sync);
  if (runs.length === 0) return 'paused';
  if (runs.some((s) => s.run.syncing)) return 'syncing';
  return pendingCount > 0 ? 'waiting' : 'synced';
}

/** How many changes are on their way: the service's whole counts (it lists at most 50 a space) plus what the Explorer saw
 *  that it doesn't list. */
export function pendingCount(sync: DriveSyncState, rows: readonly DrivePendingRow[]): number {
  let total = 0;
  const listed = new Set<string>();
  for (const { run } of running(sync)) {
    total += Math.max(run.pendingTotal, run.pending.length);
    for (const p of run.pending) {
      // Pending in two spaces, it is one change.
      if (listed.has(p.id)) total -= 1;
      listed.add(p.id);
    }
  }
  return total + rows.filter((r) => !listed.has(r.id)).length;
}

export type DriveTimes = {
  syncing: boolean;
  nextPassAt: number | null;
  lastSyncedAt: number | null;
};

/** The panel's times over the syncs that run: whether one does now, the soonest pass due, and the last one done. */
export function syncTimes(sync: DriveSyncState): DriveTimes {
  const runs = running(sync).map((s) => s.run);
  const known = (pick: (r: (typeof runs)[number]) => number | null) =>
    runs.map(pick).filter((at): at is number => at !== null);
  const due = known((r) => r.nextPassAt);
  const done = known((r) => r.lastSyncedAt);
  return {
    syncing: runs.some((r) => r.syncing),
    nextPassAt: due.length > 0 ? Math.min(...due) : null,
    lastSyncedAt: done.length > 0 ? Math.max(...done) : null,
  };
}

/** Whether Sync Now has a sync to run: one that isn't paused. */
export const canSyncNow = (sync: DriveSyncState): boolean => running(sync).length > 0;
