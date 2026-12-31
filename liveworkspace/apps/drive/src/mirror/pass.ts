// One pass (liveworkspace/docs/specs/005-drive/drive.md "The service", "Cadence"), run by the object's alarm: the gate
// (who connected it, and the plan), a token, the space's folder, its picture from the index (what changed, or whole:
// picture.ts), Drive read back to be put right (behind changes.getStartPageToken), then outbound in batches of
// DRIVE_PASS_MAX_WRITES, and the next alarm: the next batch straight away (after the write interval once
// DRIVE_PASS_STALLS_MAX passes in a row moved nothing on), else the soonest of the next content write that falls due
// and the fallback check.

import {
  backoffHit,
  DRIVE_FALLBACK_CHECK_MS,
  DRIVE_PASS_CONTINUE_MS,
  DRIVE_PASS_MAX_WRITES,
  DRIVE_PASS_STALLS_MAX,
  fallbackCheckMs,
  planOutbound,
  writeIntervalMs,
} from '@liveworkspace/drive';
import { roomAlarmAt } from '@liveworkspace/api-kit/room-alarm';
import { DriveApiError } from '@liveworkspace/drive/server';
import { driveLog, driveWarn, errorKind } from '../log';
import { PassAborted, type Runtime } from './context';
import { adoptExisting } from './inbound';
import { BudgetSpent } from './meter';
import { clearLeftovers } from './move';
import { runOutbound } from './outbound';
import { PassState } from './pass-state';
import type { Connection, StoredRow } from './store';
import { ensureRoot, readBack, spaceGate } from './team';
import { NeedsReconnect } from './tokens';

type PassOutcome =
  // Finished, or stopped at the batch limit (`more`); `stalled` when it stopped short with nothing moved on.
  | { kind: 'done'; more: boolean; nextDueAt: number | null; stalled?: true }
  // Failed; the next pass tries again after `retryAt`.
  | { kind: 'failed'; retryAt: number }
  // Nothing to schedule: disconnected meanwhile, paused by an admin, or the grant needs a new consent.
  | { kind: 'stopped' }
  // Whoever connected it has left the space: it ends (Mirror.alarm).
  | { kind: 'left' }
  // Paused for its space's plan (team.ts spaceGate): nothing done, checked again at the fallback interval.
  | { kind: 'paused' };

// A pass that stops short moved something on when it wrote or dropped a row, moved the page token or the root, or
// moved a whole read of the picture on (picture.ts). One that didn't would repeat the same work next time (a budget
// the gate and a read of what changed alone spend, say).
function movedOn(
  rt: Runtime,
  before: Connection,
  state: PassState | null,
  pictureBefore: string,
): boolean {
  const { store } = rt.deps;
  const after = store.connection();
  return (
    (state?.writes ?? 0) > 0 ||
    after?.pageToken !== before.pageToken ||
    after?.rootId !== before.rootId ||
    store.pictureReadMark() !== pictureBefore
  );
}

// More to do: continue, marked stalled when nothing moved on.
function more(moved: boolean): PassOutcome {
  return moved
    ? { kind: 'done', more: true, nextDueAt: null }
    : { kind: 'done', more: true, nextDueAt: null, stalled: true };
}

