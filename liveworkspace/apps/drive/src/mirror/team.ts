// A space's sync (liveworkspace/docs/specs/005-drive/drive.md): one `DriveMirror` object per space, and what is the
// space's in it: its key and its object's name, the gate each pass meets first (who connected it still runs the space,
// and it is on Pro), its folder (made, found again, read each pass, renamed), Drive read back only to be put right, what
// its admins and members read, and how it ends.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import {
  driveRootName,
  DRIVE_PROP_ORIGIN,
  DRIVE_PROP_ROOT,
  DRIVE_PROP_TEAM_ROOT,
  fileState,
  type DriveAdminConnectionAnswer,
  type DriveMemberConnectionAnswer,
  type DriveStoppedReason,
} from '@liveworkspace/drive';
import type { DriveFile } from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import { mirroredItems } from './answers';
import type { Runtime } from './context';
import { readChanges } from './inbound';
import { folderLive, type PassState } from './pass-state';
import type { Connection, MirrorStore, SpaceConnection } from './store';
import { NeedsReconnect } from './tokens';

const SPACE_KEY = 'team:';

/** The key a space's sync goes by: the connection's, and what its token is sealed to. An account id never holds a `:`. */
export const spaceKey = (spaceId: string) => `${SPACE_KEY}${spaceId}`;

/** The space a key names, or null for an account's (a My Work sync not yet moved: move.ts). */
export const spaceOfKey = (key: string): string | null =>
  key.startsWith(SPACE_KEY) ? key.slice(SPACE_KEY.length) : null;

/** The Durable Object a space's sync lives in: named by its key, but My Work's by its owner's account id, where it was
 *  before syncs belonged to spaces, so that none had to be copied from one object to another. An address, never a rule. */
export const mirrorObjectName = (spaceId: string): string =>
  myWorkOwner(spaceId) ?? spaceKey(spaceId);

