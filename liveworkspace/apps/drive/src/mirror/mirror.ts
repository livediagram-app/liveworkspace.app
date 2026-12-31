// A space's Google Drive sync (liveworkspace/docs/specs/005-drive/drive.md "The service"): everything its Durable Object
// answers, as a plain class over injected deps (context.ts), so the object (durable-object.ts) only wires the runtime in
// and the tests drive this directly. Each call names the space's key; the connection row remembers whose it is, and the
// alarm reads it from there. A My Work sync made before syncs belonged to spaces is moved first, whatever woke it
// (move.ts).
//
// The object runs one alarm at a time, but a call can land while a pass waits on Google or the index. Whatever ends
// the sync bumps `epoch`, and work begun before it stops at its next request to Google and its next row write
// (Runtime.guard). A request already on its way is waited for (`quiet`), so once a stop has answered, nothing more
// reaches that Drive.

import {
  DRIVE_CHECK_MIN_GAP_MS,
  DRIVE_PASS_DEBOUNCE_MS,
  DRIVE_STATE_TTL_MS,
  type DriveAdminConnectionAnswer,
  type DriveErrorCode,
  type DriveMemberConnectionAnswer,
  type DriveOpenAnswer,
  type DriveSpaceSync,
  type DriveStoppedReason,
} from '@liveworkspace/drive';
import { createDriveClient } from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import { importCopy, resolveOpen, type ImportOutcome, type OpenTarget } from '../open';
import { marksAnswer } from './answers';
import { connect, type ConnectOutcome } from './connect';
import { PassAborted, type MirrorDeps, type Runtime } from './context';
import { meteredDoors, meteredFetch, SubrequestMeter } from './meter';
import { moveToSpace, needsMove } from './move';
import { nextPassAt, runPass } from './pass';
import { DRIVE_PICTURE_RECHECKS_MAX, drivePicturePagesPerPass, pictureIndex } from './picture';
import {
  adminAnswer,
  endSync,
  memberAnswer,
  pauseReason,
  renameFolder,
  spaceOfKey,
  type Ending,
  type RenameOutcome,
} from './team';
import { NeedsReconnect, NotConnected, TokenSource } from './tokens';

type Refusal = { refused: DriveErrorCode };

/** What the index's signal says changed, beyond "something": the items it moved or deleted for good (which a read
 *  of what changed can't see), or that the next read must be whole. */
export type SignalChange = { itemIds?: readonly string[]; full?: boolean };

/** A connect: connected, or refused because another admin's is there (or is being made right now). */
export type SpaceConnectOutcome = ConnectOutcome | { outcome: 'team_already_connected' };

/** The admin acting on a space's sync: their account id and their name now. */
export type SpaceAdmin = { id: string; name: string };

export class Mirror {
  private readonly deps: MirrorDeps;
  private readonly tokens: TokenSource;
  private epoch = 0;
  // Passes in a row that stopped short with nothing moved on (pass.ts `stalled`). In memory: a fresh object starts
  // again at 0, so at worst DRIVE_PASS_STALLS_MAX quick passes per write interval.
  private stalls = 0;
  // A connect in flight: the admin whose consent is being exchanged, until when. Taken before any await, so of two
  // admins connecting at once only one reaches Google; the connection row is the claim after.
  private claim: { by: string; until: number } | null = null;
  // The move in hand (move.ts), one for every call that found it needed.
  private moving: Promise<void> | null = null;
  // Requests to Google on their way (their uploads included), for a stop to wait for.
  private readonly sending = new Set<Promise<unknown>>();

  constructor(deps: MirrorDeps) {
    this.deps = deps;
    this.tokens = new TokenSource(deps);
  }

