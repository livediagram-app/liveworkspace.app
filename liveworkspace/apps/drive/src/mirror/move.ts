// A My Work sync made before syncs belonged to spaces becomes its space's (liveworkspace/docs/specs/005-drive/drive.md
// "Moving a My Work sync"). It was kept under its owner's account id, in the object that id names, and My Work's object
// is still found by that id (mirrorObjectName), so the move is a relabelling in place: the connection's key, the token
// sealed again to it, and the row saying who connected it. No row, folder id or file id moves, so nothing is made,
// uploaded or deleted in Drive for it, and no one reconnects.
//
// Everything is read and sealed first and then written with nothing awaited in between, which a Durable Object commits
// as one: a move cut short left nothing, and one done twice finds nothing to do. What the old two-way sync leaves behind
// (a push channel, a switch of Google account never answered) is cleared after, by the move or by the next pass.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { driveRootName } from '@liveworkspace/drive';
import { importDriveKey, openRefreshToken, sealRefreshToken } from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import type { MirrorDeps, Runtime } from './context';
import { spaceKey, spaceOfKey } from './team';

/** `sealed`, sealed to `from`, sealed again to `to` and checked to open; null when it doesn't open as `from`'s. */
export async function relabel(
  tokenKey: string,
  sealed: string,
  from: string,
  to: string,
): Promise<string | null> {
  const key = await importDriveKey(tokenKey);
  const token = key && (await openRefreshToken(key, from, sealed));
  if (!key || !token) return null;
  const again = await sealRefreshToken(key, to, token);
  return (await openRefreshToken(key, to, again)) === token ? again : null;
}

/** Whether the connection here is still an account's own. */
export const needsMove = (deps: MirrorDeps): boolean => {
  const connection = deps.store.connection();
  return connection !== null && spaceOfKey(connection.key) === null;
};

export async function moveToSpace(deps: MirrorDeps): Promise<void> {
  const { store, index } = deps;
  const before = store.connection();
  if (!before || spaceOfKey(before.key) !== null) return;
  const accountId = before.key;
  const spaceId = myWorkId(accountId);
  const key = spaceKey(spaceId);
  const sealed = await relabel(deps.tokenKey, before.sealedRefresh, accountId, key);
  // Their name now, for "Connected by"; unknown, the next pass asks again (team.ts spaceGate).
  const { name } = await index.spaceAccess(spaceId, accountId);
  const now = store.connection();
  // Disconnected, or moved by another call, while those answered.
  if (now?.key !== accountId || now.sealedRefresh !== before.sealedRefresh) return;
  const folderName = now.rootName ?? driveRootName(deps.environment);
  // From here to the last write nothing is awaited.
  store.setTeam({
    teamId: spaceId,
    connectedBy: accountId,
    connectedByName: name ?? '',
    folderName,
  });
  store.updateConnection({ key, ...(sealed ? { sealedRefresh: sealed } : {}) });
  if (!sealed) {
    // DRIVE_TOKEN_KEY changed since: unreadable before the move too, so only a new consent helps.
    driveWarn('move token-unreadable', { space: spaceId });
    store.updateConnection({ status: 'needs_reconnect', syncing: false, progress: null });
  }
  const revoked = !sealed || now.status === 'needs_reconnect';
  store.updateTeam({
    pausedReason: revoked ? 'revoked' : store.earlierPlanPause() ? 'plan' : null,
  });
  driveLog('moved-to-space', {
    space: spaceId,
    items: store.rows().length,
    root: now.rootId ?? 'none',
  });
  try {
    await index.setSpaceMirrored(spaceId, 'noted', { actorId: accountId, folderName });
  } catch (err) {
    driveWarn('flag-failed', { space: spaceId, error: errorKind(err) });
  }
}

/** What the old two-way sync leaves, cleared at the next pass: its push channel closed (it lapses within a week
 *  anyway) and a switch of Google account nobody confirmed dropped, its grant revoked. Best effort, once. */
export async function clearLeftovers(rt: Runtime): Promise<void> {
  const { store, tokenKey } = rt.deps;
  const left = store.takeLeftovers();
  if (!left) return;
  if (left.channelId && left.channelResource) {
    try {
      await rt.drive.stopChannel({ id: left.channelId, resourceId: left.channelResource });
      driveLog('channel-stopped', { space: rt.space.id });
    } catch (err) {
      rt.guard();
      driveWarn('channel-stop-failed', { space: rt.space.id, error: errorKind(err) });
    }
  }
  const owner = myWorkOwner(rt.space.id);
  const pending =
    left.pendingSealed && owner && (await relabel(tokenKey, left.pendingSealed, owner, rt.key));
  if (pending) await rt.tokens.revokeSealed(rt.key, pending);
}
