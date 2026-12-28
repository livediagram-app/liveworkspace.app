import { beforeEach, describe, expect, it } from 'vitest';
import { cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import {
  applySheetWrite,
  emptyLayout,
  sheetFromJson,
  sheetToJson,
  type CellChange,
  type SheetJson,
} from '@liveplanner/sheets';
import type { PlanEnv } from '../types';
import { cellWriteStatements, insertSheetStatements, listSheets } from './sheets';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';

// A write's statements (docs/specs/029-sheets/sheet-store.md "Changing a sheet"): the store ends as the engine does,
// however the write names its cells, no parameter nears D1's size limit, and a big sheet reads in linear time.

const by = { id: 'p', name: 'P', color: '#000000' };
let n = 0;
const rand = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
const sheetOf = (rows: number, cols: number): SheetJson => ({
  id: 'sheetA00',
  tabId: 't1',
  title: 'Budget',
  layout: emptyLayout(rand, rows, cols),
  cells: [],
  rev: 0,
  createdAt: 1,
  updatedAt: 1,
  updatedBy: by,
});

let sql: SqliteD1;
beforeEach(() => {
  sql = sqliteD1();
  sql.sql.exec(`
    INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'o', 'D', 0, 1, 1);
  `);
});

const stored = async (sheet: SheetJson) => {
  await sql.env.PLAN_DB.batch(insertSheetStatements(sql.env, 'd1', sheet, 1));
};
const cellsOf = (s: SheetJson) => new Map(s.cells.map((c) => [`${c.r}:${c.c}`, [c.i, c.f]]));

describe('cellWriteStatements', () => {
  it('leaves a cell named several times as the write in order leaves it', async () => {
    const sheet = sheetOf(3, 3);
    const [r] = sheet.layout.rows as [string];
    const [a, b, c] = sheet.layout.cols as [string, string, string];
    sheet.cells = [{ r, c, i: { n: 1 }, f: { b: true, fc: '#ff0000' } }];
    await stored(sheet);
    const cells: CellChange[] = [
      { r, c: a, i: null },
      { r, c: a, i: { s: 'kept' } },
      { r, c: b, i: { n: 2 }, f: { b: true } },
      { r, c: b, f: { i: true } },
      { r, c, f: null },
      { r, c, f: { u: true } },
    ];
    sql.sql.prepare(`UPDATE sheets SET write_nonce = 'w' WHERE id = 'sheetA00'`).run();
    await sql.env.PLAN_DB.batch(cellWriteStatements(sql.env, 'd1', 'sheetA00', 'w', cells));
    const [got] = await listSheets(sql.env, 'd1', { ids: ['sheetA00'] });
    const engine = applySheetWrite(sheetFromJson(sheet), { kind: 'cells', cells }, { now: 1, by });
    expect(cellsOf(got!)).toEqual(cellsOf(sheetToJson(engine.sheet)));
    expect(cellsOf(got!).get(`${r}:${a}`)![0]).toEqual({ s: 'kept' });
  });

  it('keeps every parameter within D1’s limit, whatever the script', () => {
    const bound: unknown[] = [];
    const env = {
      PLAN_DB: { prepare: () => ({ bind: (...args: unknown[]) => void bound.push(...args) }) },
    } as unknown as PlanEnv;
    // 900,000 characters, three bytes each in UTF-8.
    const text = '表'.repeat(9_000);
    const cells = Array.from({ length: 100 }, (_, i) => ({
      r: `r${i}00000`,
      c: 'c00000',
      i: { s: text },
    }));
    cellWriteStatements(env, 'd1', 'sheetA00', 'w', cells);
    insertSheetStatements(env, 'd1', { ...sheetOf(1, 1), cells }, 1);
    const sizes = bound.map((v) =>
      typeof v === 'string' ? new TextEncoder().encode(v).length : 0,
    );
    expect(Math.max(...sizes)).toBeLessThan(2_000_000);
  });
});

describe('listSheets', () => {
  it('reads a full sheet in time that follows its cells', async () => {
    const ms = async (rows: number) => {
      const cells = Array.from({ length: rows }, (_, i) => ({
        sheet_id: 'sheetA00',
        row_id: `r${i}`,
        col_id: 'c',
        input: '{"n":1}',
        format: null,
      }));
      const head = {
        id: 'sheetA00',
        tab_id: 't1',
        title: 'A',
        layout: '{"rows":[],"cols":[]}',
        updated_by: '{}',
      };
      const env = {
        PLAN_DB: {
          prepare: (q: string) => ({
            bind: () => ({
              all: async () => ({ results: q.includes('FROM sheet_cells') ? cells : [head] }),
            }),
          }),
        },
      } as unknown as PlanEnv;
      return cpuMsOfAsync(() => listSheets(env, 'd1', { tabId: 't1' }));
    };
    await ms(1_000);
    const small = Math.min(await ms(5_000), await ms(5_000), await ms(5_000));
    const large = Math.min(await ms(50_000), await ms(50_000));
    // Ten times the cells: ten times the work, and room for noise; copied a cell at a time it was a hundred.
    expect(large).toBeLessThan(small * 40 + 20);
  });
});