  private runtime(key: string, adminId?: string): Runtime {
    const epoch = this.epoch;
    const space = {
      id: spaceOfKey(key) ?? '',
      adminId: adminId ?? this.deps.store.team()?.connectedBy ?? '',
    };
    const { tokens } = this;
    const { google, index, doors } = this.deps;
    // A fresh budget for each pass and each call: every one is its own invocation.
    const meter = this.deps.newMeter?.() ?? new SubrequestMeter();
    const guard = () => {
      if (this.epoch !== epoch) throw new PassAborted();
    };
    const googleFetch = meteredFetch(google.fetch ?? ((input, init) => fetch(input, init)), meter);
    const guardedFetch: typeof fetch = async (input, init) => {
      guard();
      const request = googleFetch(input, init);
      this.sending.add(request);
      try {
        const response = await request;
        // Stopped while Google answered: nothing of it is acted on.
        guard();
        return response;
      } finally {
        this.sending.delete(request);
      }
    };
    return {
      deps: this.deps,
      key,
      space,
      tokens,
      meter,
      drive: createDriveClient({ ...google, fetch: guardedFetch }, (opts) => tokens.get(opts)),
      index: pictureIndex(
        index.forSpace(space.id, space.adminId, meter),
        this.deps.store,
        this.deps.now,
        drivePicturePagesPerPass(meter.budget),
      ),
      doors: meteredDoors(doors, meter),
      guard,
    };
  }

  // Before anything else, whatever woke the object: a sync still an account's own becomes its space's.
  private async settle(): Promise<void> {
    if (!needsMove(this.deps)) return;
    this.moving ??= moveToSpace(this.deps).finally(() => {
      this.moving = null;
    });
    await this.moving;
  }

  // Every request to Google begun before the epoch moved on has been answered, or has failed.
  private async quiet(): Promise<void> {
    await Promise.allSettled(this.sending);
  }

  // The connection, if it is this space's. A row naming another (never expected: objects are by space) is refused
  // rather than acted on.
  private connection(key: string) {
    const connection = this.deps.store.connection();
    if (connection && connection.key !== key) {
      driveWarn('space-mismatch', { space: key });
      return null;
    }
    return connection;
  }

  // Another admin's connect in flight.
  private claimedByOther(adminId: string): boolean {
    const { claim } = this;
    return claim !== null && claim.until > this.deps.now() && claim.by !== adminId;
  }

  /** An admin's connect: refused while another admin's connection is there, or another admin's connect is in flight (the
   *  claim, taken before any await); the same admin again is a reconnect. */
  async connect(
    key: string,
    admin: SpaceAdmin,
    code: string,
    redirectUri: string,
    folderName: string,
  ): Promise<SpaceConnectOutcome> {
    await this.settle();
    const existing = this.deps.store.connection();
    if (!spaceOfKey(key) || (existing && existing.key !== key)) return { outcome: 'google_failed' };
    const team = this.deps.store.team();
    if ((team && team.connectedBy !== admin.id) || this.claimedByOther(admin.id)) {
      driveLog('connect', { space: key, outcome: 'team_already_connected' });
      return { outcome: 'team_already_connected' };
    }
    const mine = { by: admin.id, until: this.deps.now() + DRIVE_STATE_TTL_MS };
    this.claim = mine;
    try {
      const rt = this.runtime(key, admin.id);
      return await connect(rt, code, redirectUri, { by: admin.id, name: admin.name, folderName });
    } finally {
      if (this.claim === mine) this.claim = null;
    }
  }

  /** Whether it is connected by someone other than `adminId` (Connect is then refused up front). */
  async takenBy(key: string, adminId: string): Promise<boolean> {
    await this.settle();
    const team = this.connection(key) ? this.deps.store.team() : null;
    return (team !== null && team.connectedBy !== adminId) || this.claimedByOther(adminId);
  }

  /** What the space's admins read, with its tier now (`included`; null when unknown). */
  async summary(
    key: string,
    viewerId: string,
    included: boolean | null,
  ): Promise<DriveAdminConnectionAnswer> {
    await this.settle();
    this.connection(key);
    return adminAnswer(this.deps.store, viewerId, included);
  }

  /** What its members read. */
  async memberSummary(
    key: string,
    viewerId: string,
    included: boolean | null,
  ): Promise<DriveMemberConnectionAnswer> {
    await this.settle();
    this.connection(key);
    return memberAnswer(this.deps.store, viewerId, included);
  }

  /** Any admin renames the space's folder. */
  async rename(key: string, actorId: string, folderName: string): Promise<RenameOutcome> {
    await this.settle();
    if (!this.connection(key)) return 'not_connected';
    return renameFolder(this.runtime(key), actorId, folderName);
  }

