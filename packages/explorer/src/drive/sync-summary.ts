// The bottom bar's sync icon's sums (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator"): what its
// panel lists, its phase and its count. Apart from sync-state.ts, so only the icon's own chunk carries them.

import type { DrivePendingItem } from '@liveworkspace/drive';
import { stillSeen, type DriveSeenItem, type DriveSyncState } from './sync-state';

export type DrivePendingRow = DrivePendingItem & { failed: boolean };

/** What the sync icon's panel lists: the service's pending list (failed items first), then what the Explorer saw on its
 *  way that the service doesn't list yet. One row per item. */
export function pendingRows(
  sync: DriveSyncState,
  seen: readonly DriveSeenItem[],
): DrivePendingRow[] {
  const failed = (id: string) => sync.byId.get(id)?.state === 'failed';
  const rows: DrivePendingRow[] = sync.pending.map((p) => ({ ...p, failed: failed(p.id) }));
  rows.sort((a, b) => Number(b.failed) - Number(a.failed));
  const listed = new Set(rows.map((r) => r.id));
  for (const s of seen) {
    if (listed.has(s.id) || !stillSeen(s, sync)) continue;
    rows.push({ id: s.id, app: s.app, name: s.name, change: s.change, failed: false });
    listed.add(s.id);
  }
  return rows;
}

export type DriveSyncPhase = 'synced' | 'waiting' | 'syncing' | 'attention';

/** The sync icon's phase. */
export function syncPhase(sync: DriveSyncState, pendingCount: number): DriveSyncPhase {
  if (sync.paused || sync.needsReconnect || sync.status === 'error') return 'attention';
  for (const mark of sync.byId.values()) if (mark.state === 'failed') return 'attention';
  if (sync.syncing) return 'syncing';
  return pendingCount > 0 ? 'waiting' : 'synced';
}

/** How many changes are on their way: the service's whole count (it lists at most 50) plus what the Explorer saw that
 *  it doesn't list. */
export function pendingCount(sync: DriveSyncState, rows: readonly DrivePendingRow[]): number {
  const listed = new Set(sync.pending.map((p) => p.id));
  const extra = rows.filter((r) => !listed.has(r.id)).length;
  return Math.max(sync.pendingTotal, sync.pending.length) + extra;
}
