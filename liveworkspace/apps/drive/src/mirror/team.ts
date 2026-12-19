// A team's mirror (liveworkspace/docs/specs/005-drive/drive.md "A team's mirror"): the personal mirror's engine pointed
// at one team's items and folders, in one `DriveMirror` object per team (`team:<teamId>`). What differs lives here:
// the one-connection claim, the gate that pauses it when the admin who connected it no longer runs the team or the
// team is no longer on Pro for Teams, its folder (made, found again, read each pass, renamed), what its admins read,
// and its disconnect, which revokes nothing at Google.

import {
  driveRootName,
  DRIVE_PROP_ORIGIN,
  DRIVE_PROP_TEAM_ROOT,
  fileState,
  type DriveTeamConnectionAnswer,
} from '@liveworkspace/drive';
import { DriveApiError } from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import { connectionAnswer } from './answers';
import { stopChannel } from './channel';
import type { Runtime } from './context';
import { readChanges } from './inbound';
import type { PassState } from './pass-state';
import type { Connection, MirrorStore } from './store';
import { NeedsReconnect } from './tokens';

const TEAM_KEY = 'team:';

/** The object's key for a team's mirror. An account id never holds a `:`, so it never meets a person's. */
export const teamKey = (teamId: string) => `${TEAM_KEY}${teamId}`;

/** The team a key names, or null for a person's. */
export const teamOfKey = (key: string): string | null =>
  key.startsWith(TEAM_KEY) ? key.slice(TEAM_KEY.length) : null;