  /** Any admin pauses it, or resumes it: paused, nothing is sent until someone resumes it; resumed, the next pass reads
   *  the whole picture and catches up. One that needs reconnecting is paused already, and stays so. False with no
   *  connection. */
  async pause(key: string, actorId: string, paused: boolean): Promise<boolean> {
    await this.settle();
    const connection = this.connection(key);
    const { store, index, scheduler } = this.deps;
    const team = store.team();
    if (!connection || !team) return false;
    const isPaused = team.pausedReason === 'admin';
    if (connection.status === 'needs_reconnect' || isPaused === paused) return true;
    // A pass in hand finishes the file it is on, recorded as any is, and stops there (outbound.ts).
    store.updateTeam({ pausedReason: paused ? 'admin' : null });
    store.updateConnection({ syncing: false, progress: null });
    if (paused) {
      await scheduler.deleteAlarm();
    } else {
      store.stalePicture();
      await scheduler.setAlarm(this.deps.now());
    }
    try {
      await index.setSpaceMirrored(team.teamId, paused ? 'paused' : 'resumed', {
        actorId,
        folderName: connection.rootName ?? team.folderName,
      });
    } catch (err) {
      driveWarn('flag-failed', { space: team.teamId, error: errorKind(err) });
    }
    driveLog(paused ? 'paused' : 'resumed', { space: team.teamId });
    return true;
  }

  // Ends it, whatever is in hand, and answers once nothing more can reach that Drive.
  private async end(key: string, ending: Ending): Promise<string | null> {
    this.epoch += 1;
    const [folderName] = await Promise.all([endSync(this.runtime(key), ending), this.quiet()]);
    return folderName;
  }

  /** Any admin disconnects it, whoever connected it. */
  async disconnect(key: string, actorId: string): Promise<boolean> {
    await this.settle();
    if (!this.connection(key)) return false;
    return (await this.end(key, { actorId, stopped: null })) !== null;
  }

  /** `personId` is about to leave the space, or close their account (drive.md "When it stops"): a sync into their Drive
   *  ends now, and a connect of theirs still in flight comes to nothing. Answers the folder's name, or null when it
   *  wasn't theirs. Asked again for the same `leaving` (its answer was lost), it names the folder again. */
  async leaving(
    key: string,
    personId: string,
    reason: DriveStoppedReason,
    actorId: string,
    leaving: string | null = null,
  ): Promise<string | null> {
    await this.settle();
    const theirs = this.connection(key) && this.deps.store.team()?.connectedBy === personId;
    if (theirs) return this.end(key, { actorId, stopped: reason, leaving });
    if (this.claim?.by === personId) {
      this.epoch += 1;
      this.claim = null;
    }
    const stopped = leaving === null ? null : this.deps.store.stoppedBy(leaving);
    // The first ask may be waiting still for a request on its way.
    if (stopped !== null) await this.quiet();
    return stopped;
  }

  /** Something changed (the index's signal): a pass DRIVE_PASS_DEBOUNCE_MS from now, unless one is already due sooner.
   *  The items the index names are kept for that pass's read (one over the most it reads one by one is enough to say
   *  "read whole"), so a burst of moves is one pass that reads each, or reads whole once. */
  async signal(key: string, change: SignalChange = {}): Promise<void> {
    await this.settle();
    const connection = this.connection(key);
    // Paused by an admin, or needing a reconnect: whatever starts it again reads the whole picture.
    if (!connection || connection.status === 'needs_reconnect') return;
    if (this.deps.store.team()?.pausedReason === 'admin') return;
    const now = this.deps.now();
    if (change.full) this.deps.store.stalePicture();
    else if (change.itemIds?.length)
      this.deps.store.addPictureRechecks(change.itemIds, now, DRIVE_PICTURE_RECHECKS_MAX + 1);
    const at = now + DRIVE_PASS_DEBOUNCE_MS;
    const existing = await this.deps.scheduler.getAlarm();
    if (existing === null || existing > at) await this.deps.scheduler.setAlarm(at);
  }

