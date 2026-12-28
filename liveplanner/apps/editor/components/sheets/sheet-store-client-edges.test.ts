import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applySheetWrite,
  cellKey,
  emptyLayout,
  sheetFromJson,
  sheetToJson,
  type Sheet,
  type SheetJson,
  type SheetWrite,
} from '@liveplanner/sheets';
import { ApiError } from '@/lib/api/core';
import { SheetStore, SHEET_REFETCH_DEBOUNCE_MS, writeRefusalMessage } from './sheet-store-client';
import { by, rand, server, initial, store, flush } from './sheet-store-client-test-support';

// The sheet store client past its everyday path (sheet-store-client.test.ts): a write bigger than one request, sheets
// made and gone in the room, answers that come late, and validation rules.
// A change past one write's size (a big paste, fill or CSV import) is split before it is checked, so the per-write
// cap never refuses what the sheet allows; the parts go in order, as one undo step.
describe('a write past one write size', () => {
  it('is accepted, shown at once, sent as parts in order, and undone in one step', async () => {
    const big: SheetJson = {
      ...initial(),
      id: 'sheetBIG1',
      layout: emptyLayout(rand, 120, 100),
    };
    const sent: SheetWrite[] = [];
    const steps: { undo: () => void; redo: () => void }[] = [];
    const toast = vi.fn();
    const s = new SheetStore({
      scope: { projectId: 'dBig', ownerId: 'o', shareCode: null, tabId: null },
      self: () => by,
      locale: 'en-GB',
      pushUndo: (st) => steps.push(st),
      toast,
      api: {
        fetchSheets: async () => [big],
        writeSheet: vi.fn(async (_s: unknown, _id: string, req: { write: SheetWrite }) => {
          sent.push(req.write);
          return { applied: req.write, rev: sent.length, cells: [] };
        }),
      } as never,
    });
    await s.loadTab('t1');
    const { rows, cols } = big.layout;
    const cells = rows.flatMap((r, ri) =>
      cols.map((c, ci) => ({ r, c, i: { n: ri * 100 + ci + 1 } })),
    );
    expect(cells).toHaveLength(12_000);
    expect(s.write('sheetBIG1', { kind: 'cells', cells })).toBeNull();
    expect(toast).not.toHaveBeenCalled();
    const wb = () => s.workbook('t1');
    expect([wb().value('sheetBIG1', 0, 0), wb().value('sheetBIG1', 119, 99)]).toEqual([1, 12_000]);
    expect(s.sheet('sheetBIG1')!.cells.size).toBe(12_000);
    await s.settle();
    expect(sent).toHaveLength(3);
    const sentCells = sent.flatMap((w) => (w.kind === 'cells' ? w.cells : []));
    expect(sentCells.map((x) => cellKey(x.r, x.c))).toEqual(cells.map((x) => cellKey(x.r, x.c)));
    expect(sent.every((w) => w.kind === 'cells' && w.cells.length <= 5_000)).toBe(true);
    expect(steps).toHaveLength(1);
    steps[0]!.undo();
    expect(s.sheet('sheetBIG1')!.cells.size).toBe(0);
    expect([wb().value('sheetBIG1', 0, 0), wb().value('sheetBIG1', 119, 99)]).toEqual([null, null]);
    expect(steps).toHaveLength(1);
    await s.settle();
    expect(sent).toHaveLength(6);
  });
});

