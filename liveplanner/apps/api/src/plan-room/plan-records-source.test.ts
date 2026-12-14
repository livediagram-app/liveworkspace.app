// A plan's rows and cards as records (liveworkspace/docs/specs/004-index/plan-records.md; docs/specs/015-api/api.md
// "Plan records"): the door on the index's key alone, a Sheet's header as fields and its shown rows as records (as
// displayed, never a formula), a Dropdown's options as choices, a Board's cards with their column, priority and
// assignee, and the watch kept for the item that asked.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { defaultCatalogue, type Item } from '@liveplanner/items';
import type { Element } from '@liveplanner/project';
import { Workbook, readTypedInput, sheetFromJson, type SheetJson } from '@liveplanner/sheets';
import { insertItems } from '../db/items';
import { insertSheetStatements } from '../db/sheets';
import { upsertTab } from '../db/tabs';
import { handleInternalItems } from '../routes/internal-items';
import { sqliteD1 } from '../test-sqlite-d1';
import { setPlanItemTypes } from './plan-content';
import { readPlanRows } from './plan-records-source';

const ADA = { id: 'user_ada', name: 'Ada', color: '#123456' };
const rowIds = (n: number) => Array.from({ length: n }, (_, i) => `r${String(i).padStart(4, '0')}`);
const COLS = ['c001', 'c002', 'c003', 'c004'];

function typedSheet(
  id: string,
  typed: Record<string, string>,
  rows = rowIds(6),
  extra: Partial<SheetJson['layout']> = {},
) {
  const json: SheetJson = {
    id,
    tabId: 't2',
    title: 'Services',
    layout: { rows, cols: COLS, ...extra },
    cells: [],
    rev: 0,
    createdAt: 5,
    updatedAt: 5,
    updatedBy: ADA,
  };
  const wb = new Workbook({ sheets: [sheetFromJson(json)], locale: 'en-GB' });
  for (const [a1, text] of Object.entries(typed)) {
    const c = a1.charCodeAt(0) - 65;
    const r = Number(a1.slice(1)) - 1;
    const read = readTypedInput(text, 'en-GB', wb.ctxFor(id));
    if (read.kind !== 'value') throw new Error(`${a1}: ${text}`);
    json.cells.push({ r: rows[r]!, c: COLS[c]!, i: read.input });
  }
  return json;
}

const board: Element = {
  id: 'b1',
  type: 'shape',
  shape: 'plan-board',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  planBoard: {
    title: 'Roadmap',
    columns: [
      { id: 'col1', name: 'To Do', status: 'todo' },
      { id: 'col2', name: 'Done', status: 'done' },
    ],
  },
} as Element;

const card = (id: string, key: number, fields: Item['fields']): Item => ({
  id,
  type: 'task',
  key,
  rank: `a${key}`,
  fields: { title: `Card ${id}`, description: 'Secret description', ...fields },
  rev: 1,
  createdAt: 10,
  updatedAt: 20,
  createdBy: ADA,
  updatedBy: ADA,
});

const ROWS = rowIds(6);
const SERVICES = typedSheet(
  'sheet0001',
  {
    A1: 'Service',
    B1: 'Status',
    C1: 'Latency',
    D1: 'Status',
    A2: 'Payments',
    B2: 'Down',
    C2: '=40*10',
    A3: 'Search',
    B3: 'Up',
    C3: '120',
    A5: 'Hidden',
    B5: 'Up',
  },
  ROWS,
  {
    hiddenRows: [ROWS[4]!],
    hiddenCols: ['c004'],
    rules: [
      {
        id: 'v1',
        is: 'list',
        r1: ROWS[1]!,
        r2: ROWS[5]!,
        c1: 'c002',
        c2: 'c002',
        opts: [{ v: 'Up', c: '#10b981' }, { v: 'Down', c: '#e11d48' }, { v: 'Degraded' }],
      },
    ],
  },
);

