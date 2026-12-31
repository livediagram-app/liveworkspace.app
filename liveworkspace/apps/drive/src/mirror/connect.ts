// An admin connects their Google Drive for a space (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): the code
// exchanged, the refresh token sealed to the space, and who connected it recorded. The same Google account again is a
// reconnect and keeps the folder; another one starts a fresh folder in its Drive, the old one left where it is.

import { NO_BACKOFF } from '@liveworkspace/drive';
import {
  exchangeCode,
  fetchGoogleAccountId,
  importDriveKey,
  sealRefreshToken,
} from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import { PassAborted, type Runtime } from './context';

export type ConnectOutcome = {
  outcome: 'connected' | 'no_refresh_token' | 'google_failed';
};

/** Who is connecting it, their name now, and the folder's name they chose. */
export type SpaceConnect = { by: string; name: string; folderName: string };

export async function connect(
  rt: Runtime,
  code: string,
  redirectUri: string,
  who: SpaceConnect,
): Promise<ConnectOutcome> {
  const { deps, key: space, tokens } = rt;
  const { store, google } = deps;
  const now = deps.now();
  let exchange: Awaited<ReturnType<typeof exchangeCode>>;
  let account: string;
  try {
    exchange = await exchangeCode(google, code, redirectUri, now);
    // Which Google account consented: another one than before must not inherit this one's folder and rows.
    account = await fetchGoogleAccountId(google, exchange.accessToken);
  } catch (err) {
    driveWarn('connect exchange-failed', { space, error: errorKind(err) });
    return { outcome: 'google_failed' };
  }
  const existing = store.connection();
  const otherAccount = existing !== null && existing.googleAccount !== account;
  // Google sends a refresh token only with prompt=consent. Without one, a connection would be hollow, and a stored
  // one from another account would act for the wrong account.
  if (!exchange.refreshToken && (!existing || otherAccount)) {
    driveLog('connect', { space, outcome: 'no_refresh_token' });
    return { outcome: 'no_refresh_token' };
  }
  const sealed = exchange.refreshToken
    ? await sealRefreshToken((await importDriveKey(deps.tokenKey))!, space, exchange.refreshToken)
    : null;
  try {
    // They left the space while Google answered (Mirror.leaving): nothing is stored. Nothing awaits from here to the
    // last write, so nothing comes between.
    rt.guard();
  } catch (err) {
    if (!(err instanceof PassAborted)) throw err;
    driveLog('connect', { space, outcome: 'aborted' });
    return { outcome: 'google_failed' };
  }
  if (!existing) {
    store.createConnection({
      key: space,
      sealedRefresh: sealed!,
      googleAccount: account,
      connectedAt: now,
    });
  } else {
    if (otherAccount) {
      tokens.reset();
      store.clearRows();
      store.updateConnection({
        googleAccount: account,
        rootId: null,
        rootName: null,
        pageToken: null,
        backoff: NO_BACKOFF,
        progress: null,
        syncing: false,
      });
    }
    store.updateConnection({ ...(sealed ? { sealedRefresh: sealed } : {}), status: 'ok' });
  }
  store.setTeam({
    teamId: rt.space.id,
    connectedBy: who.by,
    connectedByName: who.name,
    folderName: who.folderName,
  });
  store.setStopped(null);
  tokens.prime(exchange.accessToken, exchange.expiresAt);
  try {
    await deps.index.setSpaceMirrored(rt.space.id, 'connected', {
      actorId: who.by,
      folderName: who.folderName,
    });
  } catch (err) {
    // The next pass sets the flag again (team.ts spaceGate).
    driveWarn('flag-failed', { space, error: errorKind(err) });
  }
  // Unless they left meanwhile: the first pass, now.
  if (store.connection()) await deps.scheduler.setAlarm(deps.now());
  const outcome = !existing ? 'connected' : otherAccount ? 'new-account' : 'reconnected';
  driveLog('connect', { space, outcome });
  return { outcome: 'connected' };
}
