// This browser's own opens of the items stored only here (each product's docs/specs/013-workspace/explorer-home.md
// "Opens").
//
// The server never sees an Offline Mode item, so it cannot count its opens. Offline does,
// by the server's own rule: the UTC days with an open, inside the 90-day use window, and the last
// open, so Home's Recent places a local item among the rest. The record sits on the
// item's own record, so it goes wherever the record goes (the local Trash, a purge, a sync) and never leaves the
// browser. Every editor's lib/offline/offline-opens.ts binds the write to its own store.
import { windowStartOf } from '@liveworkspace/api-schema/use-window';
import { utcDay } from '@liveworkspace/api-schema/within-reach';
import { debugLog } from '../debug-log';
import type { OfflineChange } from './offline-store-core';

/** An item's opens, counted like the server's: the UTC days (`YYYY-MM-DD`, newest first) with an open inside the 90-day
 *  use window, and the last open. */
export type LocalOpens = { days: string[]; lastOpenedAt: number };

/** A record's stored opens as the current shape. The shape written before Within reach still
 *  vouches for its last open day and last open; anything unreadable is never opened. */
export function localOpensOf(raw: unknown): LocalOpens | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.lastOpenedAt !== 'number') return undefined;
  if (Array.isArray(r.days) && r.days.every((d) => typeof d === 'string')) {
    return { days: r.days, lastOpenedAt: r.lastOpenedAt };
  }
  if (typeof r.lastOpenDay === 'string') {
    return { days: [r.lastOpenDay], lastOpenedAt: r.lastOpenedAt };
  }
  return undefined;
}

/** The opens after one at `now`: its day first (once), days before the window dropped, and the
 *  last open moved forwards. */
export function nextLocalOpens(prev: LocalOpens | undefined, now: number): LocalOpens {
  const day = utcDay(now);
  const from = utcDay(windowStartOf(now));
  return {
    days: [day, ...(prev?.days ?? []).filter((d) => d !== day && d >= from)],
    lastOpenedAt: Math.max(prev?.lastOpenedAt ?? 0, now),
  };
}

type OpenedRecord = { trashedAt?: number; opens?: unknown };

/** Counts an open of a local item in the product's own store. */
export function createRecordOpen<Rec extends OpenedRecord>(store: {
  serializeOfflineWrite: (write: () => Promise<void>) => Promise<void>;
  offlineUpdateRecord: (id: string, change: OfflineChange<Rec>) => Promise<void>;
}) {
  // Never throws: a failure is logged and the load goes on.
  return async function offlineRecordOpen(id: string, now: number): Promise<void> {
    try {
      await store.serializeOfflineWrite(async () => {
        let days = 0;
        await store.offlineUpdateRecord(id, (rec) => {
          if (!rec || rec.trashedAt !== undefined) return undefined;
          const opens = nextLocalOpens(localOpensOf(rec.opens), now);
          days = opens.days.length;
          // savedAt stays: an open is not an edit, and bumping it would reorder every list.
          return { ...rec, opens };
        });
        if (days > 0) debugLog(`[home] local-open-recorded days=${days}`);
      });
    } catch (err) {
      console.warn('[home] local-open-failed', err);
    }
  };
}

/** Every live local item that has been opened, with its opens, as Home's Recent merges it. */
export function openedRecords<Rec extends OpenedRecord, Row>(
  recs: readonly Rec[],
  rowOf: (rec: Rec, opens: LocalOpens) => Row,
): Row[] {
  return recs.flatMap((rec) => {
    const opens = rec.trashedAt === undefined ? localOpensOf(rec.opens) : undefined;
    return opens ? [rowOf(rec, opens)] : [];
  });
}