async function arrange(sheets: SheetJson[] = [SERVICES]) {
  const db = sqliteD1({ INDEX_KEY: 'index-key', DATA_EXPORT_KEY: 'export-key' });
  const send = (path: string, body?: unknown, key = 'index-key') =>
    handleInternalItems(
      new Request(`https://api.test/api/internal/items/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      db.env,
    );
  db.sql.exec(
    `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('A', 'user_ada', 'Plan', 0, 1, 1)`,
  );
  await setPlanItemTypes(db.env, 'A', defaultCatalogue());
  await upsertTab(db.env, 'A', { id: 't1', name: 'Roadmap', kind: 'board', elements: [board] }, 0);
  await db.env.PLAN_DB.batch(sheets.flatMap((s) => insertSheetStatements(db.env, 'A', s, 5)));
  await insertItems(db.env, 'A', [
    card('c1', 1, { status: 'todo', priority: 'urgent', labels: ['infra', 'api'], assignee: ADA }),
    card('c2', 2, { status: 'done', due: '2026-12-01' }),
    card('c3', 3, { status: 'trash', trashedFrom: 'done' }),
  ]);
  return { db, send };
}

describe('the plan-records door: rows', () => {
  it("reads a Sheet's header as fields and its shown rows as records, as displayed", async () => {
    const { send } = await arrange();
    const res = await send('A/plan-records', { kind: 'rows', sheetId: 'sheet0001' });
    expect(res.status).toBe(200);
    const read = await res.json<Record<string, unknown>>();
    expect(read).toEqual({
      sourceName: 'Services',
      tabId: 't2',
      // The hidden fourth column is left out; were it shown, its repeated name would read "Status (2)".
      fields: ['Service', 'Status', 'Latency'],
      records: [
        { id: ROWS[1], n: '2', values: ['Payments', 'Down', '400'] },
        { id: ROWS[2], n: '3', values: ['Search', 'Up', '120'] },
      ],
      choices: {
        Status: [{ v: 'Up', c: '#10b981' }, { v: 'Down', c: '#e11d48' }, { v: 'Degraded' }],
      },
    });
    // Never a formula's text, a hidden row's value.
    expect(JSON.stringify(read)).not.toMatch(/40\*10|Hidden/);
  });

  it('names a repeated header once each, and an empty header by its column', async () => {
    const sheet = typedSheet('sheet0002', {
      A1: 'Name',
      B1: 'Name',
      D1: 'Owner',
      A2: 'x',
      B2: 'y',
      C2: 'z',
      D2: 'w',
    });
    const { send } = await arrange([sheet]);
    const read = await (
      await send('A/plan-records', { kind: 'rows', sheetId: 'sheet0002' })
    ).json<{ fields: string[] }>();
    expect(read.fields).toEqual(['Name', 'Name (2)', 'Column C', 'Owner']);
  });

  it('keeps a watch on the Sheet for the item that asked, and none without one', async () => {
    const { db, send } = await arrange();
    await send('A/plan-records', { kind: 'rows', sheetId: 'sheet0001' });
    await send('A/plan-records', { kind: 'rows', sheetId: 'sheet0001', watcher: 'doc_1' });
    const watches = await db.env.PLAN_DB.prepare(
      'SELECT watcher, sheet_id, plan_id FROM sheet_watches',
    ).all();
    expect(watches.results).toEqual([{ watcher: 'doc_1', sheet_id: 'sheet0001', plan_id: 'A' }]);
  });

  it('answers a missing plan or Sheet as missing, a malformed ask as 400, and other keys 401', async () => {
    const { send } = await arrange();
    expect((await send('B/plan-records', { kind: 'rows', sheetId: 'sheet0001' })).status).toBe(404);
    expect((await send('A/plan-records', { kind: 'rows', sheetId: 'sheet9999' })).status).toBe(404);
    expect((await send('A/plan-records', { kind: 'rows' })).status).toBe(400);
    expect(
      (await send('A/plan-records', { kind: 'rows', sheetId: 'sheet0001' }, 'export-key')).status,
    ).toBe(401);
  });

  it('reads a full Sheet of 500 rows inside its CPU budget', async () => {
    const rows = rowIds(520);
    const typed: Record<string, string> = { A1: 'Service', B1: 'Status' };
    for (let r = 2; r <= 520; r++) {
      typed[`A${r}`] = `Service ${r}`;
      typed[`B${r}`] = r % 3 ? 'Up' : 'Down';
    }
    const { db } = await arrange([typedSheet('sheet0003', typed, rows)]);
    let count = 0;
    const ms = await cpuMsOfAsync(async () => {
      const result = await readPlanRows(db.env, 'A', 'sheet0003');
      if (result.status === 'ok') count = result.read.records.length;
    });
    expect(count).toBe(500);
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('the plan-records door: cards', () => {
  it("reads a Board's cards with their column, priority, assignee, labels and due date, and nothing more", async () => {
    const { send } = await arrange();
    const res = await send('A/plan-records', { kind: 'cards', boardId: 't1' });
    expect(res.status).toBe(200);
    const read = await res.json<{
      sourceName: string;
      fields: string[];
      records: { id: string; n: string; values: string[] }[];
      choices: Record<string, { v: string; c?: string }[]>;
    }>();
    expect(read.sourceName).toBe('Roadmap');
    expect(read.fields).toEqual(['Title', 'Status', 'Priority', 'Assignee', 'Labels', 'Due']);
    expect(read.records.map((r) => r.values)).toEqual([
      ['Card c1', 'To Do', 'Urgent', 'Ada', 'infra, api', ''],
      ['Card c2', 'Done', '', '', '', '2026-12-01'],
    ]);
    expect(read.records.every((r) => r.n.length > 0)).toBe(true);
    expect(read.choices['Status']).toEqual([{ v: 'To Do' }, { v: 'Done' }]);
    expect(read.choices['Priority']![0]).toEqual({ v: 'Urgent', c: '#dc2626' });
    expect(JSON.stringify(read)).not.toContain('Secret description');
  });

  it("keeps a watch on the plan's cards, and answers a tab that is no board as missing", async () => {
    const { db, send } = await arrange();
    await send('A/plan-records', { kind: 'cards', boardId: 't1', watcher: 'doc_2' });
    const watches = await db.env.PLAN_DB.prepare(
      'SELECT watcher, sheet_id FROM sheet_watches',
    ).all();
    expect(watches.results).toEqual([{ watcher: 'doc_2', sheet_id: 'cards' }]);
    expect((await send('A/plan-records', { kind: 'cards', boardId: 't9' })).status).toBe(404);
  });
});