/** Where a Drive folder opens in Google Drive. */
export const driveFolderUrl = (folderId: string) =>
  `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;

/** Paused with the connection kept, and for how long: until someone acts, or until it is on Pro again. */
export type GateAnswer = 'left' | 'paused' | 'plan' | null;

/**
 * Before a pass does anything, one call to the index (none while an admin has it paused):
 * - Whoever connected it must still be in the space: gone, it stops for good (`left`: Mirror.alarm ends it). A member of
 *   it now, it pauses (`admin_left`, needs_reconnect). When the index can't say, it throws and the pass fails (tried
 *   again), so nothing is ever sent for someone it can't vouch for.
 * - The space must be on Pro (drive.md "Pro"). On Free it pauses for its `plan`, its status left as it was, and the pass
 *   stops before a token, the picture or Drive is touched. Back on Pro the mark goes and the picture is read whole, so
 *   every change made meanwhile reaches Drive. While the tier can't be learnt, a paused sync stays paused and a running
 *   one runs.
 */
export async function spaceGate(rt: Runtime): Promise<GateAnswer> {
  const { store, index } = rt.deps;
  const team = store.team();
  if (!team) return 'paused';
  const idle = () => store.updateConnection({ syncing: false, progress: null });
  if (team.pausedReason === 'admin') {
    idle();
    return 'paused';
  }
  const { admin, member, included, mirrored } = await index.spaceStanding(
    team.teamId,
    team.connectedBy,
    rt.meter,
  );
  // Stopped, disconnected or paused while the index answered.
  rt.guard();
  if (admin === null) throw new Error('drive: space admins unknown');
  if (!admin) {
    if (member === false) return 'left';
    store.updateTeam({ pausedReason: 'admin_left' });
    store.updateConnection({ status: 'needs_reconnect' });
    idle();
    driveWarn('admin-left', { space: team.teamId, admin: team.connectedBy });
    return 'paused';
  }
  if (mirrored === false || team.connectedByName === '') await noteSpace(rt, team, !mirrored);
  const planPaused = team.pausedReason === 'plan';
  if (included === false || (included === null && planPaused)) {
    if (!planPaused) {
      store.updateTeam({ pausedReason: 'plan' });
      driveLog('plan-paused', { space: team.teamId });
    }
    idle();
    return 'plan';
  }
  if (planPaused) {
    // Back on Pro: read the whole picture, so what changed while paused is written.
    store.updateTeam({ pausedReason: null });
    store.stalePicture();
    driveLog('plan-resumed', { space: team.teamId });
  }
  return null;
}

// What a connect or a move couldn't settle: the index's flag (it signals only flagged spaces), and the name of whoever
// connected it. Best effort: the next pass asks again.
async function noteSpace(rt: Runtime, team: SpaceConnection, flag: boolean): Promise<void> {
  const { store, index } = rt.deps;
  try {
    rt.meter.charge();
    if (flag)
      await index.setSpaceMirrored(team.teamId, 'noted', {
        actorId: team.connectedBy,
        folderName: team.folderName,
      });
    if (team.connectedByName !== '') return;
    rt.meter.charge();
    const { name } = await index.spaceAccess(team.teamId, team.connectedBy);
    rt.guard();
    if (name) store.updateTeam({ connectedByName: name });
  } catch (err) {
    rt.guard();
    driveWarn('flag-failed', { space: team.teamId, error: errorKind(err) });
  }
}

/** A My Work sync's own Drive before syncs belonged to spaces (move.ts): whether files and a folder that name no space
 *  are this one's, which they are only for the person whose My Work it is. */
export const namesNoSpaceIsOurs = (rt: Runtime): boolean =>
  myWorkOwner(rt.space.id) === rt.space.adminId;

/** The space's folder, by id: the stored one while Drive still has it live (a folder deleted or binned in Drive is
 *  forgotten, rows and all, and made again), else the one tagged for this space and origin that the admin owns,
 *  else a new one in their My Drive named as they chose. */
export async function ensureRoot(
  rt: Runtime,
  connection: Connection,
): Promise<{ rootId: string; fresh: boolean }> {
  const { deps, drive } = rt;
  const { store } = deps;
  const space = rt.space.id;
  if (connection.rootId) {
    if (await folderLive(rt, connection.rootId)) return { rootId: connection.rootId, fresh: false };
    rt.guard();
    driveWarn('root-missing', { space, root: connection.rootId });
    store.clearRows();
    store.updateConnection({ rootId: null, rootName: null });
  }
  const tagged = async (...tags: [key: string, value: string][]) => {
    const has = tags.map(([k, v]) => `appProperties has { key='${k}' and value='${v}' }`);
    const found = await drive.listFiles(`${has.join(' and ')} and trashed = false`);
    // Only a folder in the admin's own Drive: anyone can tag a folder of theirs and share it.
    return found.find((f) => f.ownedByMe);
  };
  let root: DriveFile | undefined = await tagged(
    [DRIVE_PROP_TEAM_ROOT, space],
    [DRIVE_PROP_ORIGIN, deps.origin],
  );
  if (!root && namesNoSpaceIsOurs(rt)) root = await tagged([DRIVE_PROP_ROOT, deps.origin]);
  if (root) {
    driveLog('root-found', { space, root: root.id });
  } else {
    root = await drive.createFolder({
      name: store.team()?.folderName ?? driveRootName(deps.environment),
      parentId: 'root',
      appProperties: { [DRIVE_PROP_TEAM_ROOT]: space, [DRIVE_PROP_ORIGIN]: deps.origin },
    });
    driveLog('root-created', { space, root: root.id });
  }
  rt.guard();
  store.updateConnection({ rootId: root.id, rootName: root.name });
  return { rootId: root.id, fresh: true };
}

/** One way (drive.md "One way"): Drive's changes since the last pass are read only to learn where the files now
 *  differ from what the sync wrote, never applied to liveworkspace. Each recorded file's row takes Drive's state
 *  (a file deleted for good loses its row; one whose contents were edited is marked unwritten), so the outbound plan
 *  that follows puts liveworkspace's names, places, bin and contents back. The folder's own name is put back to the
 *  one the space's card set; where it sits in Drive is the admin's to choose. */
export async function readBack(state: PassState): Promise<void> {
  const { rt } = state;
  const { store } = rt.deps;
  const stored = store.connection()?.pageToken ?? null;
  const start = await rt.drive.getStartPageToken();
  if (stored === null || stored === start) {
    if (stored === null) store.updateConnection({ pageToken: start });
    return;
  }
  const read = await readChanges(state, stored);
  if ('rejected' in read) {
    store.updateConnection({ pageToken: read.startToken });
    return;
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
  if (changed > 0) driveLog('read-back', { space: rt.space.id, changed });
}

/** What the space's admins read. `included` is its tier now, null when it can't be learnt: a sync still marked paused
 *  for its plan then reads as paused. A plan pause is read from the tier, so a downgrade shows before the next pass. */
export function adminAnswer(
  store: MirrorStore,
  viewerId: string,
  included: boolean | null,
): DriveAdminConnectionAnswer {
  const connection = store.connection();
  const team = store.team();
  const has = included ?? team?.pausedReason !== 'plan';
  if (!connection || !team) {
    const stopped = store.stopped();
    return { connected: false, included: has, ...(stopped ? { stopped } : {}) };
  }
  return {
    connected: true,
    included: has,
    status: connection.status,
    reason: pauseReason(connection, team, has),
    connectedBy: {
      id: team.connectedBy,
      name: team.connectedByName,
      you: team.connectedBy === viewerId,
    },
    rootFolderName: connection.rootName ?? team.folderName,
    rootFolderUrl: connection.rootId ? driveFolderUrl(connection.rootId) : null,
    connectedAt: connection.connectedAt,
    lastSyncedAt: connection.lastSyncedAt,
    syncing: connection.syncing,
    progress: connection.progress,
    items: mirroredItems(store),
  };
}

/** Why it is paused, or null: a reconnect is someone's to do whatever the plan, so its reason wins, then an admin's
 *  own pause, then the plan's. */
export function pauseReason(connection: Connection, team: SpaceConnection, included: boolean) {
  const { pausedReason } = team;
  if (connection.status === 'needs_reconnect')
    return pausedReason === 'admin_left' ? 'admin_left' : 'revoked';
  if (pausedReason === 'admin') return 'admin';
  return included ? null : 'plan';
}

/** What a member reads: that there is one, whose Drive it is, and whether it is paused. */
export function memberAnswer(
  store: MirrorStore,
  viewerId: string,
  included: boolean | null,
): DriveMemberConnectionAnswer {
  const answer = adminAnswer(store, viewerId, included);
  if (!answer.connected) return { view: 'member', connected: false };
  const { name, you } = answer.connectedBy;
  return {
    view: 'member',
    connected: true,
    paused: answer.reason !== null,
    connectedBy: { name, you },
  };
}

export type RenameOutcome = 'ok' | 'not_connected' | 'needs_reconnect' | 'google_failed';

/** Rename the space's folder: in Drive at once when it has been made (else the first pass makes it so named), then
 *  the index's audit row. */
export async function renameFolder(
  rt: Runtime,
  actorId: string,
  folderName: string,
): Promise<RenameOutcome> {
  const { store, index } = rt.deps;
  const connection = store.connection();
  const team = store.team();
  if (!connection || !team) return 'not_connected';
  const from = connection.rootName ?? team.folderName;
  if (from === folderName) return 'ok';
  if (connection.rootId) {
    if (connection.status === 'needs_reconnect') return 'needs_reconnect';
    try {
      const renamed = await rt.drive.updateFile(connection.rootId, { name: folderName });
      rt.guard();
      store.updateConnection({ rootName: renamed.name });
    } catch (err) {
      if (err instanceof NeedsReconnect) return 'needs_reconnect';
      driveWarn('rename-failed', { space: rt.space.id, error: errorKind(err) });
      return 'google_failed';
    }
  }
  store.updateTeam({ folderName });
  try {
    await index.setSpaceMirrored(rt.space.id, 'renamed', { actorId, folderName, from });
  } catch (err) {
    driveWarn('flag-failed', { space: rt.space.id, error: errorKind(err) });
  }
  driveLog('rename', { space: rt.space.id });
  return 'ok';
}

/** How a sync ends: an admin's disconnect, or whoever connected it leaving (`leaving`, accounts' id for that, when it asked). */
export type Ending = {
  actorId: string;
  stopped: DriveStoppedReason | null;
  leaving?: string | null;
};

/** Ends it: the token and every row forgotten before anything is awaited, then the alarm, and the index's flag cleared
 *  with its audit row. The folder and files stay in Drive. Nothing is revoked at Google (the same Google account may
 *  carry another space's sync, and a revoke ends every grant of the client for it) but for a closed account, none of
 *  whose syncs is left. Answers the folder's name, or null when there was no connection. */
export async function endSync(rt: Runtime, ending: Ending): Promise<string | null> {
  const { store, index, scheduler, environment } = rt.deps;
  const connection = store.connection();
  if (!connection) return null;
  const folderName = connection.rootName ?? store.team()?.folderName ?? driveRootName(environment);
  rt.tokens.reset();
  store.clearAll();
  store.setStopped(
    ending.stopped && { reason: ending.stopped, leaving: ending.leaving ?? null, folderName },
  );
  await scheduler.deleteAlarm();
  const revoke =
    ending.stopped === 'closed'
      ? rt.tokens.revokeSealed(rt.key, connection.sealedRefresh).catch(() => false)
      : null;
  try {
    await index.setSpaceMirrored(rt.space.id, ending.stopped ? 'stopped' : 'disconnected', {
      actorId: ending.actorId,
      folderName,
      ...(ending.stopped ? { stopped: ending.stopped } : {}),
    });
  } catch (err) {
    driveWarn('flag-failed', { space: rt.space.id, error: errorKind(err) });
  }
  await revoke;
  driveLog(ending.stopped ? 'stopped' : 'disconnect', {
    space: rt.space.id,
    ...(ending.stopped ? { reason: ending.stopped } : {}),
  });
  return folderName;
}
