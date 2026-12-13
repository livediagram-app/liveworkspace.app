// What Cloud Sync's row and the Explorer's marks read (liveworkspace/docs/specs/005-drive/drive.md "Connecting", "The Explorer shows
// each item's sync"): answered from the person's rows alone, with no call to Google or the index.

import {
  buildSnapshot,
  DRIVE_PENDING_LISTED_MAX,
  driveRootName,
  expectedItemParent,
  rowKey,
  type DrivePendingItem,
  type DriveConnectionAnswer,
  type DriveEnvironment,
  type DriveMarksAnswer,
  type DriveMarkState,
} from '@liveworkspace/drive';
import type { MirrorStore, StoredRow } from './store';

export function connectionAnswer(
  store: MirrorStore,
  environment: DriveEnvironment,
  now: number,
): DriveConnectionAnswer {
  const connection = store.connection();
  if (!connection) return { connected: false };
  let items = 0;
  const notices: Extract<DriveConnectionAnswer, { connected: true }>['notices'] = [];
  for (const row of store.rows()) {
    if (row.kind === 'item' && !row.trashed) items += 1;
    if (row.notice) notices.push({ id: row.id, app: row.app, kind: row.kind, name: row.localName });
  }
  const pending = connection.pendingSealed !== null && (connection.pendingUntil ?? 0) > now;
  return {
    connected: true,
    status: connection.status,
    rootFolderName: connection.rootName ?? driveRootName(environment),
    connectedAt: connection.connectedAt,
    lastSyncedAt: connection.lastSyncedAt,
    syncing: connection.syncing,
    progress: connection.progress,
    items,
    notices,
    pendingSwitchUntil: pending ? connection.pendingUntil : null,
  };
}

function itemState(row: StoredRow, failed: boolean, syncing: boolean): DriveMarkState {
  if (failed) return 'failed';
  // Synced when the item's updatedAt last uploaded is at least the one last seen.
  const behind = row.mirroredUpdatedAt === null || (row.seenUpdatedAt ?? 0) > row.mirroredUpdatedAt;
  if (!behind) return 'synced';
  return syncing ? 'syncing' : 'waiting';
}

/** What the next pass will write, as the kept picture (the index's work at the last read) and the rows say: an item
 *  with no row is new; a row behind its item's updatedAt is saved; a name or a Drive parent that differs is a rename
 *  or a move; a row whose item is now in the Trash goes to Drive's bin. Failed items carry their own mark instead. */
export function pendingOf(
  store: MirrorStore,
  rootId: string | null,
  failures: ReadonlySet<string> = store.failures(),
): DrivePendingItem[] {
  const picture = store.keptPicture();
  const rows = store.rows();
  // Only the folders matter for where a file belongs: a picture of items and rows answers the rest.
  const snapshot = buildSnapshot({
    origin: '',
    rootFolderId: rootId ?? '',
    items: [...picture.items.values()],
    folders: [],
    trash: [],
    rows,
  });
  const pending: DrivePendingItem[] = [];
  for (const item of picture.items.values()) {
    if (failures.has(item.id)) continue;
    const row = snapshot.rows.get(rowKey('item', item.id)) as StoredRow | undefined;
    const entry = { id: item.id, app: item.app, name: item.name };
    if (!row || row.trashed || row.mirroredUpdatedAt === null) {
      pending.push({ ...entry, change: 'new' });
      continue;
    }
    if (row.localName !== item.name) {
      pending.push({ ...entry, change: 'renamed' });
      continue;
    }
    if (item.updatedAt > row.mirroredUpdatedAt) {
      pending.push({ ...entry, change: 'saved' });
      continue;
    }
    const parent = rootId === null ? null : expectedItemParent(snapshot, item, row);
    if (parent !== null && parent !== row.parentId) pending.push({ ...entry, change: 'moved' });
  }
  for (const trashed of picture.trash.values()) {
    const row = snapshot.rows.get(rowKey('item', trashed.id));
    if (row && !row.trashed)
      pending.push({ id: trashed.id, app: trashed.app, name: trashed.name, change: 'trashed' });
  }
  return pending;
}

export function marksAnswer(
  store: MirrorStore,
  nextPassAt: number | null = null,
): DriveMarksAnswer {
  const connection = store.connection();
  if (!connection) return { marks: [] };
  const failures = store.failures();
  const marks: DriveMarksAnswer['marks'] = [];
  const seen = new Set<string>();
  for (const row of store.rows()) {
    // Binned here (or gone from the person's own work): no longer theirs to mark.
    if (row.trashed) continue;
    if (row.kind === 'item') {
      const state = itemState(row, failures.has(row.id), connection.syncing);
      marks.push({
        id: row.id,
        kind: 'item',
        state,
        notice: row.notice,
        uploadedAt: row.mirroredUpdatedAt,
      });
    } else {
      marks.push({ id: row.id, kind: 'folder', state: 'synced', notice: row.notice });
    }
    seen.add(row.id);
  }
  // An item whose first write failed has no row yet.
  for (const id of failures) {
    if (seen.has(id)) continue;
    marks.push({ id, kind: 'item', state: 'failed', notice: null, uploadedAt: null });
    seen.add(id);
  }
  const pending = pendingOf(store, connection.rootId, failures);
  // An item the last read found that has no row yet: on its way, as the next pass will write it.
  for (const p of pending) {
    if (p.change !== 'new' || seen.has(p.id)) continue;
    const state = connection.syncing ? 'syncing' : 'waiting';
    marks.push({ id: p.id, kind: 'item', state, notice: null, uploadedAt: null });
  }
  return {
    marks,
    syncing: connection.syncing,
    nextPassAt,
    lastSyncedAt: connection.lastSyncedAt,
    pending: pending.slice(0, DRIVE_PENDING_LISTED_MAX),
    pendingTotal: pending.length,
  };
}
