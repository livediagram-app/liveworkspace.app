// After a (re)connect, the files the service made earlier (liveworkspace/docs/specs/005-drive/drive.md "Folders"):
// recorded instead of made a second time. Pure: the service lists them and records the rows.

import { DRIVE_PROP_FOLDER_ID, DRIVE_PROP_ITEM_ID, DRIVE_PROP_ORIGIN } from '../constants';
import { stripDriveName } from '../formats';
import type { DriveFile } from '../server/drive-client';
import { fileState, rowKey, type MirrorSnapshot } from './snapshot';
import type { DriveRow } from './types';

// The index's name ceiling.
export const LOCAL_NAME_MAX = 200;

function blankRow(
  kind: DriveRow['kind'],
  id: string,
  app: DriveRow['app'],
  file: DriveFile,
  localName: string,
): DriveRow {
  return {
    kind,
    id,
    app,
    driveFileId: file.id,
    ...fileState(file),
    localName,
    mirroredUpdatedAt: null,
    contentWrittenAt: null,
  };
}

// A file the service made: tagged with this origin, and in the connecting person's own Drive. Tags are only app
// properties, which anyone with a token for this client can set on a file of their own and share; such a file must
// never be taken for one of the space's (its writes would go to someone else's file).
const ours = (file: DriveFile, snapshot: MirrorSnapshot) =>
  file.ownedByMe && file.appProperties[DRIVE_PROP_ORIGIN] === snapshot.origin;

/** The rows to record for `files`, all at once. A folder is adopted as Drive has it, and outbound then brings it in
 *  line. An item claimed by more than one file (its file and a copy opened with liveworkspace) is left to neither, so a
 *  copy is never taken for the original; the next write makes a fresh file for it. */
export function planAdoption(
  files: DriveFile[],
  snapshot: MirrorSnapshot,
): { adopt: DriveRow[]; ambiguous: string[] } {
  const claims = new Map<string, DriveFile[]>();
  const adopt: DriveRow[] = [];
  for (const file of files) {
    if (!ours(file, snapshot)) continue;
    const folderId = file.appProperties[DRIVE_PROP_FOLDER_ID];
    if (folderId) {
      const folder = snapshot.folders.get(folderId);
      if (!folder || snapshot.rows.has(rowKey('folder', folderId))) continue;
      const localName = stripDriveName(file.name, LOCAL_NAME_MAX) ?? folder.name;
      adopt.push(blankRow('folder', folderId, null, file, localName));
      continue;
    }
    const itemId = file.appProperties[DRIVE_PROP_ITEM_ID];
    if (!itemId || snapshot.rows.has(rowKey('item', itemId))) continue;
    claims.set(itemId, [...(claims.get(itemId) ?? []), file]);
  }
  const ambiguous: string[] = [];
  for (const [itemId, claimants] of claims) {
    const known = snapshot.items.get(itemId) ?? snapshot.trash.get(itemId);
    if (!known) continue;
    if (claimants.length > 1) {
      ambiguous.push(itemId);
      continue;
    }
    const file = claimants[0]!;
    const localName = stripDriveName(file.name, LOCAL_NAME_MAX) ?? known.name;
    adopt.push(blankRow('item', itemId, known.app, file, localName));
  }
  return { adopt, ambiguous };
}