export async function runPass(rt: Runtime): Promise<PassOutcome> {
  const { store, now: clock } = rt.deps;
  const connection = store.connection();
  if (!connection || connection.status === 'needs_reconnect') return { kind: 'stopped' };
  store.updateConnection({ syncing: true });
  const flush = connection.flushNext;
  // Where a whole read of the picture stood: one moved on is progress, even with nothing else done.
  const pictureBefore = store.pictureReadMark();
  let state: PassState | null = null;
  try {
    const gate = await spaceGate(rt);
    if (gate === 'left') return { kind: 'left' };
    if (gate === 'paused') return { kind: 'stopped' };
    if (gate === 'plan') return { kind: 'paused' };
    await rt.tokens.get();
    await clearLeftovers(rt);
    const root = await ensureRoot(rt, connection);
    // What changed since the last pass, or the whole picture on Check now, for a fresh root, or when due (picture.ts).
    let picture = await rt.index.picture({ full: flush || root.fresh });
    state = PassState.build(rt, rt.index, root.rootId, picture);
    const adopted = root.fresh ? await adoptExisting(state) : 0;
    await readBack(state);
    if (adopted > 0) picture = await state.reread();
    const rows = new Map<string, StoredRow>(
      store.rows().flatMap((r) => (r.kind === 'item' ? [[r.id, r]] : [])),
    );
    store.noteSeen(picture.items, rows);

    const now = clock();
    const backoff = store.connection()?.backoff ?? connection.backoff;
    const plan = planOutbound(state.snapshot, {
      now,
      flush,
      writeIntervalMs: writeIntervalMs(backoff, now),
    });
    const run = await runOutbound(state, plan.ops, DRIVE_PASS_MAX_WRITES);
    rt.guard();
    const before = store.connection()?.progress ?? null;
    const done = (before?.done ?? 0) + run.written;
    const total = Math.max(before?.total ?? 0, (before?.done ?? 0) + plan.ops.length);
    store.updateConnection({
      syncing: run.more,
      progress: run.more ? { done, total } : null,
      status: 'ok',
      lastPassAt: clock(),
      ...(run.more ? {} : { lastSyncedAt: clock(), flushNext: false }),
    });
    driveLog('pass', {
      space: rt.space.id,
      out: run.written,
      more: run.more,
      used: rt.meter.used,
    });
    const outcome: PassOutcome = { kind: 'done', more: run.more, nextDueAt: plan.nextDueAt };
    if (run.more && run.written === 0 && !movedOn(rt, connection, state, pictureBefore))
      outcome.stalled = true;
    return outcome;
  } catch (err) {
    return failed(rt, err, () => movedOn(rt, connection, state, pictureBefore));
  }
}

function failed(rt: Runtime, err: unknown, moved: () => boolean): PassOutcome {
  const { store, now: clock } = rt.deps;
  if (err instanceof PassAborted) return { kind: 'stopped' };
  if (err instanceof BudgetSpent) {
    // Not a failure: the rest is the next alarm's. Rows written so far stand.
    driveLog('budget-spent', { space: rt.space.id, used: rt.meter.used });
    store.updateConnection({ syncing: true, status: 'ok', lastPassAt: clock() });
    return more(moved());
  }
  if (err instanceof NeedsReconnect) {
    store.updateConnection({ syncing: false, progress: null });
    return { kind: 'stopped' };
  }
  const now = clock();
  let backoff = store.connection()?.backoff;
  if (err instanceof DriveApiError && err.isRateLimit && backoff) {
    backoff = backoffHit(backoff, now);
    driveWarn('backoff', { space: rt.space.id, status: err.status, level: backoff.level });
  } else {
    driveWarn('pass-failed', { space: rt.space.id, error: errorKind(err) });
  }
  store.updateConnection({
    syncing: false,
    progress: null,
    status: 'error',
    lastPassAt: now,
    ...(backoff ? { backoff } : {}),
  });
  return {
    kind: 'failed',
    retryAt: now + writeIntervalMs(backoff ?? { level: 0, lastErrorAt: null }, now),
  };
}

/** When the next pass runs, or null for none. An earlier alarm already set (a signal during the pass) stands. `stalls`
 *  counts the passes in a row, this one included, that stopped short with nothing moved on. */
export function nextPassAt(
  connection: Connection | null,
  outcome: PassOutcome,
  now: number,
  stalls = 0,
): number | null {
  if (!connection || connection.status === 'needs_reconnect') return null;
  if (outcome.kind === 'stopped' || outcome.kind === 'left') return null;
  // Paused for its plan: no pass ran, so the fallback check is counted from now, never from the last pass.
  if (outcome.kind === 'paused') return roomAlarmAt(now + DRIVE_FALLBACK_CHECK_MS, now);
  const candidates = [
    (connection.lastPassAt ?? now) +
      fallbackCheckMs(connection.backoff, now, DRIVE_FALLBACK_CHECK_MS),
  ];
  if (outcome.kind === 'failed') candidates.push(outcome.retryAt);
  if (outcome.kind === 'done' && outcome.more) {
    candidates.push(
      now +
        (stalls >= DRIVE_PASS_STALLS_MAX
          ? writeIntervalMs(connection.backoff, now)
          : DRIVE_PASS_CONTINUE_MS),
    );
  }
  if (outcome.kind === 'done' && outcome.nextDueAt !== null) candidates.push(outcome.nextDueAt);
  // Never sooner than a second from now, so a pass due at once can't fire the alarm back to back.
  return roomAlarmAt(Math.min(...candidates), now);
}
