// My Work's plan and its mirror (liveworkspace/docs/specs/005-drive/drive.md "Pro"): the gate a person's pass meets
// first, the same check for a call that writes to Drive outside a pass, and what Cloud Sync reads. A team's gate, which
// asks about its admin too, is team.ts's.

import type { DriveConnectionAnswer, DriveEnvironment } from '@liveworkspace/drive';
import { driveLog } from '../log';
import { connectionAnswer } from './answers';
import type { Runtime } from './context';
import type { MirrorStore } from './store';

/**
 * Before a person's pass does anything, one call to the index: My Work must be on Pro. On Free the mirror pauses, its
 * status left as it was, before a token, the picture or Drive is touched: nothing is written, binned, deleted or read
 * back, and the object checks again at the fallback interval. Back on Pro the mark goes and the picture is read whole,
 * so every change made meanwhile reaches Drive. While the tier can't be learnt, a paused mirror stays paused and a
 * running one runs.
 */
export async function personGate(rt: Runtime): Promise<'plan' | null> {
  const { store, index } = rt.deps;
  const included = await index.personIncluded(rt.personId, rt.meter);
  // A disconnect or a switch while the index answered: this pass is no longer the connection's.
  rt.guard();
  const paused = store.connection()?.pausedReason === 'plan';
  if (included === false || (included === null && paused)) {
    if (!paused) driveLog('plan-paused', { person: rt.personId });
    store.updateConnection({ pausedReason: 'plan', syncing: false, progress: null });
    return 'plan';
  }
  if (paused) {
    store.updateConnection({ pausedReason: null });
    store.stalePicture();
    driveLog('plan-resumed', { person: rt.personId });
  }
  return null;
}

/** Whether a call may write to a person's Drive outside a pass, by the gate's rule; it changes no mark, so the next
 *  pass still finds the pause to lift. */
export async function planRefusal(rt: Runtime): Promise<'needs_pro' | 'plan_unavailable' | null> {
  const included = await rt.deps.index.personIncluded(rt.personId, rt.meter);
  if (included === false) return 'needs_pro';
  if (included === null && rt.deps.store.connection()?.pausedReason === 'plan')
    return 'plan_unavailable';
  return null;
}

/** What Cloud Sync reads. `included` is My Work's tier now, null when it can't be learnt: a mirror still marked paused
 *  then reads as paused. Read from the tier, so a downgrade shows before the next pass. */
export function personAnswer(
  store: MirrorStore,
  environment: DriveEnvironment,
  now: number,
  included: boolean | null,
): DriveConnectionAnswer {
  const base = connectionAnswer(store, environment, now);
  const has = included ?? store.connection()?.pausedReason !== 'plan';
  if (!base.connected) return { connected: false, included: has };
  const reason = has || base.status === 'needs_reconnect' ? null : 'plan';
  return { ...base, included: has, reason };
}