// The store's quieter paths: Plan cards handed to the workbooks, sheets made and gone in the room, refetches after
// a gap, answers that arrive after their sheet went, and refusals that drop a sheet.
describe('the sheet store client, edges', () => {
  let srv: ReturnType<typeof server>;
  let s: SheetStore;
  let toast: ReturnType<typeof vi.fn<(m: string) => void>>;
  const cellAt = (r: number, c: number, n: number): SheetWrite => ({
    kind: 'cells',
    cells: [{ r: srv.sheet.layout.rows[r]!, c: srv.sheet.layout.cols[c]!, i: { n } }],
  });

  beforeEach(async () => {
    srv = server(initial());
    toast = vi.fn();
    s = store(srv.api, { toast });
    await s.loadTab('t1');
  });

  it('hands Plan cards to its workbooks once, and knows when a formula reads them', () => {
    s.workbook('t1');
    expect(s.usesCards()).toBe(false);
    const v = s.version;
    s.setCards(null);
    expect(s.version).toBe(v);
    const cards = { version: 1 } as never;
    s.setCards(cards);
    expect(s.version).toBe(v + 1);
    s.setCards(cards);
    expect(s.version).toBe(v + 1);
    s.write('sheet0001', {
      kind: 'cells',
      cells: [
        {
          r: srv.sheet.layout.rows[0]!,
          c: srv.sheet.layout.cols[0]!,
          i: { f: { t: 'CARDCOUNT()', r: [] } },
        },
      ],
    });
    expect(s.usesCards()).toBe(true);
  });

  it('fetches a sheet made in the room on a loaded tab, and ignores one on a tab not loaded', async () => {
    srv.api.fetchSheets.mockClear();
    s.receive({ kind: 'sheets', sheetId: 'sheet0009', tabId: 't2', rev: 0, created: true });
    expect(srv.api.fetchSheets).not.toHaveBeenCalled();
    srv.api.fetchSheets.mockResolvedValueOnce([
      { ...sheetToJson(srv.sheet), id: 'sheet0009', title: 'New' },
    ]);
    s.receive({ kind: 'sheets', sheetId: 'sheet0009', tabId: 't1', rev: 0, created: true });
    await flush();
    expect(srv.api.fetchSheets).toHaveBeenCalledWith(expect.anything(), { ids: ['sheet0009'] });
    expect(s.sheet('sheet0009')?.title).toBe('New');
    // Made while its tab is being read, the answer read before it.
    let answer = (_: SheetJson[]) => {};
    srv.api.fetchSheets.mockReturnValueOnce(new Promise<SheetJson[]>((r) => (answer = r)));
    const loading = s.loadTab('t3');
    const made = { ...sheetToJson(srv.sheet), id: 'sheet0010', tabId: 't3', title: 'Late' };
    srv.api.fetchSheets.mockResolvedValueOnce([made]);
    s.receive({ kind: 'sheets', sheetId: 'sheet0010', tabId: 't3', rev: 0, created: true });
    answer([]);
    await loading;
    await flush();
    expect(s.sheet('sheet0010')?.title).toBe('Late');
    // Ops for a sheet it does not have, and a deletion of one it does not have, are ignored.
    s.receive({
      kind: 'sheets',
      sheetId: 'unknown1',
      tabId: 't1',
      rev: 3,
      applied: cellAt(0, 0, 1),
    });
    s.receive({ kind: 'sheets', sheetId: 'unknown1', tabId: 't1', rev: 3, deleted: true });
    expect(s.sheet('unknown1')).toBeUndefined();
  });

  it('drops a sheet a refetch no longer finds, and keeps it when the refetch fails', async () => {
    vi.useFakeTimers();
    srv.api.fetchSheets.mockRejectedValueOnce(new Error('offline'));
    s.receive({ kind: 'sheets', sheetId: 'sheet0001', tabId: 't1', rev: 5, refetch: true });
    await vi.advanceTimersByTimeAsync(SHEET_REFETCH_DEBOUNCE_MS);
    expect(s.sheet('sheet0001')).toBeDefined();
    srv.api.fetchSheets.mockResolvedValueOnce([]);
    s.receive({ kind: 'sheets', sheetId: 'sheet0001', tabId: 't1', rev: 5, refetch: true });
    await vi.advanceTimersByTimeAsync(SHEET_REFETCH_DEBOUNCE_MS);
    vi.useRealTimers();
    expect(s.sheet('sheet0001')).toBeUndefined();
  });

  it('settles its own pending write when the room says to refetch it', async () => {
    vi.useFakeTimers();
    srv.hold(true);
    s.write('sheet0001', cellAt(0, 0, 4));
    await vi.advanceTimersByTimeAsync(0);
    const [op] = srv.drain() as { wid: string }[];
    s.receive({
      kind: 'sheets',
      sheetId: 'sheet0001',
      tabId: 't1',
      rev: 1,
      refetch: true,
      wid: op!.wid,
    });
    await vi.advanceTimersByTimeAsync(SHEET_REFETCH_DEBOUNCE_MS);
    srv.release();
    await vi.advanceTimersByTimeAsync(0);
    vi.useRealTimers();
    await s.settle();
    expect(s.workbook('t1').value('sheet0001', 0, 0)).toBe(4);
  });

  it('refetches when its own answer skips a rev (someone else wrote in between)', async () => {
    vi.useFakeTimers();
    srv.external(cellAt(1, 0, 7));
    srv.drain();
    s.write('sheet0001', cellAt(0, 0, 1));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(SHEET_REFETCH_DEBOUNCE_MS);
    vi.useRealTimers();
    await flush();
    expect([
      s.workbook('t1').value('sheet0001', 0, 0),
      s.workbook('t1').value('sheet0001', 1, 0),
    ]).toEqual([1, 7]);
  });

  it('ignores an answer that arrives after its sheet went', async () => {
    srv.hold(true);
    s.write('sheet0001', cellAt(0, 0, 4));
    await flush();
    s.receive({ kind: 'sheets', sheetId: 'sheet0001', tabId: 't1', rev: 9, deleted: true });
    srv.release();
    await s.settle();
    expect(s.sheet('sheet0001')).toBeUndefined();
  });

  it('drops a sheet the server says is gone when a write is refused', async () => {
    srv.api.writeSheet.mockRejectedValueOnce(new ApiError('sheet write', 404, 'sheet_not_found'));
    srv.api.fetchSheets.mockResolvedValueOnce([]);
    s.write('sheet0001', cellAt(0, 0, 4));
    await s.settle();
    await flush();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/ is no longer in this plan$/));
    expect(s.sheet('sheet0001')).toBeUndefined();
  });

  it('drops a refused create whose source has gone, saying so', async () => {
    srv.api.createSheet.mockRejectedValueOnce(new ApiError('sheet create', 404, 'sheet_not_found'));
    s.create({ id: 'sheet0005', tabId: 't1', title: 'Copy', copyOf: 'gone00001' });
    await s.settle();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/ is no longer in this plan$/));
    expect(s.sheet('sheet0005')).toBeUndefined();
  });

  it('says a refused delete, but not one already gone', async () => {
    srv.api.deleteSheet.mockRejectedValueOnce(new ApiError('sheet delete', 403, 'forbidden'));
    s.release(['sheet0001']);
    await s.settle();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/^Couldn’t save the change to /));
    toast.mockClear();
    srv.api.deleteSheet.mockRejectedValueOnce(new ApiError('sheet delete', 404, 'sheet_not_found'));
    s.restoreReleased('sheet0001');
    await s.settle();
    s.release(['sheet0001']);
    await s.settle();
    expect(toast).not.toHaveBeenCalled();
  });
});

