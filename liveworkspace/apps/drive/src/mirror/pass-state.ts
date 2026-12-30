// What one pass carries between its inbound and outbound halves: the snapshot (kept up to date as effects land), the
// space's index, and the row writes, each persisted at once so a pass cut short leaves the rows it did write, and
// the next pass reads its own writes back as echoes.

import {
  buildSnapshot,
  DRIVE_PROP_FOLDER_ID,
  DRIVE_PROP_ORIGIN,
  DRIVE_PROP_TEAM,
  dropSnapshotRow,
  putSnapshotRow,
  type DriveRow,
  type DriveRowKind,
  type MirrorSnapshot,
} from '@liveworkspace/drive';
import { DriveApiError } from '@liveworkspace/drive/server';
import type { Picture, SpaceIndex } from '../index-api';
import type { Runtime } from './context';

/** Whether Drive still has the space's folder live: gone for good and in the bin both say no. Any other failure throws,
 *  so a pass that can't tell does nothing and is tried again. */
export async function folderLive(rt: Runtime, folderId: string): Promise<boolean> {
  try {
    return !(await rt.drive.getFile(folderId)).trashed;
  } catch (err) {
    if (err instanceof DriveApiError && err.isNotFound) return false;
    throw err;
  }
}

export class PassState {
  readonly rt: Runtime;
  readonly index: SpaceIndex;
  snapshot: MirrorSnapshot;
  // Rows recorded or dropped this pass: progress that stands even when the pass stops short.
  writes = 0;

  constructor(rt: Runtime, index: SpaceIndex, snapshot: MirrorSnapshot) {
    this.rt = rt;
    this.index = index;
    this.snapshot = snapshot;
  }

  static build(rt: Runtime, index: SpaceIndex, rootFolderId: string, picture: Picture): PassState {
    return new PassState(rt, index, snapshotOf(rt, rootFolderId, picture));
  }

  /** The space's work read again, whole, after an adoption. */
  async reread(): Promise<Picture> {
    const picture = await this.index.picture({ full: true });
    this.snapshot = snapshotOf(this.rt, this.snapshot.rootFolderId, picture);
    return picture;
  }

  record(row: DriveRow): void {
    this.rt.guard();
    putSnapshotRow(this.snapshot, row);
    this.rt.deps.store.putRow(row);
    this.writes += 1;
  }

  drop(kind: DriveRowKind, id: string): void {
    this.rt.guard();
    dropSnapshotRow(this.snapshot, kind, id);
    this.rt.deps.store.deleteRow(kind, id);
    this.writes += 1;
  }

  folderProperties(folderId: string): Record<string, string> {
    return {
      [DRIVE_PROP_FOLDER_ID]: folderId,
      [DRIVE_PROP_ORIGIN]: this.rt.deps.origin,
      ...this.extraProperties(),
    };
  }

  /** What the sync adds to every file and folder it writes: the space, so each adopts only its own. */
  extraProperties(): Record<string, string> {
    return { [DRIVE_PROP_TEAM]: this.rt.space.id };
  }
}

function snapshotOf(rt: Runtime, rootFolderId: string, picture: Picture): MirrorSnapshot {
  return buildSnapshot({
    origin: rt.deps.origin,
    rootFolderId,
    items: picture.items,
    folders: picture.folders,
    trash: picture.trash,
    rows: rt.deps.store.rows(),
  });
}