  /** The space's card opened, or Sync Now: a pass now, writing every changed item, unless one is running or finished in
   *  the last 30 s, or it is paused. */
  async check(key: string): Promise<{ ok: true } | Refusal> {
    await this.settle();
    const connection = this.connection(key);
    if (!connection) return { refused: 'not_connected' };
    const now = this.deps.now();
    const recent =
      connection.lastPassAt !== null && now - connection.lastPassAt < DRIVE_CHECK_MIN_GAP_MS;
    const still =
      connection.status === 'needs_reconnect' || this.deps.store.team()?.pausedReason === 'admin';
    if (!still && !connection.syncing && !recent) {
      this.deps.store.updateConnection({ flushNext: true });
      await this.deps.scheduler.setAlarm(now);
      driveLog('check', { space: key });
    }
    return { ok: true };
  }

  /** What the Explorer shows of it: whose Drive and whether it is paused, and for an admin (`runs`) each item's mark,
   *  what the next pass will write, and when it is due. Null with no connection. */
  async sync(key: string, viewerId: string, runs: boolean): Promise<DriveSpaceSync | null> {
    await this.settle();
    const { store } = this.deps;
    const connection = this.connection(key);
    const team = store.team();
    if (!connection || !team) return null;
    const reason = pauseReason(connection, team, team.pausedReason !== 'plan');
    return {
      space: team.teamId,
      connectedBy: { name: team.connectedByName, you: team.connectedBy === viewerId },
      paused: reason !== null,
      admin: runs
        ? {
            ...marksAnswer(store, connection, await this.deps.scheduler.getAlarm()),
            status: connection.status,
            reason,
          }
        : null,
    };
  }

  // Open with reads a file with the grant of the person who opened it, never another admin's.
  private opens(key: string, personId: string): boolean {
    return this.connection(key) !== null && this.deps.store.team()?.connectedBy === personId;
  }

  async open(key: string, personId: string, target: OpenTarget): Promise<DriveOpenAnswer> {
    await this.settle();
    if (!this.opens(key, personId)) return { action: 'allow_access' };
    return resolveOpen(this.runtime(key), target);
  }

  async importFile(key: string, personId: string, target: OpenTarget): Promise<ImportOutcome> {
    await this.settle();
    if (!this.opens(key, personId)) return { refused: 'not_connected' };
    try {
      return await importCopy(this.runtime(key), personId, target);
    } catch (err) {
      if (err instanceof NeedsReconnect || err instanceof NotConnected)
        return { refused: 'not_connected' };
      throw err;
    }
  }

  /** The alarm: a pass, then the next alarm. Never throws, so the runtime never retries a pass on its own. */
  async alarm(): Promise<void> {
    try {
      await this.settle();
    } catch (err) {
      // Nothing was moved: tried again at the next pass, and no pass runs until it is.
      driveWarn('move-failed', { error: errorKind(err) });
      await this.deps.scheduler.setAlarm(this.deps.now() + DRIVE_CHECK_MIN_GAP_MS);
      return;
    }
    const connection = this.deps.store.connection();
    if (!connection) return;
    const space = connection.key;
    const rt = this.runtime(space);
    let outcome;
    try {
      outcome = await runPass(rt);
    } catch (err) {
      driveWarn('alarm-failed', { space, error: errorKind(err) });
      outcome = { kind: 'failed' as const, retryAt: this.deps.now() + DRIVE_CHECK_MIN_GAP_MS };
    }
    if (outcome.kind === 'left') {
      await this.end(space, { actorId: rt.space.adminId, stopped: 'left' });
      return;
    }
    this.stalls = outcome.kind === 'done' && outcome.stalled ? this.stalls + 1 : 0;
    if (this.stalls > 0) driveWarn('pass-stalled', { space, stalls: this.stalls });
    const after = this.deps.store.connection();
    if (!after) return;
    const next = nextPassAt(after, outcome, this.deps.now(), this.stalls);
    const existing = await this.deps.scheduler.getAlarm();
    if (next === null) {
      // Needs reconnecting: nothing runs until a new consent.
      if (after.status === 'needs_reconnect' && existing !== null)
        await this.deps.scheduler.deleteAlarm();
      return;
    }
    if (existing === null || existing > next) await this.deps.scheduler.setAlarm(next);
  }
}