describe('validation rules in the store (docs/specs/029-sheets/data-validation.md)', () => {
  const ruled = (): SheetJson => {
    const json = initial();
    const { rows, cols } = json.layout;
    return {
      ...json,
      layout: {
        ...json.layout,
        rules: [
          {
            id: 'rule01',
            r1: rows[0]!,
            c1: cols[0]!,
            r2: rows[4]!,
            c2: cols[0]!,
            is: 'list',
            opts: [{ v: 'Done' }],
          },
        ],
      },
    };
  };
  it('refuses a value a Reject rule does not allow, naming the cell; saves an option in its spelling', async () => {
    const srv = server(ruled());
    const toasts: string[] = [];
    const s = store(srv.api, { toast: (m) => toasts.push(m) });
    await s.loadTab('t1');
    const { rows, cols } = s.sheet('sheet0001')!.layout;
    expect(
      s.write('sheet0001', {
        kind: 'cells',
        cells: [{ r: rows[1]!, c: cols[0]!, i: { s: 'Nope' } }],
      }),
    ).toBe('value_invalid');
    expect(toasts).toEqual(["A2: Choose one of the dropdown's options: Done"]);
    expect(
      s.write('sheet0001', {
        kind: 'cells',
        cells: [{ r: rows[1]!, c: cols[0]!, i: { s: 'done' } }],
      }),
    ).toBeNull();
    await flush();
    expect(srv.sheet.cells.get(`${rows[1]}:${cols[0]}`)?.input).toEqual({ s: 'Done' });
  });
  it('stores an import or a quiet write as it is, telling the api it is unchecked', async () => {
    const srv = server(ruled());
    const s = store(srv.api);
    await s.loadTab('t1');
    const { rows, cols } = s.sheet('sheet0001')!.layout;
    const cell = (v: string): SheetWrite => ({
      kind: 'cells',
      cells: [{ r: rows[2]!, c: cols[0]!, i: { s: v } }],
    });
    expect(s.write('sheet0001', cell('Imported'), { unchecked: true })).toBeNull();
    expect(s.write('sheet0001', cell('Synced'), { undoable: false })).toBeNull();
    await flush();
    await flush();
    const sent = srv.api.writeSheet.mock.calls.map((c) => c[2] as { unchecked?: boolean });
    expect(sent.map((r) => r.unchecked)).toEqual([true, true]);
  });
  it('shrinks another sheet’s range into one whose rows go, in the same undo step', async () => {
    // Two sheets on the tab, each stored by a fake server that applies writes in order.
    const sheets = new Map<string, Sheet>([
      ['sheet0001', sheetFromJson(initial())],
      [
        'sheet0002',
        sheetFromJson({
          ...initial(),
          id: 'sheet0002',
          title: 'Sum',
          layout: emptyLayout(rand, 3, 2),
        }),
      ],
    ]);
    const sent: { id: string; write: SheetWrite }[] = [];
    const api = {
      fetchSheets: vi.fn(async () => [...sheets.values()].map(sheetToJson)),
      createSheet: vi.fn(),
      deleteSheet: vi.fn(async () => {}),
      writeSheet: vi.fn(async (_s: unknown, id: string, req: { write: SheetWrite }) => {
        sent.push({ id, write: req.write });
        const r = applySheetWrite(sheets.get(id)!, req.write, { now: 1, by });
        sheets.set(id, r.sheet);
        return { applied: r.applied, rev: r.sheet.rev, cells: [] };
      }),
    };
    const steps: { undo: () => void }[] = [];
    const two = store(api, { pushUndo: (st) => steps.push(st as never) });
    await two.loadTab('t1');
    const a = sheets.get('sheet0001')!.layout;
    const b = sheets.get('sheet0002')!.layout;
    const range = {
      s: 'sheet0001',
      r1: a.rows[0]!,
      c1: a.cols[0]!,
      r2: a.rows[2]!,
      c2: a.cols[0]!,
    };
    two.write('sheet0002', {
      kind: 'cells',
      cells: [{ r: b.rows[0]!, c: b.cols[0]!, i: { f: { t: 'SUM(@0)', r: [range] } } }],
    });
    two.write('sheet0001', {
      kind: 'cells',
      cells: [1, 2, 3].map((n, i) => ({ r: a.rows[i]!, c: a.cols[0]!, i: { n } })),
    });
    await two.settle();
    steps.length = 0;
    const sum = () => two.workbook('t1').value('sheet0002', 0, 0);
    expect(sum()).toBe(6);
    two.write('sheet0001', { kind: 'layout', changes: [{ k: 'deleteRows', ids: [a.rows[0]!] }] });
    expect(sum()).toBe(5);
    expect(steps).toHaveLength(1);
    await two.settle();
    expect(sent.at(-1)?.id).toBe('sheet0002');
    steps[0]!.undo();
    await two.settle();
    expect(sum()).toBe(6);
  });
  it('words a refusal without a line as the store does', () => {
    expect(writeRefusalMessage({ error: 'rules_full' })).toBe(
      'This sheet holds the most rules it can',
    );
    expect(writeRefusalMessage({ error: 'value_invalid', line: 'Enter a date' })).toBe(
      'Enter a date',
    );
  });
});
