// This browser's own opens of an item stored only here (each product's docs/specs/013-workspace/explorer-home.md
// "Opens"). Every editor runs offline-opens-suite over its own store; these are the parts a store never shows.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRecordOpen, localOpensOf, openedRecords } from './local-opens';

const NOW = Date.UTC(2026, 8, 30, 10);
type Rec = { id: string; trashedAt?: number; opens?: unknown };

const storeOf = (rec: Rec | undefined) => {
  const kept: { rec: Rec | undefined; wrote: boolean } = { rec, wrote: false };
  const record = createRecordOpen<Rec>({
    serializeOfflineWrite: (write) => write(),
    offlineUpdateRecord: async (_id, change) => {
      const next = change(kept.rec);
      if (next === undefined || next === 'delete') return;
      kept.rec = next;
      kept.wrote = true;
    },
  });
  return { kept, record };
};

describe('a local open', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('is counted on the record', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { kept, record } = storeOf({ id: 'd1' });
    await record('d1', NOW);
    expect(kept.rec?.opens).toEqual({ days: ['2026-09-30'], lastOpenedAt: NOW });
  });

  it('is not counted for a record in the Trash, or none', async () => {
    for (const rec of [{ id: 'd1', trashedAt: 4 }, undefined]) {
      const { kept, record } = storeOf(rec);
      await record('d1', NOW);
      expect(kept.wrote).toBe(false);
    }
  });

  it('never fails the load it is part of', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const record = createRecordOpen<Rec>({
      serializeOfflineWrite: () => Promise.reject(new Error('locked')),
      offlineUpdateRecord: async () => {},
    });
    await expect(record('d1', NOW)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[home] local-open-failed', expect.any(Error));
  });
});

describe('localOpensOf', () => {
  it.each([null, 7, {}, { lastOpenedAt: 'x' }, { days: [1], lastOpenedAt: 1 }])(
    'reads %j as never opened',
    (raw) => expect(localOpensOf(raw)).toBeUndefined(),
  );
});

describe('openedRecords', () => {
  it("lists what was opened and is not in the Trash, as the product's row", () => {
    const opens = { days: ['2026-09-30'], lastOpenedAt: NOW };
    const recs: Rec[] = [{ id: 'a', opens }, { id: 'b' }, { id: 'c', opens, trashedAt: 1 }];
    expect(openedRecords(recs, (rec, o) => [rec.id, o.lastOpenedAt])).toEqual([['a', NOW]]);
  });
});
