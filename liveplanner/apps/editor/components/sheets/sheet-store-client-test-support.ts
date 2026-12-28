// What the sheet store client's tests share (sheet-store-client.test.ts, sheet-store-client-edges.test.ts): a fake
// server of one sheet, the sheet it starts with and a store over it.
import { vi } from 'vitest';
import {
  applySheetWrite,
  emptyLayout,
  sheetFromJson,
  sheetToJson,
  type Sheet,
  type SheetJson,
  type SheetWrite,
} from '@liveplanner/sheets';
import { SheetStore } from './sheet-store-client';

export const by = { id: 'me', name: 'Me', color: '#000000' };
let seq = 3;
export const rand = () => ((seq = (seq * 16807) % 2147483647) - 1) / 2147483646;

// A fake server: one sheet, writes applied in order, answers held until released.
export function server(initial: SheetJson) {
  let sheet: Sheet = sheetFromJson(initial);
  const held: (() => void)[] = [];
  // Every write's room op, in the order the server stored them (the room relays them so).
  const ops: unknown[] = [];
  let hold = false;
  const api = {
    fetchSheets: vi.fn(async () => [sheetToJson(sheet)]),
    createSheet: vi.fn(
      async (_s: unknown, c: { id?: string; tabId: string; title: string; layout?: unknown }) => ({
        ...sheetToJson(sheet),
        id: c.id!,
        title: c.title,
      }),
    ),
    deleteSheet: vi.fn(async () => {}),
    writeSheet: vi.fn(
      async (_s: unknown, _id: string, req: { write: SheetWrite; wid?: string }) => {
        const r = applySheetWrite(sheet, req.write, { now: 1, by });
        sheet = r.sheet;
        ops.push({
          kind: 'sheets',
          sheetId: sheet.id,
          tabId: sheet.tabId,
          rev: sheet.rev,
          applied: r.applied,
          at: 1,
          by,
          wid: req.wid,
        });
        const answer = { applied: r.applied, rev: sheet.rev, cells: [] };
        if (!hold) return answer;
        return new Promise<typeof answer>((resolve) => held.push(() => resolve(answer)));
      },
    ),
  };
  return {
    api,
    get sheet() {
      return sheet;
    },
    // Someone else's write, straight into the server; returns its room op.
    external(write: SheetWrite) {
      const r = applySheetWrite(sheet, write, { now: 1, by });
      sheet = r.sheet;
      const op = {
        kind: 'sheets' as const,
        sheetId: sheet.id,
        tabId: sheet.tabId,
        rev: sheet.rev,
        applied: r.applied,
        at: 1,
        by,
      };
      ops.push(op);
      return op;
    },
    // The room's ops so far, delivered and forgotten.
    drain() {
      return ops.splice(0) as never[];
    },
    hold(on: boolean) {
      hold = on;
    },
    release() {
      while (held.length) held.shift()!();
    },
  };
}

export const initial = (): SheetJson => ({
  id: 'sheet0001',
  tabId: 't1',
  title: 'Sheet 1',
  layout: emptyLayout(rand, 5, 3),
  cells: [],
  rev: 0,
  createdAt: 0,
  updatedAt: 0,
  updatedBy: by,
});

export function store(
  api: ReturnType<typeof server>['api'],
  extra: Partial<{
    toast: (m: string) => void;
    pushUndo: (s: unknown) => void;
    wait: (ms: number) => Promise<void>;
  }> = {},
) {
  return new SheetStore({
    scope: { projectId: 'd1', ownerId: 'o', shareCode: null, tabId: null },
    self: () => by,
    locale: 'en-GB',
    pushUndo: extra.pushUndo ?? (() => {}),
    toast: extra.toast ?? (() => {}),
    api: api,
    ...(extra.wait ? { wait: extra.wait } : {}),
  });
}

export const flush = () => new Promise((r) => setTimeout(r, 0));