/** Where a Drive folder opens in Google Drive. */
export const driveFolderUrl = (folderId: string) =>
  `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;

/**
 * Before a team's pass does anything, one call to the index:
 * - The admin who connected it must still run the team. Not any more, the mirror pauses (`admin_left`,
 *   needs_reconnect) and the pass stops; when the index can't say, it throws and the pass fails (tried again).
 * - The team must be on Pro for Teams (drive.md "Pro for Teams"). On Free it pauses for its `plan`, its status left
 *   as it was, and the pass stops before a token, the picture or Drive is touched: nothing is written, binned or
 *   deleted, and the object checks again at the fallback interval. Back on Pro for Teams the mark goes and the
 *   picture is read whole, so every change made meanwhile reaches Drive. While the tier can't be learnt, a paused
 *   mirror stays paused and a running one runs.
 */
export async function teamGate(rt: Runtime): Promise<'paused' | 'plan' | null> {
  const { store } = rt.deps;
  const team = store.team();
  if (!team || !rt.team) return null;
  const { admin, included } = await rt.deps.index.teamStanding(
    team.teamId,
    team.connectedBy,
    rt.meter,
  );
  if (admin === null) throw new Error('drive: team admins unknown');
  if (!admin) {
    store.updateTeam({ pausedReason: 'admin_left' });
    store.updateConnection({ status: 'needs_reconnect', syncing: false, progress: null });
    driveWarn('team-admin-left', { person: rt.personId, admin: team.connectedBy });
    return 'paused';
  }
  const planPaused = team.pausedReason === 'plan';
  if (included === false || (included === null && planPaused)) {
    if (!planPaused) {
      store.updateTeam({ pausedReason: 'plan' });
      driveLog('team-plan-paused', { person: rt.personId });
    }
    store.updateConnection({ syncing: false, progress: null });
    return 'plan';
  }
  if (planPaused) {
    // Back on Pro for Teams: read the whole picture, so what changed while paused is written.
    store.updateTeam({ pausedReason: null });
    store.stalePicture();
    driveLog('team-plan-resumed', { person: rt.personId });
  }
  return null;
}

/** The team's folder, by id: the stored one while Drive still has it live (a folder deleted or binned in Drive is
 *  forgotten, rows and all, and made again), else the one tagged for this team and origin that the admin owns,
 *  else a new one in their My Drive named as they chose. */
export async function ensureTeamRoot(
  rt: Runtime,
  connection: Connection,
): Promise<{ rootId: string; fresh: boolean }> {
  const { deps, drive } = rt;
  const { store } = deps;
  if (connection.rootId) {
    let live = true;
    try {
      const file = await drive.getFile(connection.rootId);
      live = !file.trashed;
    } catch (err) {
      if (!(err instanceof DriveApiError && err.isNotFound)) throw err;
      live = false;
    }
    if (live) return { rootId: connection.rootId, fresh: false };
    driveWarn('root-missing', { person: rt.personId, root: connection.rootId });
    store.clearRows();
    store.updateConnection({ rootId: null, rootName: null });
  }
  const teamId = rt.team!.id;
  const existing = await drive.listFiles(
    `appProperties has { key='${DRIVE_PROP_TEAM_ROOT}' and value='${teamId}' } and ` +
      `appProperties has { key='${DRIVE_PROP_ORIGIN}' and value='${deps.origin}' } and trashed = false`,
  );
  // Only a folder in the admin's own Drive: anyone can tag a folder of theirs and share it.
  let root = existing.find((f) => f.ownedByMe);
  if (root) {
    driveLog('root-found', { person: rt.personId, root: root.id });
  } else {
    root = await drive.createFolder({
      name: store.team()?.folderName ?? driveRootName(deps.environment),
      parentId: 'root',
      appProperties: { [DRIVE_PROP_TEAM_ROOT]: teamId, [DRIVE_PROP_ORIGIN]: deps.origin },
    });
    driveLog('root-created', { person: rt.personId, root: root.id });
  }
  rt.guard();
  store.updateConnection({ rootId: root.id, rootName: root.name });
  return { rootId: root.id, fresh: true };
}

/** One way (drive.md "One way"): Drive's changes since the last pass are read only to learn where the files now
 *  differ from what the mirror wrote, never applied to liveworkspace. Each recorded file's row takes Drive's state
 *  (a file deleted for good loses its row; one whose contents were edited is marked unwritten), so the outbound plan
 *  that follows puts liveworkspace's names, places, bin and contents back. The folder's own name is put back to the
 *  one the team's card set; where it sits in Drive is the admin's to choose. Returns how many rows changed. */
export async function readBackTeam(state: PassState): Promise<number> {
  const { rt } = state;
  const { store } = rt.deps;
  const connection = store.connection();
  const stored = connection?.pageToken ?? null;
  const start = await rt.drive.getStartPageToken();
  if (stored === null || stored === start) {
    if (stored === null) store.updateConnection({ pageToken: start });
    return 0;
  }
  const read = await readChanges(state, stored);
  if ('rejected' in read) {
    store.updateConnection({ pageToken: read.startToken });
    return 0;
  }
  let changed = 0;
  const rootId = state.snapshot.rootFolderId;
  const folderName = store.team()?.folderName;
  for (const change of read.changes) {
    if (change.fileId === rootId) {
      if (change.file && !change.file.trashed && folderName && change.file.name !== folderName) {
        await rt.drive.updateFile(rootId, { name: folderName });
        store.updateConnection({ rootName: folderName });
        changed += 1;
      }
      continue;
    }
    const row = state.snapshot.rowsByFile.get(change.fileId);
    if (!row) continue;
    if (change.removed || !change.file) {
      state.drop(row.kind, row.id);
      changed += 1;
      continue;
    }
    const now = fileState(change.file);
    const edited = row.kind === 'item' && now.md5 !== row.md5;
    if (
      now.name === row.name &&
      now.parentId === row.parentId &&
      now.trashed === row.trashed &&
      !edited
    )
      continue;
    // A name Drive changed is no longer the one mirrored: clearing it makes the plan rename the file back.
    state.record({
      ...row,
      ...now,
      ...(now.name !== row.name ? { localName: '' } : {}),
      ...(edited ? { mirroredUpdatedAt: null, contentWrittenAt: null } : {}),
    });
    changed += 1;
  }
  rt.guard();
  store.updateConnection({ pageToken: read.nextToken });
  if (changed > 0) driveLog('team-read-back', { person: rt.personId, changed });
  return changed;
}

/** What the team's admins read: the connection, who connected it, its folder and why it paused. `included` is the
 *  team's tier now (Pro for Teams), null when it can't be learnt: a mirror still marked paused for its plan then
 *  reads as paused. A plan pause is read from the tier, so a downgrade shows before the next pass. */
export function teamAnswer(
  store: MirrorStore,
  rt: Pick<Runtime, 'deps'>,
  viewerId: string,
  included: boolean | null,
): DriveTeamConnectionAnswer {
  const connection = store.connection();
  const team = store.team();
  const base = connectionAnswer(store, rt.deps.environment, rt.deps.now());
  const has = included ?? team?.pausedReason !== 'plan';
  if (!connection || !team || !base.connected) return { connected: false, included: has };
  const reconnect = base.status === 'needs_reconnect';
  return {
    connected: true,
    included: has,
    status: base.status,
    // A reconnect is the admin's to do whatever the plan: its reason wins.
    reason: reconnect
      ? team.pausedReason === 'plan'
        ? null
        : team.pausedReason
      : has
        ? null
        : 'plan',
    connectedBy: {
      id: team.connectedBy,
      name: team.connectedByName,
      you: team.connectedBy === viewerId,
    },
    rootFolderName: connection.rootName ?? team.folderName,
    rootFolderUrl: connection.rootId ? driveFolderUrl(connection.rootId) : null,
    connectedAt: base.connectedAt,
    lastSyncedAt: base.lastSyncedAt,
    syncing: base.syncing,
    progress: base.progress,
    items: base.items,
  };
}

export type RenameOutcome = 'ok' | 'not_connected' | 'needs_reconnect' | 'google_failed';

/** Rename the team's folder: in Drive at once when it has been made (else the first pass makes it so named), then
 *  the index's audit row. */
export async function renameTeamFolder(
  rt: Runtime,
  actorId: string,
  folderName: string,
): Promise<RenameOutcome> {
  const { store, index } = rt.deps;
  const connection = store.connection();
  const team = store.team();
  if (!connection || !team || !rt.team) return 'not_connected';
  const from = connection.rootName ?? team.folderName;
  if (from === folderName) return 'ok';
  if (connection.rootId) {
    if (connection.status === 'needs_reconnect') return 'needs_reconnect';
    try {
      const renamed = await rt.drive.updateFile(connection.rootId, { name: folderName });
      store.updateConnection({ rootName: renamed.name });
    } catch (err) {
      if (err instanceof NeedsReconnect) return 'needs_reconnect';
      driveWarn('team-rename-failed', { person: rt.personId, error: errorKind(err) });
      return 'google_failed';
    }
  }
  store.updateTeam({ folderName });
  try {
    await index.setTeamMirrored(rt.team.id, 'renamed', { actorId, folderName, from });
  } catch (err) {
    driveWarn('flag-failed', { person: rt.personId, error: errorKind(err) });
  }
  driveLog('team-rename', { person: rt.personId });
  return 'ok';
}

/** Any admin's disconnect: the token and every row forgotten, the index's flag cleared with its audit row, the
 *  folder and files left in Drive. Nothing is revoked at Google: the same Google account may carry the admin's own
 *  Cloud Sync, and a revoke ends every grant of the client for it. Whether there was a connection. */
export async function disconnectTeam(rt: Runtime, actorId: string): Promise<boolean> {
  const { store, index, scheduler } = rt.deps;
  const connection = store.connection();
  const team = store.team();
  if (!connection || !rt.team) return false;
  const folderName = connection.rootName ?? team?.folderName ?? driveRootName(rt.deps.environment);
  await stopChannel(rt).catch(() => undefined);
  rt.tokens.reset();
  store.clearAll();
  await scheduler.deleteAlarm();
  try {
    await index.setTeamMirrored(rt.team.id, 'disconnected', { actorId, folderName });
  } catch (err) {
    driveWarn('flag-failed', { person: rt.personId, error: errorKind(err) });
  }
  driveLog('disconnect', { person: rt.personId, revoked: false });
  return true;
}
