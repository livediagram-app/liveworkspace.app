// The sheet store's part in the plan's queue of waiting changes (docs/specs/007-editor/offline-changes.md; blueprint
// offline-changes.md "Sheets"): whether a change joins it now, keeping one (as the session's role allows), letting
// one go once settled, and the wait before trying again.
import type { SheetWrite } from '@liveplanner/sheets';
import { getOnline } from '@liveworkspace/workbench/lib/online-status';
import type { PlanQueue, QueuedChange, SheetWriteFlags } from '@/lib/offline-queue/plan-queue';
import { sheetOpMayWait, type SheetQueueRights } from '@/lib/offline-queue/queue-roles';
import { waitOrReconnect } from '@/lib/offline-queue/reconnect';
import { SHEET_WRITE_RETRY_MAX_MS, sheetWriteRetryMs } from './sheet-write-retry';
import type { Pending } from './sheet-store-types';

export type SheetChange = Extract<QueuedChange, { store: 'sheets' }>;

export type SheetQueueDeps = { queue?: PlanQueue | null; rights?: SheetQueueRights };

// One change's parts, as SheetStore.writeAll plans them.
type PlannedSheetWrite = {
  sheetId: string;
  parts: SheetWrite[];
  ids: { wid: string; seq: number; sendId: string }[];
};

/** A pending write as the queue holds it. */
export const waitingWrite = (
  sheetId: string,
  { wid, seq, write, flags, sendId }: Pending,
): SheetChange => ({
  id: wid,
  seq,
  store: 'sheets',
  op: 'write',
  sheetId,
  write,
  flags,
  ...(sendId ? { sendId } : {}),
});

export class SheetQueueKeeper {
  private readonly deps: () => SheetQueueDeps;
  private readonly wait: (ms: number) => Promise<void>;
  private readonly onTheirWay = new Map<string, SheetChange>();

  constructor(deps: () => SheetQueueDeps, wait: (ms: number) => Promise<void>) {
    this.deps = deps;
    this.wait = wait;
  }

  /** Whether a change made now joins the queue at once: offline, or older sheet changes already wait. O(1). */
  waitsNow(): boolean {
    const queue = this.deps().queue;
    return !!queue && (!getOnline() || queue.count('sheets') > 0);
  }

  /** Keeps a change in the queue when this session may (its role); false only when the queue is full. A change the
   *  role may not keep still goes from this tab's memory. */
  keep(change: SheetChange): boolean {
    const { queue } = this.deps();
    return !queue || !this.mayWait(change) || queue.add(change) === 'ok';
  }

  /** A new sheet or a deletion on its way; it is until `forget`. */
  sending(change: SheetChange): void {
    this.onTheirWay.set(change.id, change);
    this.sent(change.id);
  }

  /** A write goes to the server, until `forget`. */
  sent(id: string): void {
    this.deps().queue?.sent(id);
  }

  /** The page goes, or is hidden: what is on its way (`writes` with the new sheets and deletions) is kept in the
   *  browser until it is answered (offline-changes.md "As the page goes"). */
  park(writes: readonly SheetChange[]): void {
    const { queue } = this.deps();
    if (!queue) return;
    queue.park([...this.onTheirWay.values(), ...writes].filter((c) => this.mayWait(c)));
  }

  private mayWait(change: SheetChange): boolean {
    const write = change.op === 'write' ? change.write : undefined;
    const rights = this.deps().rights ?? { cells: false, shape: false };
    return sheetOpMayWait(rights, change.op, write);
  }

  /** Every part of a change into the queue, or none of them. */
  keepAll(plan: readonly PlannedSheetWrite[], flags: SheetWriteFlags): boolean {
    const kept: string[] = [];
    for (const { sheetId, parts, ids } of plan) {
      for (let i = 0; i < parts.length; i++) {
        const change = waitingWrite(sheetId, { ...ids[i]!, write: parts[i]!, flags });
        if (!this.keep(change)) {
          this.deps().queue?.remove(kept);
          return false;
        }
        kept.push(change.id);
      }
    }
    return true;
  }

  /** A change settled (stored, refused, or confirmed by the room): it waits no more. O(1) when nothing waits. */
  forget(id: string): void {
    this.onTheirWay.delete(id);
    this.deps().queue?.remove([id]);
  }

  /** The changes a reload kept, oldest first. */
  kept(): SheetChange[] {
    return (this.deps().queue?.changes('sheets') ?? []) as SheetChange[];
  }

  /** The wait before trying again: doubling while the browser says it is online, the longest wait while it says it
   *  is offline; either cut short when the connection may be back. */
  pause(attempt: number): Promise<void> {
    const ms = getOnline() ? sheetWriteRetryMs(attempt) : SHEET_WRITE_RETRY_MAX_MS;
    return waitOrReconnect(ms, this.wait);
  }
}
